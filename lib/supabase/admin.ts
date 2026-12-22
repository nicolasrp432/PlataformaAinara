import "server-only"
import { createClient } from "@supabase/supabase-js"
import { readSupabaseAdmin } from "@/lib/env/supabase-admin"

export function supabaseAdmin() {
  const { url, key } = readSupabaseAdmin(process.env)
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}
