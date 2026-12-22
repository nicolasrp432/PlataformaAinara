import test from "node:test"
import assert from "node:assert/strict"
import { checkDeployment } from "../lib/env/preview.ts"

const preview = {
  VERCEL_ENV: "preview",
  NEXT_PUBLIC_SUPABASE_URL: "https://ofrhvanbsefnshxbjesb.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "sb_publishable_test",
}

test("Preview solo compila con el proyecto de ensayo y sin secretos heredados", () => {
  checkDeployment(preview)
  checkDeployment({ ...preview, SUPABASE_SECRET_KEY: "sb_secret_test" })
  for (const change of [
    { NEXT_PUBLIC_SUPABASE_URL: "https://other.supabase.co" },
    { NEXT_PUBLIC_SUPABASE_ANON_KEY: "sb_secret_test" },
    { SUPABASE_SERVICE_ROLE_KEY: "legacy" },
    { STRIPE_SECRET_KEY: "sk_live_test" },
  ]) assert.throws(() => checkDeployment({ ...preview, ...change }))
})

test("Producción rechaza el destino de ensayo y desarrollo admite una base local", () => {
  assert.throws(() => checkDeployment({ ...preview, VERCEL_ENV: "production" }))
  checkDeployment({ VERCEL_ENV: "development", NEXT_PUBLIC_SUPABASE_URL: "http://localhost:54321" })
})
