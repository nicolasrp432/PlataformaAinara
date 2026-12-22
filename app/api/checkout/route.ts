import { hasIncludedMentoring, resolveAccessTier } from "@/lib/access"
import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { getStripe } from "@/lib/stripe"
import { rateLimit, rateLimitResponse, maybeSweep } from "@/lib/rate-limit"
import { linkCustomer, matchesPlan } from "@/lib/services/subscription"
import {
  PLANS, billingOrigin, isPlanId, isPlanPurchasable, managesSubscription, stripePriceIdFor,
} from "@/lib/pricing"

function issue(error: string, status = 503) {
  return NextResponse.json({ error }, { status })
}

export async function POST(req: NextRequest) {
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (!user) return issue("Inicia sesión para elegir un plan.", 401)
  const body = await req.json().catch(() => null)
  const planId: unknown = body?.plan
  if (!isPlanId(planId)) return issue("Elige el pago único o el acompañamiento mensual.", 400)
  const plan = PLANS[planId]
  const from = billingOrigin(body.from)

  maybeSweep()
  const limit = rateLimitResponse(rateLimit(req, "checkout", { windowMs: 60_000, max: 6 }, user.id))
  if (limit) return limit
  if (!isPlanPurchasable(plan)) return issue("Este plan todavía no está a la venta.", 409)
  const priceId = stripePriceIdFor(plan)
  if (!priceId) return issue("Este plan no está disponible ahora. Contacta con el equipo de Mitra.")

  try {
    const [account, subscription, purchase, deletion] = await Promise.all([
      db.from("profiles").select("full_name,stripe_customer_id,has_lifetime_access,role,access_status").eq("id", user.id).single(),
      db.from("subscriptions").select("status,stripe_customer_id").eq("user_id", user.id).maybeSingle(),
      db.from("one_time_purchases").select("stripe_customer_id").eq("user_id", user.id).limit(1).maybeSingle(),
      db.from("deletion_requests").select("id").eq("user_id", user.id).eq("status", "pending").limit(1).maybeSingle(),
    ])
    if (deletion.data) return issue("Tu solicitud de baja está en curso. No se puede iniciar una compra.", 409)
    const profile = account.data
    if (!profile || account.error || subscription.error || purchase.error || deletion.error) {
      return issue("No se pudo verificar tu acceso. Vuelve a intentarlo.")
    }
    if (plan.id === "lifetime" && (profile.has_lifetime_access || purchase.data)) {
      return issue("Ya tienes una compra de acceso permanente. No necesitas pagar de nuevo.", 409)
    }
    if (plan.id === "membership" && managesSubscription(subscription.data?.status)) {
      return issue("Ya tienes una suscripción. Puedes gestionarla en el portal de pagos.", 409)
    }

    if (plan.id === "membership" && hasIncludedMentoring(resolveAccessTier({
      role: profile.role, accessStatus: profile.access_status,
    }))) {
      return issue("Tu cuenta ya incluye acompañamiento. No necesitas contratarlo de nuevo.", 409)
    }

    const stripe = getStripe()
    const price = await stripe.prices.retrieve(priceId)
    if (!price.active || !matchesPlan(price, plan)) {
      return issue("Estamos revisando el precio de este plan. No hemos iniciado el pago.")
    }

    let customerId: string | null = profile.stripe_customer_id
    if (!customerId) {
      // 0037 reconciles all unambiguous historical identities. Do not assign
      // an arbitrary one if reconciliation left more than one candidate.
      if (subscription.data?.stripe_customer_id || purchase.data?.stripe_customer_id) {
        return issue("Necesitamos revisar tus datos de facturación. Contacta con el equipo de Mitra.")
      }
      const customer = await stripe.customers.create({
        email: user.email,
        name: profile.full_name ?? undefined,
        metadata: { supabase_user_id: user.id },
      }, { idempotencyKey: `mitra-customer-${user.id}` })
      await linkCustomer(user.id, customer.id)
      customerId = customer.id
    }

    const base = new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").origin
    const origin = encodeURIComponent(from)
    const metadata = { supabase_user_id: user.id, plan: plan.id }
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: plan.mode,
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${base}/billing/success?session_id={CHECKOUT_SESSION_ID}&from=${origin}`,
      cancel_url: `${base}/billing?checkout=canceled&from=${origin}`,
      metadata,
      ...(plan.mode === "subscription"
        ? { subscription_data: { metadata } }
        : { payment_intent_data: { metadata } }),
    }, { idempotencyKey: `${plan.id}-${user.id}-${Math.floor(Date.now() / 60_000)}` })
    if (!session.url) throw new Error("Missing checkout URL")
    return NextResponse.json({ url: session.url })
  } catch (err) {
    const code = typeof err === "object" && err !== null && "code" in err ? String((err as { code?: unknown }).code) : "unknown"
    const type = typeof err === "object" && err !== null && "type" in err ? String((err as { type?: unknown }).type) : "error"
    console.error("[checkout] No se pudo preparar la sesión de pago", { plan: plan.id, type, code })
    return issue("No se pudo abrir el pago. Vuelve a intentarlo en unos instantes.")
  }
}
