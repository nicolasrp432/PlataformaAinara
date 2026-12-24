// Server-action contracts with an in-memory Supabase double. No network or credentials.
const assert = require("node:assert/strict")
const path = require("node:path")
const esbuild = require("esbuild")
const root = path.resolve(__dirname, "../..")
const owner = "5bf367ee-c85a-4767-aa2f-11baf86401a0"
const post = "1b7a2567-5e2e-41c1-8f5e-ecc2052ca38a"
const peer = "5207cc66-cb72-456d-a467-df4ec316570f"
const date = "2026-03-11T08:03:02.342311+00:00"
const writes = []
let admin = false
let approved = true
let missingSupport = false
let missingSkill = false
let followError
let expectedScope = {}
let reportError
let reads = 0
let notices = 0
const db = {
  auth: { getUser: async () => ({ data: { user: { id: owner } } }) },
  from(table) {
    const filters = {}
    let columns
    let write
    return {
      select(value) {
        if (table === "reflection_reports") assert.equal(write?.method, "update", "Only moderation may read reports")
        columns = value
        return this
      },
      eq(key, value) { filters[key] = value; return this },
      is(key, value) { filters[key] = value; return this },
      order() { return this },
      or(value) { filters.or = value; return this },
      limit() { return this },
      gte() { return { count: 0 } },
      insert(value) {
        write = { method: "insert", table, value }
        writes.push(write)
        if (table === "reflection_reports") return { error: reportError }
        return this
      },
      delete() {
        write = { method: "delete", table, filters }
        writes.push(write)
        return this
      },
      update(value) {
        write = { method: "update", table, value, filters }
        writes.push(write)
        return this
      },
      single() {
        return { data: { id: post, created_at: date } }
      },
      maybeSingle() {
        assert.deepEqual(filters, { id: post, is_public: true, lesson_id: null, parent_id: null })
        return { data: { user_id: peer } }
      },
      then(resolve) {
        if (table === "circle_follows") {
          if (write) return resolve({ error: followError })
          assert.deepEqual(filters, { user_id: owner })
          return resolve({ data: [{ skill: "tiempo" }, { skill: "unavailable" }] })
        }
        if (table === "reflection_reports") return resolve({ data: [{ reflection_id: post }] })
        assert.equal(table, "reflections")
        assert.deepEqual(filters, { is_public: true, lesson_id: null, parent_id: null, ...expectedScope })
        reads++
        if (missingSkill && columns.includes(",skill")) {
          return resolve({ error: { code: missingSkill, message: "reflections.skill missing" } })
        }
        if (missingSupport && columns.includes("support_kind")) {
          return resolve({ error: { code: missingSupport, message: "reflections.support_kind missing" } })
        }
        resolve({ data: [] })
      },
    }
  },
}

