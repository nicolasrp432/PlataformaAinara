import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { supabaseAdmin } from "@/lib/supabase/admin"
import { getStripe } from "@/lib/stripe"
import { mentorshipCheckoutSchema } from "@/lib/validations/mentorship"
import { MENTOR_PROFILE } from "@/lib/mentor"
import { rateLimit, rateLimitResponse, maybeSweep } from "@/lib/rate-limit"
import { revalidatePath } from "next/cache"

function issue(error: string, status = 503) {
  return NextResponse.json({ error }, { status })
}

export async function POST(req: NextRequest) {
  try {
    const client = await createClient()
    const { data: { user } } = await client.auth.getUser()
    if (!user) return issue("Inicia sesión para reservar.", 401)
    maybeSweep()
    const limited = rateLimitResponse(rateLimit(req, "mentorship-checkout", { windowMs: 60_000, max: 10 }, user.id))
    if (limited) return limited
    const parsed = mentorshipCheckoutSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) return issue("Revisa la fecha de tu sesión y actualiza la agenda.", 400)
    const { mentorId, scheduledAt, notes, expectedPrice, expectedDuration } = parsed.data
    const { data, error } = await client.rpc("book_mentorship_checked", {
      p_mentor_id: mentorId, p_scheduled_at: scheduledAt, p_notes: notes ?? null,
      p_expected_price: expectedPrice, p_expected_duration: expectedDuration,
    })
    if (error) {
      if (error.code === "23P01") return issue("Ese horario ya no está disponible. Elige otro.", 409)
      if (error.code === "P0400") return issue("Los datos de la sesión han cambiado. Revisa la nueva duración y el precio.", 409)
      if (error.code === "42501") return issue("Necesitas acceso completo para reservar.", 403)
      return issue("No se pudo reservar. Comprueba tus citas antes de volver a intentarlo.")
    }
    const booking = data?.[0]
    if (!booking?.id) return issue("No se pudo comprobar la reserva.")
    if (booking.status === "confirmed") {
      revalidatePath("/mentorship")
      revalidatePath("/profile")
      return NextResponse.json({ success: true, included: true, sessionId: booking.id })
    }
    if (booking.status !== "pending") return issue("No se pudo comprobar la reserva.")
    const admin = supabaseAdmin()
    const pending = (values: Record<string, unknown>) => admin.from("mentorship_sessions").update(values)
      .eq("id", booking.id).eq("user_id", user.id).eq("status", "pending")
      .is("payment_reference", null).select("id").single()

    try {
      const base = new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").origin
      const checkout = await getStripe().checkout.sessions.create({
        mode: "payment",
        customer_email: user.email,
        // Stripe needs at least 30 minutes. Keep a buffer within the 31-minute hold.
        expires_at: Math.floor(new Date(booking.hold_expires_at).getTime() / 1000) - 30,
        line_items: [{
          quantity: 1,
          price_data: {
            currency: "eur", unit_amount: Math.round(Number(booking.price) * 100),
            product_data: { name: `Mentoría con ${MENTOR_PROFILE.name} (${booking.duration_minutes} min)` },
          },
        }],
        metadata: { supabase_user_id: user.id, mentorship_session_id: booking.id, mentor_id: mentorId },
        success_url: `${base}/mentorship?checkout=pending`,
        cancel_url: `${base}/mentorship?checkout=canceled`,
      }, { idempotencyKey: `mentorship-${booking.id}` })
      if (!checkout.url || (await pending({ payment_reference: checkout.id })).error) {
        await getStripe().checkout.sessions.expire(checkout.id)
        throw new Error("Checkout unavailable")
      }
      return NextResponse.json({ url: checkout.url })
    } catch {
      const { error: releaseError } = await pending({ status: "cancelled", hold_expires_at: null })
      return issue(releaseError
        ? "No se pudo comprobar el pago. Revisa tus citas antes de volver a reservar."
        : "No se pudo iniciar el pago. El horario se ha liberado.")
    }
  } catch {
    return issue("No se pudo comprobar tu reserva. Revisa tus citas antes de volver a intentarlo.")
  }
}
