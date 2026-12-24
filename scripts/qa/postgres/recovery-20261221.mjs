// Recovery rehearsal for the verified December 21 and 22 snapshots. Never connect to a remote database.
import { execFileSync } from "node:child_process"
import { join, resolve } from "node:path"
import { homedir } from "node:os"
import { readFileSync, writeFileSync, mkdtempSync, rmSync, mkdirSync } from "node:fs"
import { createHash } from "node:crypto"
import assert from "node:assert/strict"
import { rehearsalSql } from "./rehearse-history.mjs"
import { prepareRecovery } from "./isolated-restore.mjs"
process.umask(0o077)

const bin = join(homedir(), "Library/Application Support/Mitra/tools/pg18/bin")
const folder = process.argv[2]
assert.ok(folder, "Indica el directorio privado del respaldo del 21 o 22 de diciembre.")
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex")
const sums = readFileSync(join(folder, "SHA256SUMS"))
// Reject any other archive before running SQL. New snapshots need an independent review.
const reviewed = new Set([
  "12c1800482b9eb3a6c71616ecfeb9a132659964ed905f0170b10dfd2a49c017e",
  "694dee0287a0781a620369bc372699f41cb5fbc9314737793818315d80ccc44e",
  "d77849734b18388aefade3cc065412d45e94f2e6a747e8ceef0595e590f508fe",
])
assert.ok(reviewed.has(hash(sums)), "El respaldo no corresponde a una copia verificada de Mitra.")
for (const line of sums.toString().trim().split("\n")) {
  assert.ok(hash(readFileSync(join(folder, line.slice(66)))) === line.slice(0, 64))
}
const archive = resolve(folder, "mitra.dump")
const digest = createHash("sha256").update(readFileSync(archive)).digest("hex")
assert.ok(digest === JSON.parse(readFileSync(join(folder, "backup.json"))).sha256)
const host = mkdtempSync("/tmp/mitra-recovery-")
const data = join(host, "db")
const log = join(host, "server.log")
const port = "48162"
const run = (exe, args, input) =>
  execFileSync(join(bin, exe), args, {
    cwd: host,
    env: { LC_ALL: "C", PATH: process.env.PATH },
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
    input,
    timeout: 60000,
    maxBuffer: 64000000,
  })
const dbargs = ["-h", host, "-p", port, "-d", "postgres", "-w"]
const query = (sql, user = "restore_local") =>
  run("psql", [...dbargs, "-qAtX", "-v", "ON_ERROR_STOP=1", "-U", user], sql).trim()
let started = false,
  stage = "inicio"
