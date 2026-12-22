import assert from "node:assert/strict"
import { randomBytes } from "node:crypto"
import { mkdirSync, mkdtempSync, rmSync } from "node:fs"
import { createRequire } from "node:module"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { build } from "esbuild"
import Stripe from "stripe"

const require = createRequire(import.meta.url)
const { NextRequest } = require("next/server")
const root = fileURLToPath(new URL("../../../", import.meta.url))
const api = {
  chat: "ai/chat",
  image: "upload/image",
  video: "upload",
  enroll: "enroll",
  progress: "progress",
  chart: "natal-chart",
  exportData: "account/export",
  cron: "cron/daily-phrase",
  webhook: "webhooks/stripe",
}

async function routes(outdir) {
  await build({
    entryPoints: Object.fromEntries(
      Object.entries(api).map(([k, v]) => [k, join(root, "app/api", v, "route.ts")]),
    ),
    outdir,
    outExtension: { ".js": ".cjs" },
    bundle: true,
    platform: "node",
    format: "cjs",
    packages: "external",
    tsconfig: join(root, "tsconfig.json"),
    plugins: [
      {
        name: "local-transports",
        setup(b) {
          const virtual = {
            "next/cache": "export function revalidatePath(){};export const unstable_cache=fn=>fn",
            "server-only": "",
            "@/lib/stripe":
              "export const STRIPE_WEBHOOK_SECRET=global.qa.secret; export function getStripe(){return global.qa.stripe}",
            "@/lib/supabase/admin": "export function supabaseAdmin(){return global.qa.service}",
            "@/lib/supabase/server": "export async function createClient(){return global.qa.current}",
          }
          b.onResolve({ filter: /.*/ }, (args) =>
            Object.hasOwn(virtual, args.path) ? { path: args.path, namespace: "qa" } : undefined,
          )
          b.onLoad({ filter: /.*/, namespace: "qa" }, (args) => ({ contents: virtual[args.path] }))
        },
      },
    ],
  })
  return Object.fromEntries(Object.keys(api).map((k) => [k, require(join(outdir, k + ".cjs"))]))
}

const request = (path, body) =>
  new NextRequest(
    "http://localhost/api/" + path,
    body
      ? { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } }
      : {},
  )
async function json(result) {
  const response = await result
  const body = await response.json()
  assert.equal(response.status, 200, JSON.stringify(body).slice(0, 250))
  return body
}

