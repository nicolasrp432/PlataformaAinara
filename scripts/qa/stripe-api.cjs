// Bundle the real handlers, pricing contract and fulfilment service. Only the
// Stripe and Supabase transports are replaced. Never use live credentials.
const esbuild = require("esbuild")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const root = require("node:path").resolve(__dirname, "../..")
const outputDir = root + "/.next/qa-" + process.pid
process.env.STRIPE_PRICE_ID_LIFETIME = "price_once"
process.env.STRIPE_PRICE_ID_MEMBERSHIP = "price_month"
process.env.NEXT_PUBLIC_APP_URL = "http://localhost"

const once = { id: "price_once", active: true, type: "one_time", currency: "eur", unit_amount: 33737 }
const month = { id: "price_month", active: true, type: "recurring", currency: "eur", unit_amount: 9700,
  recurring: { interval: "month", interval_count: 1, usage_type: "licensed" } }
let state
function reset() {
  const profile = { id: "user", stripe_customer_id: "cus", has_lifetime_access: false }
  state = {
    user: { id: "user" }, profile, confirm: true, refunds: 0, sessions: [], portals: [],
    tables: {
      profiles: [profile], subscriptions: [], one_time_purchases: [], stripe_processed_events: [],
      deletion_requests: [], mentorship_sessions: [{ id: "session", status: "pending", payment_reference: "cs_test_qa" }],
    },
    session: {
      id: "cs_test_qa", customer: "cus", mode: "payment", status: "complete", payment_status: "paid",
      metadata: { supabase_user_id: "user", plan: "lifetime" },
      currency: "eur", amount_total: 33737, line_items: { data: [{ price: once, quantity: 1 }] },
    },
    subscription: {
      id: "sub", customer: "cus", created: 100, status: "active", latest_invoice: { status: "paid", currency: "eur", amount_paid: 9700 },
      metadata: { supabase_user_id: "user", plan: "membership" },
      items: { data: [{ price: month, quantity: 1, current_period_start: 100, current_period_end: 200 }] },
    },
  }
}

function database(admin) {
  return {
    auth: { getUser: async () => ({ data: { user: state.user } }) },
    rpc: async (method, params) => {
      if (method === "book_mentorship_checked") {
        assert.equal(params.p_expected_duration, 60)
        return { data: [state.booking], error: state.bookingError }
      }
      assert.equal(method, "confirm_mentorship_payment")
      return { data: state.confirm, error: null }
    },
    from(table) {
      const rows = state.tables[table]
      let matches = rows
      let write
      function execute(single = false) {
        if (write) {
          assert.ok(admin, "writes must use a privileged client")
          if (table === state.failure) return { error: { message: "transient" } }
          write()
        }
        if (single && matches.length !== 1) return { error: { message: "row unavailable" } }
        return { data: matches[0] ?? null, error: null }
      }
      const query = {
        eq(key, value) { matches = matches.filter(row => row[key] === value); return query },
        is(key, value) { return query.eq(key, value) },
        limit(n) { matches = matches.slice(0, n); return query },
        select() { return query },
        maybeSingle: async () => execute(),
        single: async () => execute(true),
        insert(value) { write = () => rows.push(value); return query },
        update(value) { write = () => matches.forEach(row => Object.assign(row, value)); return query },
        upsert(value, { onConflict: key }) {
          write = () => {
            const row = rows.find(row => row[key] === value[key])
            if (row) Object.assign(row, value)
            else rows.push(value)
          }
          return query
        },
        then(ok, bad) { return Promise.resolve(execute()).then(ok, bad) },
      }
      return query
    },
  }
}

