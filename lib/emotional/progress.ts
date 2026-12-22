import "server-only"
import { cache } from "react"
import { getAuthUser } from "@/lib/data-access"
import { createClient } from "@/lib/supabase/server"
import { isSkill, type Skill } from "@/lib/practice"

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
  const { data, error } = await db.rpc("get_skill_progress")
  if (error || !Array.isArray(data)) return null
  return data.filter(
    (r) =>
      isSkill(r.skill) &&
      [r.attempts, r.reviewed, r.tried, r.practice_days].every(
        (n) => Number.isSafeInteger(n) && n >= 0
      )
  )
})
