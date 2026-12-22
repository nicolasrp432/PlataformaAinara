import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { getStripe } from "@/lib/stripe"
import { rateLimit, rateLimitResponse, maybeSweep } from "@/lib/rate-limit"

export async function POST(req: NextRequest) {
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (!user) return NextResponse.json({ error: "Inicia sesión para continuar." }, { status: 401 })
  maybeSweep()
  const limit = rateLimitResponse(rateLimit(req, "billing-portal", { windowMs: 60_000, max: 6 }, user.id))
  if (limit) return limit

  try {
    const { data, error } = await db.from("profiles").select("stripe_customer_id").eq("id", user.id).single()
    if (error || !data?.stripe_customer_id) throw new Error("No billing account")
    const portal = await getStripe().billingPortal.sessions.create({
      customer: data.stripe_customer_id,
      return_url: new URL("/billing", process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").href,
    })
    return NextResponse.json({ url: portal.url }, { headers: { "Cache-Control": "no-store" } })
  } catch (err) {
    const code = typeof err === "object" && err !== null && "code" in err ? String((err as { code?: unknown }).code) : "unknown"
    const type = typeof err === "object" && err !== null && "type" in err ? String((err as { type?: unknown }).type) : "error"
    console.error("[billing-portal] No se pudo abrir el portal", { type, code })
    return NextResponse.json({
      error: "No se pudo abrir el portal. Inténtalo de nuevo o contacta con el equipo de Mitra.",
    }, { status: 503 })
  }
}
