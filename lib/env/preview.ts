const stagingUrl = "https://ofrhvanbsefnshxbjesb.supabase.co"

// Run during Next configuration, before any static page can query a database.
export function checkDeployment(env: Record<string, string | undefined>) {
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/, "")
  if (env.VERCEL_ENV === "production" && url === stagingUrl) {
    throw new Error("Producción no puede utilizar mitra-staging.")
  }
  if (env.VERCEL_ENV !== "preview") return
  if (url !== stagingUrl || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.startsWith("sb_publishable_")) {
    throw new Error("Preview requiere la URL y la clave pública de mitra-staging.")
  }
  if (env.SUPABASE_SERVICE_ROLE_KEY || env.STRIPE_SECRET_KEY?.startsWith("sk_live_")) {
    throw new Error("Revisa los secretos de Preview antes de compilar.")
  }
}
