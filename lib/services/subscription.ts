import type Stripe from "stripe"
import { supabaseAdmin } from "@/lib/supabase/admin"
import { getStripe } from "@/lib/stripe"
import { PLANS, isPlanId, stripePriceIdFor, type Plan } from "@/lib/pricing"

function referenceId(value: string | { id: string } | null): string | null {
  return typeof value === "string" ? value : value?.id ?? null
}

/** Compare against the actual Stripe price before creating or fulfilling a checkout. */
export function matchesPlan(price: Stripe.Price | null | undefined, plan: Plan) {
  return !!price && plan.amount !== null && price.id === stripePriceIdFor(plan)
    && price.currency === "eur" && price.unit_amount === Math.round(plan.amount * 100)
    && (plan.mode === "payment"
      ? price.type === "one_time"
      : price.type === "recurring" && price.recurring?.interval === "month"
        && price.recurring.interval_count === 1 && price.recurring.usage_type === "licensed")
}

/**
 * The authenticated client cannot assign a billing identity. Only accept the
 * Stripe customer returned server-side, and never replace an existing link.
 */
export async function linkCustomer(userId: string, customerId: string) {
  const db = supabaseAdmin()
  const { data: linked, error } = await db.from("profiles")
    .update({ stripe_customer_id: customerId }).eq("id", userId)
    .is("stripe_customer_id", null).select("stripe_customer_id").maybeSingle()
  if (error) throw new Error("No se pudo vincular el cliente de facturación")
  if (linked?.stripe_customer_id === customerId) return

  // Another request may have completed the same link concurrently.
  const { data: current, error: readError } = await db.from("profiles")
    .select("stripe_customer_id").eq("id", userId).single()
  if (readError || current?.stripe_customer_id !== customerId) {
    throw new Error("No se pudo confirmar la cuenta de facturación")
  }
}

/** Only trusted Stripe metadata or the unique persisted identity may identify a user. */
async function customerOwner(customerId: string, metadataUserId?: string | null) {
  const { data, error } = await supabaseAdmin().from("profiles")
    .select("id").eq("stripe_customer_id", customerId).maybeSingle()
  if (error) throw new Error("No se pudo consultar la cuenta de facturación")
  if (data?.id) {
    if (metadataUserId && metadataUserId !== data.id) throw new Error("Titular de pago incompatible")
    return data.id as string
  }
  // Recover a checkout created before profiles were linked correctly.
  if (!metadataUserId) return null
  await linkCustomer(metadataUserId, customerId)
  return metadataUserId
}

export function accessStatusForSubscription(status: string) {
  if (status === "active" || status === "trialing") return "approved"
  if (["past_due", "incomplete", "incomplete_expired"].includes(status)) return null
  return "suspended"
}

/**
 * Always read current Stripe state, including the last invoice. A complete
 * checkout can still be unpaid, and an older cancellation can arrive late.
 */