async function main() {
  global.__admin = database(true)
  global.__client = database(false)
  global.__stripe = {
    webhooks: { constructEvent: () => state.event },
    refunds: { create: async () => state.refunds++ },
    subscriptions: { retrieve: async () => state.subscription },
    customers: { create: async () => ({ id: "cus" }) },
    prices: { retrieve: async id => state.price ?? (id === once.id ? once : month) },
    checkout: { sessions: {
      retrieve: async () => state.session,
      create: async data => { state.sessions.push(data); return { id: "cs_test_qa", url: "https://checkout.stripe.test/" } },
      expire: async id => { state.expired = id },
    } },
    billingPortal: { sessions: {
      create: async data => { state.portals.push(data); return { url: "https://billing.stripe.test/" } },
    } },
  }
  await esbuild.build({
    entryPoints: {
      webhook: root + "/app/api/webhooks/stripe/route.ts",
      success: root + "/app/(billing)/billing/success/route.ts",
      checkout: root + "/app/api/checkout/route.ts",
      portal: root + "/app/api/checkout/portal/route.ts",
      mentorship: root + "/app/api/mentorship/checkout/route.ts",
    },
    outdir: outputDir, outExtension: { ".js": ".cjs" },
    bundle: true, platform: "node", format: "cjs", packages: "external",
    tsconfig: root + "/tsconfig.json",
    plugins: [{
      name: "stubs",
      setup(b) {
        b.onResolve({ filter: /^next\/cache$/ }, () => ({ namespace: "cache", path: "cache" }))
        b.onLoad({ filter: /.*/, namespace: "cache" }, () => ({ contents: "export function revalidatePath(){}" }))
        b.onResolve({ filter: /^@\/lib\/(stripe|supabase\/(admin|server))$/ },
          a => ({ path: a.path, namespace: "stub" }))
        b.onLoad({ filter: /.*/, namespace: "stub" }, a => ({
          contents: a.path.endsWith("stripe")
            ? 'export function getStripe(){return global.__stripe};export const STRIPE_WEBHOOK_SECRET="qa";'
            : a.path.endsWith("admin")
              ? "export function supabaseAdmin(){return global.__admin}"
              : "export async function createClient(){return global.__client}",
          loader: "js",
        }))
      },
    }],
  })
  const { NextRequest } = require("next/server")
  const webhook = require(outputDir + "/webhook.cjs")
  const success = require(outputDir + "/success.cjs")
  const checkout = require(outputDir + "/checkout.cjs")
  const portal = require(outputDir + "/portal.cjs")
  const mentorship = require(outputDir + "/mentorship.cjs")
  const reserve = expectedPrice => mentorship.POST(new NextRequest("http://localhost/api/mentorship/checkout", {
    method: "POST",
    body: JSON.stringify({
      mentorId: "20000000-0000-4000-8000-000000000002",
      scheduledAt: new Date(Date.now() + 86400000).toISOString(),
      expectedDuration: 60, expectedPrice,
    }),
  }))
  const event = (type = "checkout.session.completed", object = state.session, id = "evt_qa") => {
    state.event = { id, type, data: { object } }
    return webhook.POST(new NextRequest("http://localhost/api/webhooks/stripe", {
      method: "POST", body: "event", headers: { "stripe-signature": "qa" },
    }))
  }
  const buy = body => checkout.POST(new NextRequest("http://localhost/api/checkout", {
    method: "POST", body: JSON.stringify(body),
  }))
  const openPortal = () => portal.POST(new NextRequest("http://localhost/api/checkout/portal", { method: "POST" }))
  const finish = async (from = "/taberna") => {
    const response = await success.GET(new NextRequest("http://localhost/billing/success?session_id=cs_test_qa&from=" + encodeURIComponent(from)))
    return new URL(response.headers.get("location"))
  }

  reset()
  state.user.id = state.profile.id = "included-user"
  state.profile.access_status = "approved"
  assert.equal((await buy({ plan: "membership" })).status, 409)
  assert.equal(state.sessions.length, 0)
  reset()
  assert.equal((await buy({})).status, 400)
  assert.equal((await buy({ plan: "other" })).status, 400)
  state.price = { ...once, unit_amount: 900 }
  assert.equal((await buy({ plan: "lifetime" })).status, 503)
  state.price = null
  state.profile.stripe_customer_id = null
  state.failure = "profiles"
  assert.equal((await buy({ plan: "lifetime" })).status, 503)
  assert.equal(state.sessions.length, 0)
  state.failure = null
  assert.equal((await buy({ plan: "membership", from: "/taberna" })).status, 200)
  assert.equal(state.profile.stripe_customer_id, "cus")
  assert.equal(state.sessions[0].customer, "cus")
  assert.equal(state.sessions[0].mode, "subscription")
  assert.equal(state.sessions[0].line_items[0].price, month.id)
  assert.equal(new URL(state.sessions[0].success_url).searchParams.get("from"), "/taberna")
  assert.equal((await buy({ plan: "lifetime", from: "//external.invalid" })).status, 200)
  assert.equal(state.sessions[1].mode, "payment")
  assert.equal(new URL(state.sessions[1].cancel_url).searchParams.get("from"), "/dashboard")
  state.tables.subscriptions.push({ user_id: "user", status: "active" })
  assert.equal((await buy({ plan: "membership" })).status, 409)
  state.tables.deletion_requests.push({ id: "hold", user_id: "user", status: "pending" })
  assert.equal((await buy({ plan: "lifetime" })).status, 409)
  assert.equal((await openPortal()).status, 200)
  assert.equal(state.portals[0].customer, "cus")
  assert.equal((await event("customer.subscription.updated", state.subscription)).status, 200)
  assert.equal(state.tables.deletion_requests[0].status, "pending")

  reset()
  state.failure = "one_time_purchases"
  assert.equal((await event()).status, 500)
  assert.equal(state.tables.stripe_processed_events.length, 0)
  assert.equal(state.profile.has_lifetime_access, false)
  state.failure = null
  assert.equal((await event()).status, 200)
  assert.equal((await (await event()).json()).duplicate, true)
  assert.equal(state.profile.has_lifetime_access, true)
  assert.equal((await finish()).pathname, "/taberna")
  assert.equal((await finish("//external.invalid")).href, "http://localhost/dashboard?checkout=success")
  assert.equal(state.tables.one_time_purchases.length, 1)

  for (const change of [
    { payment_status: "unpaid" }, { status: "open" }, { amount_total: 100 }, { mode: "subscription" },
    { customer: "someone-else" }, { currency: "usd" },
    { metadata: { plan: "lifetime", supabase_user_id: "someone-else" } },
    { metadata: { plan: "lifetime", supabase_user_id: "user", mentorship_session_id: "session" } },
    { line_items: { data: [{ price: month, quantity: 1 }] } },
  ]) {
    reset()
    Object.assign(state.session, change)
    assert.equal((await finish()).searchParams.get("checkout"), "pending")
    assert.equal(state.profile.has_lifetime_access, false)
    assert.equal(state.tables.one_time_purchases.length, 0)
  }

  reset()
  state.session.payment_status = "unpaid"
  await event()
  assert.equal(state.profile.has_lifetime_access, false)
  state.session.payment_status = "paid"
  await event("checkout.session.async_payment_succeeded", state.session, "evt_async")
  assert.equal(state.profile.has_lifetime_access, true)

  reset()
  Object.assign(state.session, {
    mode: "subscription", metadata: { plan: "membership", supabase_user_id: "user" },
    subscription: "sub", amount_total: 9700, line_items: { data: [{ price: month, quantity: 1 }] },
  })
  state.subscription.latest_invoice.amount_paid = 5
  assert.equal((await finish()).searchParams.get("checkout"), "pending")
  assert.equal(state.profile.access_status, undefined)
  state.subscription.latest_invoice.amount_paid = 9700
  assert.equal((await finish()).pathname, "/taberna")
  assert.equal(state.profile.access_status, "approved")
  assert.equal(state.profile.has_lifetime_access, false)
  state.subscription.id = "older-sub"
  state.subscription.status = "canceled"
  await event("customer.subscription.deleted", state.subscription)
  assert.equal(state.profile.access_status, "approved")
  assert.equal(state.tables.subscriptions[0].stripe_subscription_id, "sub")

  reset()
  state.profile.has_lifetime_access = true
  state.subscription.latest_invoice.status = "open"
  await event("customer.subscription.created", state.subscription)
  assert.equal(state.profile.access_status, undefined)
  state.subscription.latest_invoice.status = "paid"
  await event("invoice.paid", { parent: { subscription_details: { subscription: "sub" } } }, "evt_paid")
  assert.equal(state.profile.access_status, "approved")
  state.subscription.status = "canceled"
  process.env.STRIPE_PRICE_ID_MEMBERSHIP = "new_price"
  await event("customer.subscription.deleted", state.subscription, "evt_cancel")
  assert.equal(state.profile.access_status, "suspended")
  assert.equal(state.profile.has_lifetime_access, true)

  reset()
  state.bookingError = { code: "23P01" }
  assert.equal((await reserve(0)).status, 409)
  state.bookingError = { code: "P0400" }
  assert.equal((await reserve(150)).status, 409)
  state.bookingError = null
  state.booking = { id: "session", status: "confirmed" }
  assert.equal((await (await reserve(0)).json()).included, true)
  assert.equal(state.sessions.length, 0)
  state.booking = { id: "session", status: "pending", price: 150, duration_minutes: 60,
    hold_expires_at: new Date(Date.now() + 31 * 60_000).toISOString() }
  Object.assign(state.tables.mentorship_sessions[0], { user_id: "user", payment_reference: null })
  assert.equal((await reserve(150)).status, 200)
  assert.equal(state.sessions[0].line_items[0].price_data.unit_amount, 15000)
  assert.equal(state.tables.mentorship_sessions[0].payment_reference, "cs_test_qa")
  assert.equal((await reserve(150)).status, 503)
  assert.equal(state.expired, "cs_test_qa")
  assert.equal(state.tables.mentorship_sessions[0].status, "pending")

  reset()
  state.session.metadata = { mentorship_session_id: "session" }
  state.session.payment_intent = "pi"
  state.confirm = false
  await event()
  assert.equal(state.refunds, 1)
  assert.equal(state.tables.mentorship_sessions[0].status, "cancelled")
  assert.equal(state.profile.has_lifetime_access, false)
  reset()
  await event("checkout.session.expired", { id: "cs_test_qa", metadata: { mentorship_session_id: "session" } })
  assert.equal(state.tables.mentorship_sessions[0].status, "cancelled")
  console.log("Stripe checkout, portal, return, booking and webhook contracts verified with isolated transports.")
}
main()
  .catch(e => { console.error(e); process.exitCode = 1 })
  .finally(() => fs.rmSync(outputDir, { recursive: true, force: true }))
