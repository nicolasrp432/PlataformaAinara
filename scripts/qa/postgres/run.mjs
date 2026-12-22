import { snapshot, verifyStaging } from "./snapshot.mjs"
import { release } from "./release.mjs"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import {
  appendFileSync,
  existsSync,
  lstatSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
} from "node:fs"
import { basename, join } from "node:path"
import { homedir } from "node:os"
import { fileURLToPath } from "node:url"
import pg from "pg"

const here = fileURLToPath(new URL(".", import.meta.url))
const root = join(here, "../../..")
const home = join(homedir(), "Library", "Application Support", "Mitra")
const bin = process.env.PGBIN || join(home, "tools/pg18/bin")
if (!process.env.POSTGREST) {
  process.env.POSTGREST = join(home, "tools/postgrest")
  process.env.MITRA_LIBPQ_DIR ??= join(home, "tools/pg18/lib")
}
assert(existsSync(join(bin, "pg_ctl")) && existsSync(process.env.POSTGREST), "Configura PGBIN y POSTGREST")
const check = process.argv.includes("--check")
const persist = check || process.argv.includes("--snapshot")
const rehearsePermissions = process.argv.includes("--permissions")
assert(!(persist && rehearsePermissions), "El ensayo de permisos requiere un clúster desechable")
const parent = process.env.MITRA_QA_DIR || join(home, "qa")
if (persist)
  assert(
    parent.startsWith("/") && lstatSync(parent).isDirectory() && !(lstatSync(parent).mode & 0o077),
    "Usa un directorio MITRA_QA_DIR privado (0700)",
  )
function lastSnapshot() {
  const dir = join(parent, "snapshots")
  const snapshots = readdirSync(dir)
    .filter((name) => /^ensayo-\w{6}$/.test(name))
    .map((name) => join(dir, name))
    .filter((path) => existsSync(join(path, "verified.json")))
    .map((path) => ({ path, manifest: JSON.parse(readFileSync(join(path, "verified.json"), "utf8")) }))
    .filter(({ manifest: m }) => m.synthetic === true && /^ensayo-pg-\w{6}$/.test(m.cluster))
    .sort((a, b) => b.manifest.createdAt.localeCompare(a.manifest.createdAt))
  assert(snapshots.length, "Ejecuta npm run staging:prepare primero")
  const data = join(parent, snapshots[0].manifest.cluster)
  assert(
    lstatSync(data).isDirectory() &&
      !(lstatSync(data).mode & 0o077) &&
      !existsSync(join(data, "postmaster.pid")),
  )
  return snapshots[0]
}
const previous = check && lastSnapshot()
const host = mkdtempSync("/tmp/mitra-pg-")
const data = check
  ? join(parent, previous.manifest.cluster)
  : persist
    ? mkdtempSync(join(parent, "ensayo-pg-"))
    : join(host, "db")
const run = (command, ...args) =>
  execFileSync(join(bin, command), args, {
    env: { PATH: process.env.PATH, LC_ALL: "C" },
    stdio: ["ignore", "ignore", "inherit"],
  })
const db = new pg.Client({
  host,
  database: check ? "mitra_staging" : "postgres",
  user: "postgres",
  port: 46549,
  ssl: false,
})
const migrations = readdirSync(join(root, "migrations"))
  .filter((f) => f.endsWith(".sql"))
  .sort()
const sql = async (path) => {
  const script = readFileSync(path, "utf8")
  try {
    await db.query(script)
  } catch (e) {
    if (!e.message.includes("Reconcile duplicate subscriptions"))
      console.error(path, e.code, e.message, e.position && script.slice(e.position - 1, e.position + 65))
    throw e
  }
}
const migration = (name) => sql(join(root, "migrations", name))
async function baseline() {
  await sql(join(here, "platform.sql"))
  for (const file of readdirSync(join(root, "scripts")).sort()) {
    if (!/^(00[12345]|008_|009|010|011).*\.sql$/.test(file)) continue
    await sql(join(root, "scripts", file))
    if (file.startsWith("004")) await sql(join(here, "dashboard.sql"))
  }
  for (const name of migrations) {
    const n = Number(name.slice(0, 4))
    // Reproduce the observed missing category before repairing it in release().
    if (n >= 3 && n <= 34 && ![18, 20, 29, 31].includes(n)) await migration(name)
  }
  console.log("OK · esquema previo a 0035")
}
let running = false
try {
  if (!check)
    run(
      "initdb",
      "-D",
      data,
      "-U",
      "postgres",
      "--auth-local=trust",
      "--auth-host=reject",
      "--encoding=UTF8",
      "--locale=C",
      ...(persist ? [] : ["--no-sync"]),
      "--no-instructions",
    )
  if (persist && !check)
    appendFileSync(
      join(data, "postgresql.conf"),
      "\nlisten_addresses = ''\nunix_socket_directories = ''\nwal_level = logical\n",
    )
  run(
    "pg_ctl",
    "-D",
    data,
    "-l",
    join(host, "postgres.log"),
    "-o",
    `-h '' -k ${host} -p 46549 -c wal_level=logical`,
    "-w",
    "start",
  )
  running = true
  await db.connect()
  if (check) {
    await verifyStaging({ host, db, ...previous })
  } else {
    await baseline()
    // The dashboard created these policies separately. The test schema has
    // is_platform_admin(), which performs the same profile check as is_admin().
    await db.query(`
      ALTER TABLE mentors ENABLE ROW LEVEL SECURITY;
      ALTER TABLE mentor_availability ENABLE ROW LEVEL SECURITY;
      ALTER TABLE mentor_blocked_dates ENABLE ROW LEVEL SECURITY;
      CREATE POLICY mentors_admin ON mentors USING (public.is_platform_admin());
      CREATE POLICY availability_admin ON mentor_availability USING (public.is_platform_admin());
      CREATE POLICY dates_admin ON mentor_blocked_dates USING (public.is_platform_admin());
      CREATE POLICY mentors_visible ON mentors FOR SELECT USING (is_active);
      CREATE POLICY availability_visible ON mentor_availability FOR SELECT USING (true);
      CREATE POLICY dates_visible ON mentor_blocked_dates FOR SELECT USING (true);
    `)
    await release(
      db,
      migrations.filter((f) => /^(00(3[5-9]|4[012])|[0-9]{14})_/.test(f)),
      migration,
      host,
      { rehearsePermissions },
    )
    if (persist) {
      await snapshot({ host, db, bin, parent, cluster: basename(data) })
      console.log("Base local independiente:", data)
    }
  }
} catch (e) {
  console.error(e.message, e.detail ?? "", e.where ?? "")
  process.exitCode = 1
} finally {
  await db.end()
  if (running) run("pg_ctl", "-D", data, "-m", "fast", "-w", "stop")
  rmSync(host, { recursive: true, force: true })
}