export async function syncSubscription(subscriptionId: string, expected?: { customerId: string; userId: string }) {
  const subscription = await getStripe().subscriptions.retrieve(subscriptionId, {
    expand: ["latest_invoice"],
  })
  const item = subscription.items.data[0]
  const customerId = referenceId(subscription.customer)
  if (!customerId || (expected && customerId !== expected.customerId)) {
    throw new Error("Cliente de suscripción incompatible")
  }
  if (subscription.metadata.plan && subscription.metadata.plan !== "membership") return false
  const db = supabaseAdmin()
  const oneItem = subscription.items.data.length === 1 && item?.quantity === 1
  if (!oneItem || !matchesPlan(item.price, PLANS.membership)) {
    // Stripe price IDs are immutable. An existing subscription may still use
    // a retired price; accept its lifecycle only for the already linked pair.
    const { data: existing, error } = await db.from("subscriptions")
      .select("stripe_price_id").eq("stripe_subscription_id", subscription.id)
      .eq("stripe_customer_id", customerId).maybeSingle()
    if (error) throw new Error("No se pudo identificar la suscripción")
    if (expected || !oneItem || !existing?.stripe_price_id || existing.stripe_price_id !== item.price.id) {
      if (subscription.metadata.plan === "membership" || expected) {
        throw new Error("Precio de suscripción no reconocido")
      }
      return false
    }
  }
  const owner = subscription.metadata.supabase_user_id
  if (expected && owner && owner !== expected.userId) throw new Error("Titular de suscripción incompatible")
  const userId = await customerOwner(customerId, owner || expected?.userId)
  if (!userId) return false

  const { data: previous, error: previousError } = await db.from("subscriptions")
    .select("stripe_subscription_id,status").eq("user_id", userId).maybeSingle()
  if (previousError) throw new Error("No se pudo verificar la suscripción anterior")
  if (previous?.stripe_subscription_id && previous.stripe_subscription_id !== subscription.id) {
    // A previous subscription ending must not cancel a newer one.
    if (subscription.status !== "active" && subscription.status !== "trialing") return false
    const prior = await getStripe().subscriptions.retrieve(previous.stripe_subscription_id)
    if (prior.created >= subscription.created) return false
  }

  const invoice = subscription.latest_invoice
  if (subscription.status === "active") {
    if (!invoice || typeof invoice === "string" || invoice.status !== "paid") return false
    if (invoice.currency !== item.price.currency || invoice.amount_paid !== item.price.unit_amount) {
      throw new Error("Importe de la factura incompatible")
    }
  }
  const { error } = await db.from("subscriptions").upsert({
    user_id: userId,
    stripe_customer_id: customerId,
    stripe_subscription_id: subscription.id,
    stripe_price_id: item.price.id,
    status: subscription.status,
    current_period_start: new Date(item.current_period_start * 1000).toISOString(),
    current_period_end: new Date(item.current_period_end * 1000).toISOString(),
    cancel_at_period_end: subscription.cancel_at_period_end,
  }, { onConflict: "user_id" })
  if (error) throw new Error("No se pudo guardar la suscripción")

  const access = accessStatusForSubscription(subscription.status)
  if (access === null) return false
  const { error: accessError } = await db.from("profiles").update({ access_status: access })
    .eq("id", userId).eq("stripe_customer_id", customerId).select("id").single()
  if (accessError) throw new Error("No se pudo actualizar el acceso de la suscripción")
  return access === "approved"
}

/** Shared decision for browser return and webhook. Session IDs are unique. */
export async function fulfillCheckout(sessionId: string, expectedUserId?: string): Promise<boolean> {
  const session = await getStripe().checkout.sessions.retrieve(sessionId, { expand: ["line_items"] })
  const metadata = session.metadata
  if (!metadata || metadata.mentorship_session_id || !isPlanId(metadata.plan)) return false
  if (!metadata.supabase_user_id || (expectedUserId && metadata.supabase_user_id !== expectedUserId)) return false
  if (session.status !== "complete" || session.payment_status !== "paid") return false

  const plan = PLANS[metadata.plan]
  const customerId = referenceId(session.customer)
  const line = session.line_items?.data[0]
  if (!customerId || session.mode !== plan.mode || session.currency !== "eur"
    || session.line_items?.has_more || session.line_items?.data.length !== 1
    || line?.quantity !== 1 || !matchesPlan(line.price, plan)
    || session.amount_total !== line.price?.unit_amount) {
    throw new Error("La sesión de pago no corresponde al plan seleccionado")
  }
  if (plan.id === "membership") {
    const subscriptionId = referenceId(session.subscription)
    if (!subscriptionId) throw new Error("Falta la suscripción del pago")
    return syncSubscription(subscriptionId, { customerId, userId: metadata.supabase_user_id })
  }

  const userId = await customerOwner(customerId, metadata.supabase_user_id)
  if (!userId) throw new Error("No se pudo confirmar la cuenta del pago")
  const db = supabaseAdmin()
  const { error } = await db.from("one_time_purchases").upsert({
    user_id: userId,
    stripe_customer_id: customerId,
    stripe_session_id: session.id,
    stripe_payment_intent_id: referenceId(session.payment_intent),
    stripe_price_id: line.price?.id,
    amount_total: session.amount_total,
    currency: session.currency,
  }, { onConflict: "stripe_session_id" })
  if (error) throw new Error("No se pudo registrar la compra")
  const { error: accessError } = await db.from("profiles").update({ has_lifetime_access: true })
    .eq("id", userId).eq("stripe_customer_id", customerId).select("id").single()
  if (accessError) throw new Error("No se pudo conceder el acceso permanente")
  return true
}
