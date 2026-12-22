import type { Skill } from "../practice"
import type { Sample } from "./patterns"

const day = 86400000
const label = new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric", timeZone: "UTC" })
const month = new Intl.DateTimeFormat("es-ES", { month: "long", timeZone: "UTC" })
export const monthPath = (index: number) =>
  index ? "/entrenador/mes?mes=" + index : "/entrenador/mes"

// UTC month-to-date, plus only the overlapping calendar days of the preceding month.
// The current month always retains its full totals, even on 29–31 March.
export function monthRange(value: unknown, now: number) {
  const index = typeof value === "string" && /^(?:[0-9]|1[01])$/.test(value) ? Number(value) : 0
  const date = new Date(now)
  const offset = (n: number) => Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - index + n, 1)
  const start = offset(0)
  const from = offset(-1)
  const until = Math.min(now + 1, offset(1))
  const days = Math.ceil((until - start) / day)
  const shared = Math.min(days, (start - from) / day)
  return {
    index,
    start,
    from,
    until,
    days,
    shared,
    pairedUntil: Math.min(start + shared * day, until),
    previousUntil: from + shared * day,
    period: label.format(start),
    current: month.format(start),
    previous: month.format(from),
  }
}
export type MonthRange = ReturnType<typeof monthRange>
export type MonthlyRecord = Sample & { kind: "practice" | "moment" }
export type DailyChallenge = {
  day: string
  skill: Skill
  status: "planned" | "tried" | "difficult" | "skipped"
}

export function monthSummary(
  records: MonthlyRecord[],
  challenges: DailyChallenge[],
  start: number,
  stop: number,
  options: { moods: string[]; keys: readonly Skill[] }
) {
  const dates = new Set<number>()
  const moments: Sample[] = []
  const practice = new Set<number>()
  const skills = options.keys.map((skill) => ({ skill, count: 0 }))
  for (const row of records) {
    const time = Date.parse(row.created_at)
    if (!(time >= start && time < stop)) continue
    const stamp = Math.floor(time / day)
    if (
      row.kind === "moment" &&
      typeof row.payload.mood === "string" &&
      options.moods.includes(row.payload.mood)
    ) {
      moments.push(row)
      dates.add(stamp)
    }
    if (row.kind === "practice") {
      const target = skills.find((s) => s.skill === row.payload.type)
      if (!target) continue
      target.count++
      practice.add(stamp)
    }
  }
  const status = { planned: 0, tried: 0, difficult: 0, skipped: 0 }
  const timeline: DailyChallenge[] = []
  for (const challenge of challenges) {
    const time = Date.parse(challenge.day)
    if (
      time >= start &&
      time < stop &&
      options.keys.includes(challenge.skill) &&
      Object.hasOwn(status, challenge.status)
    ) {
      status[challenge.status]++
      timeline.push(challenge)
    }
  }
  return {
    timeline: timeline.sort((a, b) => b.day.localeCompare(a.day)),
    moments,
    moodDays: dates.size,
    skills,
    practiceDays: practice.size,
    status,
    attempts: status.tried + status.difficult,
  }
}
