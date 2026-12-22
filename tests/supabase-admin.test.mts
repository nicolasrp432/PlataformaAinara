import test from "node:test"
import assert from "node:assert/strict"
import { readSupabaseAdmin } from "../lib/env/supabase-admin.ts"

const env = { NEXT_PUBLIC_SUPABASE_URL: "https://qa.supabase.co", NEXT_PUBLIC_SUPABASE_ANON_KEY: "public" }
const fake = (role: string, ref: string) =>
  "header." + Buffer.from(JSON.stringify({ role, ref })).toString("base64url") + ".test"
test("Admin rejects missing, public, malformed and cross-project credentials without logging them", () => {
  for (const key of [
    undefined,
    "public",
    "sb_publishable_123",
    "invalid",
    fake("anon", "qa"),
    fake("service_role", "other"),
  ]) {
    assert.throws(() => readSupabaseAdmin({ ...env, SUPABASE_SERVICE_ROLE_KEY: key }), {
      message: "Revisa la credencial de servidor de Supabase y su proyecto.",
    })
  }
})
test("Admin supports legacy service_role and prefers the configured server secret", () => {
  const legacy = { ...env, SUPABASE_SERVICE_ROLE_KEY: fake("service_role", "qa") }
  assert.equal(readSupabaseAdmin(legacy).key, legacy.SUPABASE_SERVICE_ROLE_KEY)
  assert.equal(readSupabaseAdmin({ ...legacy, SUPABASE_SECRET_KEY: " sb_secret_qa " }).key, "sb_secret_qa")
})