try {
  run("initdb", [
    "-D",
    data,
    "-U",
    "postgres",
    "--auth-local=trust",
    "--auth-host=reject",
    "-E",
    "UTF8",
    "--locale=C",
    "--no-sync",
  ])
  run("pg_ctl", [
    "-D",
    data,
    "-o",
    "-h '' -k " +
      host +
      " -p " +
      port +
      " -c wal_level=logical -c log_min_error_statement=panic -c log_statement=none",
    "-l",
    log,
    "-w",
    "start",
  ])
  started = true
  stage = "aislamiento"
  query(
    "CREATE ROLE restore_local LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE; GRANT CREATE ON DATABASE postgres TO restore_local; GRANT CREATE ON SCHEMA public TO restore_local; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS; CREATE PUBLICATION supabase_realtime;",
    "postgres",
  )
  stage = "comprobar la restauración aislada y su limpieza ante errores"
  const drill = prepareRecovery(bin, folder, digest)
  assert.throws(
    () => query(drill.sql.replace("ROLLBACK;", "SELECT 1/0;")),
    (e) => String(e.stderr).includes("division by zero"),
  )
  assert.equal(
    query(
      "SELECT count(*) FROM pg_namespace WHERE left(nspname," +
        drill.prefix.length +
        ")='" +
        drill.prefix +
        "'",
    ),
    "0",
  )
  console.log("Restauración aislada en local", drill.verify(query(drill.sql)))
  const toc = run("pg_restore", ["--list", archive])
    .split("\n")
    .filter((l) => /^\d+; /.test(l))
  const schemas = "(?:auth|public|realtime|storage|supabase_migrations|extensions)"
  const match = new RegExp(
    "^\\d+; \\d+ \\d+ (?:(?:TABLE|TABLE ATTACH|TABLE DATA|SEQUENCE|SEQUENCE OWNED BY|SEQUENCE SET|TYPE|DEFAULT|CONSTRAINT|FK CONSTRAINT|INDEX) " +
      schemas +
      " |SCHEMA - " +
      schemas +
      " |FUNCTION realtime (?:to_regrole|filters_hash)\\()",
  )
  const lines = toc.filter(
    (l) =>
      match.test(l) ||
      /\d+ (?:ACL|ROW SECURITY|POLICY|TRIGGER|VIEW|FUNCTION) public |\d+ FUNCTION (?:auth (?:uid|role|jwt|email)|realtime topic|storage (?:foldername|extension|filename))\(|TRIGGER auth users on_auth_user_created /.test(
        l,
      ),
  )
  const list = join(host, "restore.list")
  writeFileSync(list, lines.join("\n") + "\n")
  stage = "restauración"
  run("pg_restore", [
    ...dbargs,
    "-U",
    "restore_local",
    "-L",
    list,
    "--exit-on-error",
    "--no-owner",
    "--single-transaction",
    archive,
  ])
  stage = "recuentos"
  const copies = run("pg_restore", ["--data-only", "--file=-", archive]).split("\n")
  const expected = new Map()
  let current = null
  for (const line of copies) {
    if (current) {
      if (line === "\\.") current = null
      else expected.set(current, expected.get(current) + 1)
    } else if (line.startsWith("COPY ")) {
      const name = line.split(" ")[1]
      assert.ok(/^[a-z0-9_]+\.[a-z0-9_]+$/.test(name))
      current = name
      expected.set(current, 0)
    }
  }
  assert.ok(expected.size === toc.filter((l) => l.includes(" TABLE DATA ")).length)
  assert.ok(expected.get("vault.secrets") === 0)
  expected.delete("vault.secrets")
  const results = query(
    [...expected.keys()].map((name) => "SELECT count(*) FROM ONLY " + name + ";").join("\n"),
  ).split("\n")
  assert.ok(results.length === expected.size)
  assert.ok([...expected.values()].every((n, i) => n === Number(results[i])))
  const objects = readFileSync(join(folder, "storage.ndjson"), "utf8")
    .trim()
    .split("\n")
    .map((x) => JSON.parse(x))
  const remote = JSON.parse(
    query(
      "SELECT json_agg(json_build_object('bucket',bucket_id,'name',name,'size',metadata->>'size','etag',metadata->>'eTag')) FROM storage.objects;",
    ),
  )
  assert.ok(
    remote.length === objects.length &&
      objects.every((o) =>
        remote.some(
          (r) => r.name === o.name && r.bucket === o.bucket && r.size === o.size && r.etag === o.etag,
        ),
      ),
  )
  const checksums = readFileSync(join(folder, "storage.sha256"), "utf8").trim().split("\n")
  assert.ok(checksums.length === objects.length)
  for (const [i, obj] of objects.entries()) {
    const file = readFileSync(join(folder, "storage/object-" + (i + 1)))
    assert.ok(
      file.length === Number(obj.size) &&
        createHash("sha256").update(file).digest("hex") === checksums[i].slice(0, 64),
    )
  }
  stage = "reconstrucción local de objetos"
  for (const [i, obj] of objects.entries()) {
    const parts = [obj.bucket, ...obj.name.split("/")]
    assert.ok(parts.every((s) => s && s !== "." && s !== ".." && !s.includes("/")))
    const path = join(host, "restored", ...parts)
    mkdirSync(join(path, ".."), { recursive: true })
    writeFileSync(path, readFileSync(join(folder, "storage/object-" + (i + 1))), { flag: "wx" })
    assert.ok(createHash("sha256").update(readFileSync(path)).digest("hex") === checksums[i].slice(0, 64))
  }
  stage = "servicios locales"
  const tables = toc
    .filter((l) => l.includes(" PUBLICATION TABLE public supabase_realtime "))
    .map((l) => l.split(" ")[7])
  assert.ok(tables.every((t) => /^[a-z_]+$/.test(t)))
  query("ALTER PUBLICATION supabase_realtime ADD TABLE " + tables.join(","), "postgres")
  query(
    "GRANT USAGE ON SCHEMA public,auth,storage,realtime TO anon,authenticated,service_role; GRANT ALL ON storage.objects, realtime.messages TO anon,authenticated,service_role;",
  )
  const manifest = JSON.parse(readFileSync("scripts/qa/staging-history.json", "utf8"))
  // Counts only. Never print database values, paths of stored objects or SQL errors.
  const metadata = () =>
    query(
      "select count(*), count(*) filter(where rowsecurity),(select count(*) from pg_policies where schemaname='public'),(select count(*) from pg_trigger where not tgisinternal and tgrelid in(select oid from pg_class where relnamespace='public'::regnamespace)) from pg_tables where schemaname='public'",
    )
  const before = metadata()
  stage = "ensayo del historial y reversión en una transacción"
  assert.ok(query(rehearsalSql()).endsWith("21"))
  assert.equal(query("SELECT count(*) FROM supabase_migrations.schema_migrations;"), "3")
  assert.equal(metadata(), before)
  console.log("Historial en ensayo de 3 a 21 versiones, 53 indicadores correctos y vuelta a 3 versiones")
  const check = () => query(readFileSync("scripts/sql/mitra-preflight.sql", "utf8")).split("\n")
  for (const [name, sha] of Object.entries(manifest)) {
    stage = "migración " + name
    const sql = readFileSync(join("migrations", name), "utf8")
    assert.ok(createHash("sha256").update(sql).digest("hex") === sha)
    query(sql)
  }
  stage = "preflight"
  const after = metadata()
  assert.equal(after.split("|")[0], "52")
  assert.equal(after.split("|")[1], "52")
  const preflight = check()
  const passed = preflight.filter((x) => x.endsWith("|t")).length
  console.log({ before, after, passed, checks: preflight.length })
  assert.equal(passed, 52)
  assert.equal(preflight.length, 52)
  const report = {
    passed,
    migrations: Object.keys(manifest).length,
    at: new Date().toISOString(),
    sha256: digest,
    restoredTableData: expected.size,
    publicTableData: [...expected.keys()].filter((x) => x.startsWith("public.")).length,
    emptyVaultChecked: true,
    storageObjects: objects.length,
    matchedAllCounts: true,
    scope:
      "Local PostgreSQL data restore, excluding empty vault and managed services. Public policies, triggers, grants and migrations exercised locally.",
    keysAndConstraints: lines.filter((l) => l.includes(" CONSTRAINT ")).length,
  }
  console.log("OK", report)
} catch (e) {
  console.error("Fallo", stage, e.code ?? "sin detalles")
  process.exitCode = 1
} finally {
  if (started) run("pg_ctl", ["-D", data, "-m", "fast", "-w", "stop"])
  rmSync(host, { recursive: true, force: true })
  console.log("Entorno de recuperación temporal eliminado")
}
