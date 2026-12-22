// Exercise Next middleware and account export with both clients isolated.
const assert = require("node:assert/strict")
const path = require("node:path")
const esbuild = require("esbuild")
const fs = require("node:fs")
const { NextRequest } = require("next/server")
const root = path.resolve(__dirname, "../..")
const outdir = path.join(root, ".next", "qa-account-" + process.pid)
const profile = { id: "owner", role: "student", has_lifetime_access: true, deletion_requests: [] }
let user = profile
let failRead = false
let failProfile = false
const observed = new Set()

global.__accountDB = {
  auth: { getUser: async () => ({ data: { user } }) },
  from(table) {
    return {
      select(columns) {
        if (table === "mentorship_sessions") assert.doesNotMatch(columns, /(^|,)notes|\*/)
        if (table === "ai_messages") assert.match(columns, /ai_conversations!inner/)
        return this
      },
      eq(key, id) {
        const ownerColumn = { profiles: "id", messages: "sender_id", ai_messages: "ai_conversations.user_id", profile_comments: "author_id" }
        assert.equal(key, ownerColumn[table] || "user_id")
        assert.equal(id, "owner")
        return this
      },
      order(column) { assert.equal(column, table === "circle_follows" ? "skill" : "id"); return this },
      async single() { return failProfile ? { error: {} } : { data: profile } },
      async range(start, end) {
        observed.add(table)
        if (failRead && table === "certificates") return { error: {} }
        const count = table === "daily_reflections" ? 1023 : table === "emotional_records" ? 2 : table === "profiles" ? 1 : 0
        const size = Math.min(end - start + 1, count - start, 200)
        return { count, data: Array.from({ length: size }, (_, i) => ({ id: start + i })) }
      },
    }
  },
}

async function run() {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost"
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "local"
  await esbuild.build({
    entryPoints: { account: root + "/app/api/account/export/route.ts", middleware: root + "/lib/supabase/middleware.ts" },
    bundle: true, platform: "node", packages: "external", format: "cjs", outdir,
    tsconfig: root + "/tsconfig.json",
    plugins: [{
      name: "test-database",
      setup(build) {
        build.onResolve({ filter: /^(@supabase\/ssr|@\/lib\/supabase\/server)$/ }, args => ({ namespace: "mock", path: args.path }))
        build.onLoad({ filter: /.*/, namespace: "mock" }, () => ({
          contents: "export const createServerClient = () => global.__accountDB; export const createClient = createServerClient",
        }))
      },
    }],
  })
  const { GET } = require(path.join(outdir, "account.js"))
  const { updateSession } = require(path.join(outdir, "middleware.js"))
  const visit = url => updateSession(new NextRequest("http://localhost" + url))
  const response = await GET()
  assert.equal(response.status, 200)
  assert.equal(response.headers.get("cache-control"), "no-store")
  const data = await response.json()
  assert.equal(data.diario_privado.length, 1023)
  assert.equal(data.diario_privado.at(-1).id, 1022)
  assert.equal(observed.size, 20)
  assert.deepEqual(data.retos_cotidianos, [])
  assert.deepEqual(data.circulos_seguidos, [])
  assert.deepEqual(data.entrenamiento_emocional, [{ id: 0 }, { id: 1 }])
  failRead = true
  const unavailable = await GET()
  assert.equal(unavailable.status, 503)
  assert.equal(unavailable.headers.has("content-disposition"), false)
  assert.equal((await visit("/dashboard")).status, 200)
  profile.deletion_requests = [{ status: "pending" }]
  assert.equal((await visit("/dashboard")).headers.get("location"), "http://localhost/pending")
  assert.equal((await visit("/api/enroll")).status, 403)
  for (const route of ["/pending", "/logout", "/api/account/export", "/api/checkout/portal", "/api/webhooks/stripe"]) {
    assert.equal((await visit(route)).status, 200, route)
  }
  profile.deletion_requests = [{ status: "cancelled" }]
  assert.equal((await visit("/library")).status, 200)
  failProfile = true
  assert.equal((await visit("/dashboard")).status, 503)
  user = null
  assert.equal((await GET()).status, 401)
  const login = await visit("/profile?tab=chart")
  assert.equal(new URL(login.headers.get("location")).searchParams.get("redirect"), "/profile?tab=chart")
}

run().catch(error => { console.error(error); process.exitCode = 1 })
  .finally(() => fs.rmSync(outdir, { recursive: true, force: true }))
