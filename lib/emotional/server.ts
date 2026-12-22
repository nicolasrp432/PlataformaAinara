import "server-only"
import { getAuthUser } from "@/lib/data-access"
import { createClient } from "@/lib/supabase/server"
import type { EmotionalRecord, EmotionalKind } from "./records"

export async function readEmotionalRecords(
  kind: EmotionalKind,
  limit = 60
): Promise<EmotionalRecord[] | null> {
  const user = await getAuthUser()
  if (!user) return null
  const db = await createClient()
  const { data, error } = await db
    .from("emotional_records")
    .select("*")
    .eq("user_id", user.id)
    .eq("kind", kind)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit)
  return error ? null : (data as EmotionalRecord[])
}
