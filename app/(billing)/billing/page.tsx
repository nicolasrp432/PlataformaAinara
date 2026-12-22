import { hasIncludedMentoring, resolveAccessTier } from "@/lib/access"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { billingOrigin } from "@/lib/pricing"
import { BillingClient } from "./billing-client"

export const metadata = { title: "Acceso y pagos" }

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; reason?: string; checkout?: string; session_id?: string }>
}) {
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (!user) redirect("/login")

  const [account, subscription, params] = await Promise.all([
    db.from("profiles").select("stripe_customer_id,has_lifetime_access,role,access_status").eq("id", user.id).single(),
    db.from("subscriptions").select("status,current_period_end,cancel_at_period_end").eq("user_id", user.id).maybeSingle(),
    searchParams,
  ])
  return (
    <BillingClient
      included={hasIncludedMentoring(resolveAccessTier({ role: account.data?.role, accessStatus: account.data?.access_status }))}
      subscription={subscription.data}
      hasCustomer={Boolean(account.data?.stripe_customer_id)}
      hasLifetimeAccess={account.data?.has_lifetime_access === true}
      unavailable={!!account.error || !account.data || !!subscription.error}
      from={billingOrigin(params.from)}
      reason={params.reason}
      checkout={params.checkout}
      retrySession={typeof params.session_id === "string" && /^cs_[A-Za-z0-9_]{1,250}$/.test(params.session_id)
        ? params.session_id : undefined}
    />
  )
}
