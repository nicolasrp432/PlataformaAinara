import "server-only"
import type { SupabaseClient } from "@supabase/supabase-js"

type Practice = "daily_reflection" | "life_wheel" | "community_reflection"
export interface XPAwardResult { newXP: number; newLevel: number; streakDays: number; leveledUp: boolean; xpEarned: number }

// Only submit the saved row. PostgreSQL verifies ownership and chooses the amount and deduplication key.
export async function awardXP(client: SupabaseClient, source: Practice, entry: string): Promise<XPAwardResult | null> {
  try {
    const { data, error } = await client.rpc("claim_practice_xp", { p_source: source, p_entry: entry })
    if (!error && data) return data as XPAwardResult
    console.warn("No se pudo confirmar la recompensa", source, error?.code)
  } catch {
    console.warn("No se pudo conectar al servicio de recompensas", source)
  }
  return null
}