async function run() {
  const bundle = await esbuild.build({
    stdin: {
      contents: `
        export * from "./app/(platform)/taberna/actions"
        export * from "./app/(admin)/admin/comments/actions"
      `,
      resolveDir: root,
    },
    bundle: true, platform: "node", format: "cjs", write: false,
    plugins: [{
      name: "isolated-circles",
      setup(build) {
        build.onResolve({ filter: /^(next\/cache|@\/lib\/(supabase\/server|guards|access|data-access|zone|services\/notifications|services\/xpService))$/ },
          () => ({ namespace: "mock", path: "mock" }))
        build.onLoad({ filter: /.*/, namespace: "mock" }, () => ({
          contents: `
            export const createClient = () => mocks.db
            export const getAccessTier = () => mocks.approved()
            export const hasFullAccess = value => Boolean(value)
            export const requireAdmin = () => { if (!mocks.admin()) throw Error("forbidden") }
            export const createNotification = (id, type, message) => mocks.notify(message)
            export const getToday = async () => "2026-12-24"
            export const awardXP = (db, source, entry, day) => ({xpEarned: day === "2026-12-24" ? 20 : 0})
            export const revalidatePath = () => {}
          `,
        }))
      },
    }],
  })
  const actions = {}
  new Function("module", "mocks", bundle.outputFiles[0].text)(actions, {
    db, admin: () => admin, approved: () => approved, notify: () => { notices++ },
  })
  const { createReflection, reportReflection, readCommunityPage, resolveReflectionReport, setCircleFollow, readFollowedCircles } = actions.exports
  const draft = new FormData()
  draft.set("owner", owner)
  draft.set("content", "Mi experiencia")
  draft.set("category", "practice")
  draft.set("support_kind", "listen")
  const report = { reflectionId: post, reason: "privacy", owner }
  assert.ok((await createReflection(draft)).error)
  draft.set("audience", "community")
  approved = false
  assert.ok((await createReflection(draft)).error)
  assert.ok((await readCommunityPage({})).error)
  assert.ok((await reportReflection(report)).error)
  const preference = { skill: "tiempo", follow: true, owner }
  assert.ok((await setCircleFollow(preference)).error)
  assert.ok((await readFollowedCircles()).error)
  approved = true
  assert.ok((await setCircleFollow({ ...preference, owner: peer })).error)
  assert.ok((await setCircleFollow({ ...preference, skill: "other" })).error)
  assert.ok((await setCircleFollow({ ...preference, follow: "false" })).error)
  assert.ok((await reportReflection({ ...report, owner: peer })).error)
  assert.ok((await reportReflection({ ...report, reason: "anything" })).error)
  await assert.rejects(resolveReflectionReport(post, "privacy", date), /forbidden/)
  assert.equal(writes.length, 0)
  assert.equal((await createReflection(draft)).xpAwarded, 20)
  assert.deepEqual(writes.at(-1).value, {
    user_id: owner, category: "practice", content: "Mi experiencia", is_public: true, support_kind: "listen",
  })
  draft.set("skill", "fake")
  assert.ok((await createReflection(draft)).error)
  draft.set("skill", "tiempo")
  assert.equal((await createReflection(draft)).xpAwarded, 20)
  assert.equal(writes.at(-1).value.skill, "tiempo")
  draft.set("parent_id", post)
  assert.ok((await createReflection(draft)).error)
  draft.delete("support_kind")
  assert.ok((await createReflection(draft)).error)
  draft.delete("skill")
  assert.equal((await createReflection(draft)).xpAwarded, 0)
  assert.equal(notices, 0, "The database sends one reply notification. Do not send a duplicate from the action.")
  assert.ok((await reportReflection(report)).success)
  assert.deepEqual(writes.at(-1).value, { reporter_id: owner, reason: "privacy", reflection_id: post })
  reportError = { code: "23505" }
  assert.ok((await reportReflection(report)).duplicate)
  reportError = { code: "42501" }
  assert.ok((await reportReflection(report)).error)
  admin = true
  assert.ok((await resolveReflectionReport(post, "privacy", date)).success)
  const resolved = writes.at(-1)
  assert.deepEqual(Object.keys(resolved.value), ["resolved_at"])
  assert.deepEqual(resolved.filters, { reflection_id: post, reason: "privacy", created_at: date, resolved_at: null })
  assert.equal((await readCommunityPage({})).circlesReady, true)
  missingSupport = "42703"
  assert.equal((await readCommunityPage({})).circlesReady, false)
  missingSupport = "42501"
  assert.ok((await readCommunityPage({})).error)
  assert.equal(reads, 4)
  missingSupport = false
  missingSkill = "42703"
  const legacy = await readCommunityPage({})
  assert.equal(legacy.skillsReady, false)
  assert.equal(legacy.circlesReady, true)
  expectedScope = { skill: "pausa" }
  assert.ok((await readCommunityPage({ skill: "pausa" })).error)
  assert.equal(reads, 7, "A missing skill column must never broaden a thematic read")
  missingSkill = false
  assert.equal((await readCommunityPage({ skill: "pausa" })).skillsReady, true)
  assert.ok((await readCommunityPage({ skill: "invalid" })).error)
  expectedScope = { skill: "pausa", category: "practice", or: `created_at.lt.${date},and(created_at.eq.${date},id.lt.${post})` }
  assert.equal((await readCommunityPage({ skill: "pausa", category: "practice", before: { created_at: date, id: post } })).skillsReady, true)
  expectedScope = { parent_id: post }
  assert.ok((await readCommunityPage({ parent: post })).items)
  assert.deepEqual((await readFollowedCircles()).skills, ["tiempo"])
  assert.equal((await setCircleFollow(preference)).following, true)
  assert.deepEqual(writes.at(-1).value, { user_id: owner, skill: "tiempo" })
  followError = { code: "23505" }
  assert.equal((await setCircleFollow(preference)).following, true)
  followError = { code: "42501" }
  assert.ok((await setCircleFollow(preference)).error)
  followError = null
  assert.equal((await setCircleFollow({ ...preference, follow: false })).following, false)
  assert.deepEqual(writes.at(-1).filters, { user_id: owner, skill: "tiempo" })
  console.log("Circles server contracts passed: access, preview, support, notification, moderation, legacy schema, scoped skill pagination and follow preferences.")
}
run().catch(error => { console.error(error); process.exitCode = 1 })
