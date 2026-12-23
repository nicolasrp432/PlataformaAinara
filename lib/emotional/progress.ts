import "server-only"
import { cache } from "react"
import { getAuthUser } from "@/lib/data-access"
import { createClient } from "@/lib/supabase/server"
import { isSkill, type Skill } from "@/lib/practice"
import { getZone } from "@/lib/zone"

export type SkillProgress = {
  skill: Skill
  attempts: number
  reviewed: number
  tried: number
  practice_days: number
  last_attempt: string | null
}
export const readSkillProgress = cache(async (): Promise<SkillProgress[] | null> => {
  if (!(await getAuthUser())) return null
  const db = await createClient()
  const local = await db.rpc("get_skill_progress", { p_zone: await getZone() })
  // Sin la migración de días locales, o con una zona que la base no conoce, el recuento va en UTC.
  const { data, error } = local.error ? await db.rpc("get_skill_progress") : local
  if (error || !Array.isArray(data)) return null
  return data.filter(
    (r) =>
      isSkill(r.skill) &&
      [r.attempts, r.reviewed, r.tried, r.practice_days].every(
        (n) => Number.isSafeInteger(n) && n >= 0
      )
  )
})
