import type { Skill, reviewChoices } from "../practice"
import type { Sample } from "./weeks"

const counts = () => ({ attempts: 0, tried: 0, noOccasion: 0, pending: 0 })

// Each sample belongs to the week of the rehearsal, even if its follow-up came later.
// The caller passes only the selected account's practice rows, grouped by UTC week.
export function weeklyPractice(
  records: readonly Sample[],
  keys: readonly Skill[],
  [tried, difficult, noOccasion]: typeof reviewChoices
) {
  const days = new Set<string>()
  const bySkill = keys.map((skill) => ({ skill, ...counts() }))
  const totals = counts()

  for (const { created_at, payload } of records) {
    const { type, review, intention, followup } = payload
    const row = bySkill.find((item) => item.skill === type)
    if (!row || typeof intention !== "string" || !intention.trim()) continue
    const timestamp = Date.parse(created_at)
    if (!Number.isFinite(timestamp)) continue
    days.add(new Date(timestamp).toISOString().slice(0, 10))
    for (const bucket of [totals, row]) {
      bucket.attempts++
      if (review === tried || review === difficult) bucket.tried++
      else if (review === noOccasion) bucket.noOccasion++
      else if (!review && followup !== false) bucket.pending++
    }
  }
  return { ...totals, days: days.size, bySkill }
}
