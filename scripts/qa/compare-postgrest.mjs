// Public, zero-row probes only. Never print request headers, keys or response bodies.
import { readFileSync } from "node:fs"
import { parseEnv } from "node:util"
import { setTimeout as sleep } from "node:timers/promises"
import assert from "node:assert/strict"
import { decodeJwt } from "jose"

const checkCommunity = process.argv[2] === "--community"
assert(process.argv.length === (checkCommunity ? 3 : 2), "Uso: compare-postgrest.mjs [--community]")

const targets = [
  ["producción", "suseccacxdfozgsxkmxx", ".env.local"],
  ["ensayo", "ofrhvanbsefnshxbjesb", ".env.staging.local"],
].map(([label, ref, file]) => {
  const env = parseEnv(readFileSync(file, "utf8"))
  const origin = "https://" + ref + ".supabase.co"
  assert(env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") === origin, "Destino inesperado")
  const apikey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  if (!apikey?.startsWith("sb_publishable_")) {
    const claims = decodeJwt(apikey)
    assert(claims.ref === ref && claims.role === "anon", "Se necesita la clave pública")
  }
  return { label, origin, apikey }
})

const paths = {
  auth: "/auth/v1/health",
  storage: "/storage/v1/status",
  cursos: "/rest/v1/formations?select=id&is_published=eq.true&limit=0",
  categorías: "/rest/v1/categories?select=id,name&limit=0",
  catálogo: "/rest/v1/formations?select=id,modules(id,lesson_catalog(id))&is_published=eq.true&limit=0",
}
async function probe({ label, origin, apikey }, [route, path]) {
  const t = performance.now()
  const at = new Date().toISOString()
  const row = { at, label, route }
  try {
    const res = await fetch(origin + path, {
      headers: { apikey }, redirect: "error", signal: AbortSignal.timeout(10000),
    })
    row.status = res.status
    const id = res.headers.get("sb-request-id")
    if (id && /^[0-9a-f-]{36}$/i.test(id)) row.requestId = id
    if (!res.ok && path.startsWith("/rest/")) {
      const error = await res.json().catch(() => null)
      if (typeof error?.code === "string" && /^(?:[0-9A-Z]{5}|PGRST[0-9]{3})$/.test(error.code))
        row.code = error.code
      // Staging denies anonymous SELECT. This cannot verify the schema for members.
      if (route === "comunidad" && res.status === 401 && row.code === "42501") {
        row.access = "denegado a visitantes"
        row.ok = null
      } else {
        row.ok = false
      }
    } else if (res.ok && path.startsWith("/rest/")) {
      const body = await res.json()
      row.ok = Array.isArray(body) && body.length === 0
    } else {
      await res.body?.cancel()
      row.ok = res.ok
    }
  } catch (error) {
    row.ok = false
    row.error = error.name
  }
  row.ms = Math.round(performance.now() - t)
  if (row.ok === false) process.exitCode = 1
  console.log(JSON.stringify(row))
}

// Keep this schema check separate from the three availability rounds.
if (checkCommunity) {
  const check = ["comunidad", "/rest/v1/reflections?select=category&limit=0"]
  await Promise.all(targets.map(target => probe(target, check)))
}

for (let round = 0; round < 3; round++) {
  if (round) await sleep(10000)
  for (const path of Object.entries(paths)) {
    await Promise.all(targets.map(target => probe(target, path)))
  }
}
