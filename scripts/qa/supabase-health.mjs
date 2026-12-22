import { decodeJwt } from "jose"
import { setTimeout as sleep } from "node:timers/promises"
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { homedir } from "node:os"
import { createHash } from "node:crypto"
import assert from "node:assert/strict"

// Public operations only. Never use the server key to test what a visitor sees.
const ref = "suseccacxdfozgsxkmxx"
const origin = "https://" + ref + ".supabase.co"
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
if (process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/, "") !== origin || !key)
  throw new Error("Se requiere la configuración pública de Mitra.")
if (!key.startsWith("sb_publishable_")) {
  const jwt = decodeJwt(key)
  if (jwt.role !== "anon" || jwt.ref !== ref) throw new Error("Se requiere la clave anónima de Mitra.")
}

async function request(path, headers = {}) {
  const result = await fetch(origin + path, {
    headers: { apikey: key, ...headers },
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  })
  if (!result.ok) throw new Error("HTTP " + result.status)
  return result
}
async function health() {
  const checks = [
    ["Auth", "/auth/v1/health"],
    ["Storage", "/storage/v1/status"],
    ["PostgREST", "/rest/v1/formations?select=id&is_published=eq.true&limit=0"],
    ["Categorías", "/rest/v1/categories?select=id,name&limit=0"],
    ["Catálogo", "/rest/v1/formations?select=id,modules(id,lesson_catalog(id))&is_published=eq.true&limit=0"],
  ]
  for (let n = 0; n < 3; n++) {
    if (n) await sleep(3000)
    for (const [service, path] of checks) {
      const start = Date.now()
      try {
        const response = await request(path)
        if (path.startsWith("/rest/")) assert.deepEqual(await response.json(), [])
        else await response.body?.cancel()
        console.log(service, response.status, Date.now() - start, "ms")
      } catch (error) {
        process.exitCode = 1
        console.error(service, /^HTTP \d+$/.test(error.message) ? error.message : error.name)
      }
    }
  }
}

async function catalog() {
  const snapshot = { ref, createdAt: new Date().toISOString(), scope: "public-catalog-only", data: {} }
  for (const [name, columns, filter] of [
    ["categories", "id,name,slug", ""],
    [
      "formations",
      "id,title,slug,description,thumbnail_url,difficulty,duration_minutes,sort_order",
      "&is_published=eq.true",
    ],
    ["modules", "id,title,formation_id,sort_order", "&is_published=eq.true"],
    ["lesson_catalog", "id,title,module_id,duration_seconds,is_free,sort_order,xp_reward,content_type", ""],
  ]) {
    const rows = []
    let total
    do {
      const page = await request(
        "/rest/v1/" + name + "?select=" + columns + filter + "&order=id&limit=200&offset=" + rows.length,
        { Prefer: "count=exact" },
      )
      const count = page.headers.get("content-range")?.split("/")[1]
      assert(/^\d+$/.test(count))
      total ??= Number(count)
      assert.equal(Number(count), total)
      const batch = await page.json()
      assert(Array.isArray(batch) && (batch.length || !total))
      rows.push(...batch)
    } while (rows.length < total)
    assert.equal(rows.length, total)
    assert.equal(new Set(rows.map((r) => r.id)).size, total)
    snapshot.data[name] = rows
    console.log(name, total)
  }
  const base = join(homedir(), "Library", "Application Support", "Mitra", "Backups")
  mkdirSync(base, { recursive: true, mode: 0o700 })
  const dir = mkdtempSync(join(base, "catalogo-publico-"))
  const file = join(dir, "catalogo.json")
  const value = JSON.stringify(snapshot, null, 2) + "\n"
  const hash = (data) => createHash("sha256").update(data).digest("hex")
  writeFileSync(file, value, { mode: 0o600 })
  const saved = readFileSync(file)
  assert.equal(hash(saved), hash(value))
  assert.deepEqual(JSON.parse(saved), snapshot)
  writeFileSync(file + ".sha256", hash(saved) + "  catalogo.json\n", { mode: 0o600 })
  console.log("Solo catálogo público ·", dir)
}
await (process.argv.includes("--catalog") ? catalog() : health())
