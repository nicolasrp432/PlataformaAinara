import { inspectArchive } from "./archive.mjs"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import pg from "pg"
import { withGateway } from "./gateway.mjs"

const report = readFileSync(new URL("../../sql/mitra-preflight.sql", import.meta.url), "utf8")
const roles = readFileSync(fileURLToPath(new URL("platform.sql", import.meta.url)), "utf8").split(
  "CREATE SCHEMA auth;",
)[0]
const hash = (file) => createHash("sha256").update(readFileSync(file)).digest("hex")

// This function only sees a brand new local cluster, after its synthetic tests.
// Never pass a production dump into this workflow.
export async function snapshot({ host, db, bin, parent, cluster }) {
  assert.match(host, /^\/tmp\/mitra-pg-[\w-]+$/)
  const dir = join(parent, "snapshots")
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const folder = mkdtempSync(join(dir, "ensayo-"))
  const dump = join(folder, "mitra-qa.dump")
  const roleFile = join(folder, "roles-qa.sql")
  const local = { host, user: "postgres", port: 46549, ssl: false }
  const database = "mitra_staging"
  const run = (binary, ...args) =>
    execFileSync(
      join(bin, binary),
      ["--host", host, "--port", "46549", "--username", "postgres", "--no-password", ...args],
      {
        env: { PATH: process.env.PATH, LC_ALL: "C" },
        stdio: ["ignore", "ignore", "inherit"],
      },
    )
  writeFileSync(roleFile, roles, { mode: 0o600 })
  run("pg_dump", "--format=custom", "--file", dump, "postgres")
  const digest = await inspectArchive(bin, dump)
  await db.query("CREATE DATABASE mitra_staging TEMPLATE template0")
  run("pg_restore", "--single-transaction", "--exit-on-error", "--dbname", database, dump)
  const restored = new pg.Client({ ...local, database })
  try {
    await restored.connect()
    const result = await restored.query(report)
    const checks = result.find((r) => r.command === "SELECT").rows
    assert(checks.length && checks.every((row) => row.ok))
    const counts = await inventory(restored)
    assert.deepEqual(counts, await inventory(db))
    const manifest = {
      createdAt: new Date().toISOString(),
      synthetic: true,
      cluster,
      database,
      tables: counts,
      checks: checks.length,
      sha256: { dump: digest, roles: hash(roleFile) },
    }
    writeFileSync(join(folder, "verified.json"), JSON.stringify(manifest, null, 2) + "\n", { mode: 0o600 })
    console.log(
      "OK · restauración de ensayo verificada",
      Object.keys(counts).length,
      "tablas,",
      checks.length,
      "controles,",
      folder,
    )
  } finally {
    await restored.end()
  }
}

async function inventory(client) {
  const tables = await client.query(
    "SELECT schemaname, tablename FROM pg_tables WHERE schemaname IN ('public','auth','storage','realtime') ORDER BY 1,2",
  )
  const totals = {}
  for (const { schemaname, tablename } of tables.rows) {
    const name = [schemaname, tablename].map(pg.escapeIdentifier).join(".")
    totals[name] = (await client.query("SELECT count(*)::int AS n FROM " + name)).rows[0].n
  }
  return totals
}
export async function verifyStaging({ host, db, path, manifest }) {
  assert.equal(manifest.database, "mitra_staging")
  assert.equal(hash(join(path, "mitra-qa.dump")), manifest.sha256.dump)
  assert.equal(hash(join(path, "roles-qa.sql")), manifest.sha256.roles)
  await db.query("SET default_transaction_read_only = on")
  assert.deepEqual(await inventory(db), manifest.tables)
  const checks = (await db.query(report)).find((r) => r.command === "SELECT").rows
  assert.equal(checks.length, manifest.checks)
  assert(checks.every((row) => row.ok))
  const {
    rows: [account],
  } = await db.query("SELECT id FROM auth.users WHERE email='a@example.test'")
  await withGateway(
    host,
    async (client) => {
      const alice = await client(account.id)
      const result = await alice.from("profiles").select("id,deletion_requests(status)")
      assert.equal(result.error, null)
      assert.deepEqual(
        result.data.map((row) => row.id),
        [account.id],
      )
      const anon = await client(undefined, "anon")
      assert.equal((await anon.rpc("mitra_unread_messages")).error?.code, "42501")
    },
    "mitra_staging",
  )
  console.log("OK · copia, recuentos, controles SQL y accesos PostgREST en mitra_staging")
}
