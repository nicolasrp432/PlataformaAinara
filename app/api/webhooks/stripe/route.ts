import { NextRequest, NextResponse } from "next/server"
import { getStripe, STRIPE_WEBHOOK_SECRET } from "@/lib/stripe"
import { supabaseAdmin } from "@/lib/supabase/admin"
import {
  fulfillCheckout,
  syncSubscription,
} from "@/lib/services/subscription"
import type Stripe from "stripe"

export async function POST(req: NextRequest) {
  const body = await req.text()
  const sig = req.headers.get("stripe-signature")

  if (!sig) {
    return NextResponse.json({ error: "No signature" }, { status: 400 })
  }

  // Tell Stripe to retry if the deployment is missing its configuration.
  let stripe: Stripe
  try {
    if (!STRIPE_WEBHOOK_SECRET) throw new Error("Missing webhook secret")
    stripe = getStripe()
  } catch {
    return NextResponse.json({ error: "Webhook unavailable" }, { status: 503 })
  }

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(body, sig, STRIPE_WEBHOOK_SECRET)
  } catch {
    // Stripe signature errors include the raw payload and signature header.
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 })
  }

  const supabase = supabaseAdmin()

  // Record completion only AFTER processing succeeds, so a failed attempt can retry.
  try {
    const { data: processed, error } = await supabase.from("stripe_processed_events")
      .select("event_id").eq("event_id", event.id).maybeSingle()
    if (error) throw new Error("No se pudo comprobar el evento")
    if (processed) return NextResponse.json({ received: true, duplicate: true })
    switch (event.type) {
      case "checkout.session.async_payment_failed":
      case "checkout.session.expired": {
        const session = event.data.object as Stripe.Checkout.Session
        if (!session.metadata?.mentorship_session_id) break
        const { error } = await supabase.from("mentorship_sessions")
          .update({ status: "cancelled", hold_expires_at: null })
          .eq("id",session.metadata.mentorship_session_id).eq("status","pending").eq("payment_reference",session.id)
        if (error) throw new Error("No se pudo liberar la reserva caducada")
        break
      }
      case "checkout.session.async_payment_succeeded":
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session

        if (session.mode === "payment" && session.payment_status !== "paid") break
        // A late payment cannot displace another person's confirmed booking.
        if (session.mode === "payment" && session.metadata?.mentorship_session_id) {
          const { data: confirmed, error } = await supabase.rpc("confirm_mentorship_payment", {
            p_session_id: session.metadata.mentorship_session_id, p_reference: session.id,
          })
          if (error) throw new Error("No se pudo confirmar la reserva")
          if (!confirmed) {
            const intent = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id
            if (!intent) throw new Error("Pago sin referencia para devolución")
            await stripe.refunds.create({ payment_intent: intent }, { idempotencyKey: `mentorship-conflict-${session.id}` })
            const { error: cancelled } = await supabase.from("mentorship_sessions")
              .update({ status: "cancelled", hold_expires_at: null }).eq("id",session.metadata.mentorship_session_id).eq("status","pending")
            if (cancelled) throw new Error("No se pudo registrar la devolución")
          }
          break
        }

        await fulfillCheckout(session.id)
        break
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
      case "customer.subscription.paused":
      case "customer.subscription.resumed": {
        await syncSubscription(event.data.object.id)
        break
      }
      case "invoice.paid":
      case "invoice.payment_succeeded": {
        const subscription = event.data.object.parent?.subscription_details?.subscription
        if (subscription) await syncSubscription(typeof subscription === "string" ? subscription : subscription.id)
        break
      }

      default:
        break
    }
    const { error: recorded } = await supabase.from("stripe_processed_events").insert({ event_id: event.id })
    if (recorded && recorded.code !== "23505") throw new Error("No se pudo registrar el evento procesado")
  } catch (err) {
    // Devolver 500 hace que Stripe reintente, que es lo correcto ante un
    // fallo transitorio de la base de datos.
    const reason = err instanceof Error ? err.message : "unknown"
    console.error("[stripe webhook] fallo procesando evento", event.id, event.type, reason)
    return NextResponse.json({ error: "Processing failed" }, { status: 500 })
  }

  return NextResponse.json({ received: true })
}
