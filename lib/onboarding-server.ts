import "server-only"
import { unstable_cache } from "next/cache"
import { cacheServiceClient, CACHE_TAGS } from "@/lib/cache"
import { DEFAULT_WELCOME_MESSAGE } from "@/lib/onboarding"

const readCachedWelcomeMessage = unstable_cache(
  async (): Promise<string> => {
    try {
      const supabase = cacheServiceClient()
      const { data, error } = await supabase
        .from("platform_settings")
        .select("value")
        .eq("key", "welcome_message")
        .maybeSingle()

      if (error || !data?.value || typeof data.value !== "string") {
        return DEFAULT_WELCOME_MESSAGE
      }

      const trimmed = data.value.trim()
      return trimmed.length > 0 ? trimmed : DEFAULT_WELCOME_MESSAGE
    } catch {
      return DEFAULT_WELCOME_MESSAGE
    }
  },
  ["platform-welcome-message"],
  { tags: [CACHE_TAGS.settings], revalidate: 3600 }
)

/**
 * Obtiene el mensaje de bienvenida configurado en `platform_settings`, con
 * respaldo seguro si la tabla aún no existe o está vacía.
 */
export async function getPlatformWelcomeMessage(): Promise<string> {
  return readCachedWelcomeMessage()
}
