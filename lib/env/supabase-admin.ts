import { decodeJwt } from "jose"

// This catches configuration mistakes only. Supabase verifies the credential.
export function readSupabaseAdmin(env: Record<string, string | undefined>) {
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = env.SUPABASE_SECRET_KEY?.trim() || env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  const invalid = () => new Error("Revisa la credencial de servidor de Supabase y su proyecto.")
  if (!url || !key || key === env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || key.startsWith("sb_publishable_"))
    throw invalid()
  if (!key.startsWith("sb_secret_")) {
    try {
      const host = new URL(url).hostname
      const claims = decodeJwt(key)
      if (
        claims.role !== "service_role" ||
        (host.endsWith(".supabase.co") && host !== claims.ref + ".supabase.co")
      )
        throw invalid()
    } catch {
      throw invalid()
    }
  }
  return { url, key }
}
