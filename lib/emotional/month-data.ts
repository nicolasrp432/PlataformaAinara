import "server-only"
import { createClient } from "@/lib/supabase/server"
import type { LifeWheelEntry } from "@/lib/life-wheel"
import type { MonthRange, MonthlyRecord, DailyChallenge } from "./month"

type Wheel = Pick<LifeWheelEntry, "scores" | "focus" | "created_at">
type Projection = Pick<MonthlyRecord, "kind" | "created_at"> & { id: string } & Record<
    string,
    unknown
  >
const iso = (time: number) => new Date(time).toISOString()
const columns =
  "id,created_at,kind,mood:payload->mood,need:payload->need,context:payload->context,zone:payload->zone,sensation:payload->sensation,type:payload->type"

export async function readMonth(owner: string, range: MonthRange) {
  const db = await createClient()
  const records = async () => {
    const seen = new Set<string>()
    const rows: MonthlyRecord[] = []
    let total: number | undefined
    while (rows.length < 10000) {
      const { data, count, error } = await db
        .from("emotional_records")
        .select(columns, { count: "exact" })
        .eq("user_id", owner)
        .in("kind", ["moment", "practice"])
        .gte("created_at", iso(range.from))
        .lt("created_at", iso(range.until))
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(rows.length, rows.length + 499)
        .returns<Projection[]>()
      if (
        error ||
        !data ||
        count === null ||
        count > 10000 ||
        (total !== undefined && count !== total)
      )
        return null
      total = count
      for (const { id, created_at, kind, ...payload } of data) {
        if (seen.has(id)) return null
        seen.add(id)
        rows.push({ created_at, kind, payload })
      }
      if (rows.length === count) return rows
      if (!data.length) return null
    }
    return null
  }
  const wheel = async (start: number, stop: number) => {
    const { error, data } = await db
      .from("life_wheel_entries")
      .select("scores,focus,created_at")
      .eq("user_id", owner)
      .gte("created_at", iso(start))
      .lt("created_at", iso(stop))
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle()
    return error ? undefined : (data as Wheel | null)
  }
  const [rows, challenges, latest, before] = await Promise.all([
    records(),
    db
      .from("daily_challenges")
      .select("day,skill,status")
      .eq("user_id", owner)
      .gte("day", iso(range.from).slice(0, 10))
      .lte("day", iso(range.until - 1).slice(0, 10))
      .returns<DailyChallenge[]>(),
    wheel(range.start, range.until),
    wheel(range.from, range.previousUntil),
  ])
  if (!rows || challenges.error || !challenges.data) return null
  return { rows, challenges: challenges.data, latest, before }
}
