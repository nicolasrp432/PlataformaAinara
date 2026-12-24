import "server-only"
import type { SupabaseClient } from "@supabase/supabase-js"

type Practice = "daily_reflection" | "life_wheel" | "community_reflection"
export interface XPAwardResult { newXP: number; newLevel: number; streakDays: number; leveledUp: boolean; xpEarned: number }

// Only submit the saved row. PostgreSQL verifies ownership and chooses the amount and deduplication key.
export async function awardXP(client: SupabaseClient, source: Practice, entry: string, day: string): Promise<XPAwardResult | null> {
  try {
    const claim = { p_source: source, p_entry: entry }
    const local = await client.rpc("claim_practice_xp", { ...claim, p_day: day })
    // PGRST202: la base aún no tiene la migración de días locales y sigue contando en UTC.
    const { data, error } = local.error?.code === "PGRST202" ? await client.rpc("claim_practice_xp", claim) : local
    if (!error && data) return data as XPAwardResult
    console.warn("No se pudo confirmar la recompensa", source, error?.code)
  } catch {
    console.warn("No se pudo conectar al servicio de recompensas", source)
  }
  return null
}
