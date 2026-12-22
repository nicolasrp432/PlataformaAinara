// Build an isolated CLI migration directory. No network, credentials or writes to the database.
import { createHash } from "node:crypto"
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import assert from "node:assert/strict"

const root = fileURLToPath(new URL("../../", import.meta.url))
const migrations = join(root, "migrations")
const manifest = JSON.parse(readFileSync(join(root, "scripts/qa/staging-history.json"), "utf8"))
const files = readdirSync(migrations).filter(name => /^(00(29|3[5-9]|4[012])|[0-9]{14})_.*\.sql$/.test(name)).sort()
assert.deepEqual(files, Object.keys(manifest))
assert.equal(files.length, 17)
const setup = process.argv[2] ? readFileSync(process.argv[2], "utf8") : null
let position = -1
const verified = files.map(name => {
  const sql = readFileSync(join(migrations, name), "utf8")
  assert.equal(createHash("sha256").update(sql).digest("hex"), manifest[name], "SQL modificado: " + name)
  if (setup !== null && name.startsWith("00")) {
    // The installation used one outer transaction for the whole batch.
    const body = sql.replace(/^BEGIN;\s*$/m, "").replace(/^COMMIT;\s*$/m, "")
    const offset = setup.indexOf(body)
    assert(offset > position && offset === setup.lastIndexOf(body), "Revisar instalación de " + name)
    position = offset
  }
  return { name, sql }
})
process.umask(0o077)
const workdir = mkdtempSync(join(tmpdir(), "mitra-history-"))
const target = join(workdir, "supabase", "migrations")
mkdirSync(target, { recursive: true })
for (const { name, sql } of verified) writeFileSync(join(target, name), sql, { flag: "wx" })
console.log(JSON.stringify({ workdir, versions: files.map(f => f.split("_")[0]), setupChecked: setup !== null }))