export async function checkRoutes({ db, alice, bea, admin, service, a, b, lesson, course, ok, pair }) {
  const secret = randomBytes(32).toString("hex")
  const stripe = new Stripe("sk_test_local", {
    httpClient: {
      makeRequest() {
        throw new Error("Stripe network disabled")
      },
    },
  })
  global.qa = { secret, stripe, current: alice, service }
  const realFetch = globalThis.fetch
  Object.assign(process.env, {
    GEMINI_API_KEY: "synthetic",
    GROQ_API_KEY: "synthetic",
    CLOUDFLARE_API_TOKEN: "synthetic",
    CLOUDFLARE_ACCOUNT_ID: "qa",
  })
  const providers = []
  globalThis.fetch = async (url, options) => {
    const hostname = new URL(url).hostname
    providers.push(hostname)
    if (hostname === "generativelanguage.googleapis.com") return new Response(null, { status: 503 })
    if (hostname === "api.groq.com")
      return new Response('data: {"choices":[{"delta":{"content":"Prueba local"}}]}\n\ndata: [DONE]\n\n', {
        headers: { "content-type": "text/event-stream" },
      })
    if (hostname === "api.cloudflare.com") {
      assert.equal(new Headers(options.headers).get("Upload-Length"), "4096")
      return new Response(null, {
        status: 201,
        headers: { Location: "https://example.test/tus", "stream-media-id": "qa-video" },
      })
    }
    throw new Error("Unexpected request: " + hostname)
  }
  process.env.CRON_SECRET = secret
  process.env.STRIPE_PRICE_ID_LIFETIME = "price_once"
  process.env.STRIPE_PRICE_ID_MEMBERSHIP = "price_month"
  mkdirSync(join(root, ".next"), { recursive: true })
  const outdir = mkdtempSync(join(root, ".next", "qa-routes-"))
  try {
    const { chat, image, video, enroll, progress, chart, exportData, cron, webhook } = await routes(outdir)
    const enrolled = await pair(() => json(enroll.POST(request("enroll", { formationId: course }))))
    assert.equal(enrolled[0].enrollment.id, enrolled[1].enrollment.id)
    const save = (watchedSeconds, isCompleted = false) =>
      json(progress.POST(request("progress", { lessonId: lesson, watchedSeconds, isCompleted })))
    const first = await save(120)
    assert.equal(first.progress.last_position_seconds, 120)
    const completed = await pair(() => save(240, true))
    assert.equal(
      completed.reduce((sum, c) => sum + c.completion.xpEarned, 0),
      50,
    )
    const read = await json(progress.GET(request("progress?formationId=" + course)))
    assert.equal(read.progress.length, 1)
    assert.equal(read.progress[0].progress_percent, 100)
    assert.equal(completed[0].progress.progress_percent, 100)
    assert.equal((await ok(alice.from("xp_awards").select())).length, 1)
    assert.equal((await ok(bea.from("xp_awards").select())).length, 0)
    assert.equal((await ok(alice.from("certificates").select())).length, 1)
    console.log("OK · matrícula doble, reanudación, temario, finalización, XP y certificado")
    const chatResponse = await chat.POST(request("ai/chat", { message: "Hola", lessonId: lesson }))
    assert.equal(chatResponse.status, 200)
    assert.match(await chatResponse.text(), /Prueba local/)
    assert.deepEqual(providers, ["generativelanguage.googleapis.com", "api.groq.com"])
    const history = await json(chat.GET(request("ai/chat?lessonId=" + lesson)))
    assert.equal(history.messages.length, 2)
    assert.equal((await ok(bea.from("ai_messages").select())).length, 0)
    for (const input of [{ folder: "avatars", extension: 42 }, { folder: "invalid" }, {}]) {
      assert.equal((await image.POST(request("upload/image", input))).status, 400)
    }
    const avatar = await json(image.POST(request("upload/image", { folder: "avatars", extension: "png" })))
    assert(avatar.path.startsWith("avatars/" + a + "-"))
    assert.equal(avatar.token, "qa")
    assert.equal((await image.POST(request("upload/image", { folder: "thumbnails/formations" }))).status, 403)
    const upload = () =>
      video.POST(request("upload", { fileName: "sesión.mp4", size: 4096, lessonId: lesson }))
    assert.equal((await upload()).status, 403)
    global.qa.current = admin
    assert.equal((await json(upload())).videoId, "qa-video")
    global.qa.current = alice
    console.log("OK · historial de IA en PostgreSQL, proveedores simulados, firma de avatar y vídeo TUS")
    const angle = { name: "Ascendente", sign: "Aries", degree: 1, minutes: 0, absoluteDegree: 1 }
    const payload = {
      subject: { name: "QA", birthDate: "2000-01-01", birthTime: "11:00", city: "Madrid", country: "España" },
      planets: [{ name: "Sol", sign: "Capricornio", degree: 280, absoluteDegree: 280.29, minutes: 17, house: 11, retrograde: false }],
      houses: [{ houseNumber: 1, sign: "Aries", degree: 1.55, absoluteDegree: 1.55 }],
      ascendant: angle,
      midheaven: { ...angle, name: "MC" },
    }
    // Simulate profile maintenance. Both writes must roll back together.
    await db.query("REVOKE UPDATE ON profiles FROM authenticated")
    const failed = await chart.POST(request("natal-chart", payload))
    await db.query("GRANT UPDATE ON profiles TO authenticated")
    assert.equal(failed.status, 503)
    assert.equal((await ok(alice.from("natal_charts").select())).length, 0)
    const saved = await json(chart.POST(request("natal-chart", payload)))
    assert.equal((await json(chart.POST(request("natal-chart", payload)))).id, saved.id)
    assert.equal((await json(chart.GET(request("natal-chart")))).data.id, saved.id)
    assert.equal((await chart.GET(request("natal-chart?userId=" + b))).status, 404)
    assert.equal((await ok(bea.from("natal_charts").select())).length, 0)
    assert.equal((await ok(alice.from("profiles").select("sun_sign").single())).sun_sign, "Capricornio")
    await db.query(
      "INSERT INTO daily_reflections(user_id,entry_date,mood) SELECT $1,current_date-i,'neutral' FROM generate_series(0,505) i",
      [a],
    )
    await ok(bea.from("daily_reflections").insert({ user_id: b, mood: "neutral", content: "Solo Bea" }))
    const data = await json(exportData.GET())
    assert.equal(data.diario_privado.length, 506)
    assert(data.diario_privado.every((row) => row.user_id === a))
    assert.equal(data.carta_natal.id, saved.id)
    assert.equal(data.carta_natal.houses[0].degree, 1.55)
    assert.deepEqual(data.carta_natal.planets[0], { ...payload.planets[0], degree: 10 })
    assert.equal(data.mensajes_ia.length, 2)
    assert.equal(data.certificados.length, 1)
    assert.equal((await cron.GET(request("cron/daily-phrase"))).status, 401)
    const cronRequest = (token = secret) => cron.GET(
      new Request("http://localhost/api/cron/daily-phrase", {
        headers: { authorization: "Bearer " + token },
      }),
    )
    assert.equal((await cronRequest("incorrecto")).status, 401)
    global.qa.service = { rpc() { throw new Error("QA servicio no disponible") } }
    try {
      assert.equal((await cronRequest()).status, 503)
    } finally {
      global.qa.service = service
    }
    const cronRun = () => json(cronRequest())
    assert.equal((await cronRun()).recipients, 2)
    assert.equal((await cronRun()).skipped, true)
    console.log("OK · carta natal privada, exportación paginada y autorización de cron")

    const session = {
      id: "cs_test_a",
      mode: "payment",
      customer: "cus_test_a",
      status: "complete",
      payment_status: "paid",
      metadata: { supabase_user_id: a, plan: "lifetime" },
      currency: "eur",
      amount_total: 33737,
      payment_intent: "pi_test",
      line_items: {
        data: [
          { price: { id: "price_once", type: "one_time", currency: "eur", unit_amount: 33737 }, quantity: 1 },
        ],
      },
    }
    stripe.checkout.sessions.retrieve = async (id) => {
      assert.equal(id, session.id)
      return session
    }
    const deliver = (id, type, object, invalid = false) => {
      const payload = JSON.stringify({ id, type, data: { object } })
      const signature = stripe.webhooks.generateTestHeaderString({ payload, secret })
      return webhook.POST(
        new NextRequest("http://localhost/api/webhooks/stripe", {
          method: "POST",
          headers: { "stripe-signature": signature },
          body: invalid ? payload + " " : payload,
        }),
      )
    }
    const event = ["evt_qa", "checkout.session.completed", session]
    assert.equal((await deliver(...event, true)).status, 400)
    assert.equal((await db.query("SELECT * FROM stripe_processed_events")).rowCount, 0)
    await pair(() => json(deliver(...event)))
    assert.equal((await json(deliver(...event))).duplicate, true)
    assert.equal((await ok(alice.from("one_time_purchases").select())).length, 1)
    const subscription = {
      id: "sub_a",
      customer: "cus_test_a",
      metadata: { supabase_user_id: a, plan: "membership" },
      items: {
        data: [
          {
            quantity: 1,
            current_period_start: 100,
            current_period_end: 200,
            price: {
              id: "price_month",
              currency: "eur",
              unit_amount: 9700,
              type: "recurring",
              recurring: { interval: "month", interval_count: 1, usage_type: "licensed" },
            },
          },
        ],
      },
      latest_invoice: { status: "paid", currency: "eur", amount_paid: 9700 },
    }
    stripe.subscriptions.retrieve = async (id) => {
      assert.equal(id, subscription.id)
      return subscription
    }
    for (const [status, access] of [
      ["active", "approved"],
      ["paused", "suspended"],
      ["active", "approved"],
      ["canceled", "suspended"],
    ]) {
      subscription.status = status
      await json(
        deliver("evt_" + randomBytes(8).toString("hex"), "customer.subscription.updated", subscription),
      )
      const profile = await ok(alice.from("profiles").select("access_status,has_lifetime_access").single())
      assert.equal(profile.access_status, access)
      assert.equal(profile.has_lifetime_access, true)
      assert.equal((await ok(alice.from("subscriptions").select().single())).status, status)
    }
    console.log("OK · firma Stripe, rechazo de alteración, reintentos, pago único y ciclo de suscripción")
  } finally {
    globalThis.fetch = realFetch
    delete global.qa
    rmSync(outdir, { recursive: true, force: true })
  }
}
