import "server-only"
import { createClient } from "@/lib/supabase/server"
import { exercises } from "@/components/profile/map-content"
import { partitionWeeks, type Range, type Row } from "./weeks"

// Project structured choices in PostgREST so notes, phrases and diary answers stay out of this view.
const fields = [
  ...new Set([
    "section",
    "type",
    "review",
    "intention",
    "followup",
    "feedback",
    "timezone",
    "mood",
    "need",
    "zone",
    "context",
    "sensation",
    ...Object.values(exercises).flatMap((exercise) => exercise.fields.map((q) => q.id)),
  ]),
]
const columns = ["id", "kind", "created_at", ...fields.map((k) => k + ":payload->" + k)].join(",")
type Projection = Pick<Row, "kind" | "created_at"> & { id: string } & Record<string, unknown>
export async function readWeeks(owner: string, range: Range) {
  const db = await createClient()
  const records: Row[] = []
  const seen = new Set<string>()
  const pageSize = 500
  // There is no separate persisted summary. Fail visibly instead of comparing partial weeks.
  const maxRecords = 5000
  let expected: number | undefined
  while (records.length < maxRecords) {
    const { data, error, count } = await db
      .from("emotional_records")
      .select(columns, { count: "exact" })
      .eq("user_id", owner)
      .in("kind", ["map", "moment", "practice"])
      .gte("created_at", new Date(range.from).toISOString())
      .lt("created_at", new Date(range.until).toISOString())
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(records.length, records.length + pageSize - 1)
      .returns<Projection[]>()
    if (
      error ||
      !data ||
      count === null ||
      count > maxRecords ||
      (expected !== undefined && count !== expected)
    )
      return null
    expected = count
    for (const { id, created_at, kind, ...payload } of data) {
      if (seen.has(id)) return null
      seen.add(id)
      if (kind === "practice")
        payload.intention =
          typeof payload.intention === "string" && payload.intention.trim() ? "✓" : ""
      records.push({ created_at, kind, payload })
    }
    if (records.length === count) return partitionWeeks(records, range)
    if (!data.length) return null
  }
  return null
}
