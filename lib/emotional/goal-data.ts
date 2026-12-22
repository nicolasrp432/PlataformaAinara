import "server-only"
import { createClient } from "@/lib/supabase/server"
import type { WeeklyGoal } from "./goals"
import type { LifeWheelEntry } from "@/lib/life-wheel"
import type { Range } from "./weeks"

const fields = "id,area,skill,step,target,started_at,updated_at,status"
export async function activeGoal(owner: string) {
  const db = await createClient()
  const { data, error } = await db
    .from("weekly_goals")
    .select(fields)
    .eq("user_id", owner)
    .eq("status", "active")
    .maybeSingle()
  if (error) return undefined
  return data as WeeklyGoal | null
}
export async function closedGoals(owner: string) {
  const db = await createClient()
  const { data, error } = await db
    .from("weekly_goals")
    .select(fields)
    .eq("user_id", owner)
    .neq("status", "active")
    .order("updated_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(12)
  return error ? null : (data as WeeklyGoal[])
}
export async function latestWheel(owner: string) {
  const db = await createClient()
  const { data, error } = await db
    .from("life_wheel_entries")
    .select("focus,scores,created_at,intention")
    .eq("user_id", owner)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) return undefined
  return data as Omit<LifeWheelEntry, "id"> | null
}
export async function weekWheels(owner: string, range: Range) {
  const db = await createClient()
  const lookup = async (start: number, stop: number) => {
    const { data, error } = await db
      .from("life_wheel_entries")
      .select("focus,scores,created_at")
      .eq("user_id", owner)
      .gte("created_at", new Date(start).toISOString())
      .lt("created_at", new Date(stop).toISOString())
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle()
    return error
      ? undefined
      : (data as Pick<LifeWheelEntry, "focus" | "scores" | "created_at"> | null)
  }
  return Promise.all([lookup(range.start, range.until), lookup(range.from, range.start)])
}
export async function observations(owner: string) {
  const db = await createClient()
  // One per section, across the full history. No notes or raw answers leave the database.
  const done = await Promise.all(
    (["personalidad", "temperamento", "cuerpo"] as const).map(async (section) => {
      const { data, error } = await db
        .from("emotional_records")
        .select("created_at")
        .eq("user_id", owner)
        .eq("kind", "map")
        .eq("payload->>section", section)
        .order("created_at", { ascending: false })
        .limit(1)
      return error ? undefined : ((data?.[0]?.created_at as string | undefined) ?? null)
    })
  )
  return { personalidad: done[0], temperamento: done[1], cuerpo: done[2] }
}
