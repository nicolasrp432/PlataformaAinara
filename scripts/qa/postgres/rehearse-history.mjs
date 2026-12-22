import { readFileSync } from "node:fs"
import { createHash } from "node:crypto"
import assert from "node:assert/strict"

// Exclusively for the disposable PostgreSQL replica created by the recovery test.
export function rehearsalSql() {
  const legacy = ["20260116221805", "20260116221841", "20260116222020"]
  const map = JSON.parse(readFileSync("scripts/qa/staging-history.json", "utf8"))
  assert.equal(Object.keys(map).length, 17)
  const body = [
    "BEGIN;",
    "SET LOCAL lock_timeout='2s';",
    "SET LOCAL statement_timeout='15s';",
    "SET LOCAL search_path = public, extensions;",
    "LOCK TABLE supabase_migrations.schema_migrations IN SHARE ROW EXCLUSIVE MODE;",
    "DO $check$ BEGIN IF (SELECT array_agg(version ORDER BY version) FROM supabase_migrations.schema_migrations) IS DISTINCT FROM ARRAY['" +
      legacy.join("','") +
      "']::text[] THEN RAISE EXCEPTION 'historial inesperado'; END IF; END $check$;",
  ]
  for (const [name, sha] of Object.entries(map)) {
    const [, version, label] = name.match(/^(\d+)_([a-z0-9_]+)\.sql$/)
    const original = readFileSync("migrations/" + name, "utf8")
    assert.equal(createHash("sha256").update(original).digest("hex"), sha)
    const sql = original.replace(/^BEGIN;\s*$/m, "").replace(/^COMMIT;\s*$/m, "")
    assert(!/^(?:BEGIN|COMMIT|ROLLBACK);/im.test(sql))
    assert(!sql.includes("$mitra_sql$"))
    body.push(
      sql,
      "INSERT INTO supabase_migrations.schema_migrations(version,name,statements) VALUES ('" +
        version +
        "','" +
        label +
        "',ARRAY[$mitra_sql$" +
        sql +
        "$mitra_sql$]);",
    )
  }
  const report = readFileSync("scripts/sql/mitra-preflight.sql", "utf8")
  const select = report.slice(
    report.indexOf("WITH checks("),
    report.indexOf("SELECT stage, item, ok FROM checks"),
  )
  assert.ok(select.startsWith("WITH checks("))
  body.push(
    "SET LOCAL search_path = public, extensions;",
    "DO $verify$ BEGIN IF (SELECT count(*) FROM supabase_migrations.schema_migrations) <> 20 OR NOT (" +
      select +
      " SELECT count(*)=52 AND count(*) FILTER(WHERE ok IS TRUE)=52 FROM checks) THEN RAISE EXCEPTION 'verificación final fallida'; END IF; END $verify$;",
    "SELECT count(*) FROM supabase_migrations.schema_migrations;",
    "ROLLBACK;",
  )
  return body.join("\n")
}
