import type { Skill } from "../practice"
import type { Sample } from "./patterns"
import { dayStart, daysBetween, formatDay, localDay, shiftDay } from "../local-day.ts"

export const monthPath = (index: number) =>
  index ? "/entrenador/mes?mes=" + index : "/entrenador/mes"

// Month-to-date in the person's own calendar, plus only the overlapping days of the preceding month.
// The current month always retains its full totals, even on 29–31 March.
export function monthRange(value: unknown, now: number, zone: string) {
  const index = typeof value === "string" && /^(?:[0-9]|1[01])$/.test(value) ? Number(value) : 0
  const today = localDay(now, zone)
  const [year, month] = today.split("-").map(Number)
  const first = (n: number) => new Date(Date.UTC(year, month - 1 - index + n, 1)).toISOString().slice(0, 10)
  const startDay = first(0)
  const fromDay = first(-1)
  const lastDay = index ? shiftDay(first(1), -1) : today
  const start = dayStart(startDay, zone)
  const until = Math.min(now + 1, dayStart(first(1), zone))
  const days = daysBetween(startDay, lastDay) + 1
  const shared = Math.min(days, daysBetween(fromDay, startDay))
  return {
    index,
    zone,
    fromDay,
    lastDay,
    start,
    from: dayStart(fromDay, zone),
    until,
    days,
    shared,
    pairedUntil: Math.min(dayStart(shiftDay(startDay, shared), zone), until),
    previousUntil: dayStart(shiftDay(fromDay, shared), zone),
    period: formatDay(startDay, { month: "long", year: "numeric" }),
    current: formatDay(startDay, { month: "long" }),
    previous: formatDay(fromDay, { month: "long" }),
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
  options: { moods: string[]; keys: readonly Skill[]; zone: string }
) {
  const dates = new Set<string>()
  const moments: Sample[] = []
  const practice = new Set<string>()
  const skills = options.keys.map((skill) => ({ skill, count: 0 }))
  for (const row of records) {
    const time = Date.parse(row.created_at)
    if (!(time >= start && time < stop)) continue
    const stamp = localDay(time, options.zone)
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
    const time = dayStart(challenge.day, options.zone)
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
