import { dayStart, formatDay, localDay, shiftDay } from "../local-day.ts"

export const lastWeek = 7
export const weekPath = (index: number) =>
  index ? "/mi-mapa/evolucion?semana=" + index : "/mi-mapa/evolucion"
const short = (day: string) => formatDay(day, { day: "numeric", month: "short" })

/** Siete días del calendario de la persona. Los límites son instantes; los días, fechas. */
export function weekRange(input: unknown, now: number, zone: string) {
  const index = typeof input === "string" && /^[0-7]$/.test(input) ? Number(input) : 0
  const last = shiftDay(localDay(now, zone), -7 * index)
  const first = shiftDay(last, -6)
  const fromDay = shiftDay(first, -7)
  const stop = dayStart(shiftDay(last, 1), zone)
  const label = (day: string) => {
    const end = shiftDay(day, 6)
    return short(day) + " – " + short(end) + " " + end.slice(0, 4)
  }
  const days = Array.from({ length: 7 }, (_, i) => {
    const iso = shiftDay(first, i)
    return {
      iso,
      label: short(iso),
      weekday: formatDay(iso, { weekday: "short" }).replace(".", ""),
      number: Number(iso.slice(8)),
    }
  })
  return {
    index,
    zone,
    fromDay,
    from: dayStart(fromDay, zone),
    start: dayStart(first, zone),
    stop,
    until: Math.min(now + 1, stop),
    days,
    label: label(first),
    previousLabel: label(fromDay),
  }
}

export type Range = ReturnType<typeof weekRange>
export type Sample = { created_at: string; payload: Record<string, unknown> }
export type Row = Sample & { kind: "map" | "moment" | "practice" }
function empty() {
  return { map: [] as Sample[], moment: [] as Sample[], practice: [] as Sample[] }
}
export function partitionWeeks(rows: Row[], range: Range) {
  const current = empty(),
    previous = empty()
  for (const { kind, created_at, payload } of rows) {
    const instant = Date.parse(created_at)
    if (
      !Number.isFinite(instant) ||
      instant < range.from ||
      instant >= range.until ||
      !Object.hasOwn(current, kind)
    )
      continue
    const bucket = instant < range.start ? previous : current
    bucket[kind].push({ created_at: new Date(instant).toISOString(), payload })
  }
  return { current, previous }
}

export type Day = Range["days"][number] & {
  moments: string[]
  observations: string[]
  practices: string[]
}
export function activityDays(
  range: Range,
  current: ReturnType<typeof empty>,
  labels: {
    mood: string[]
    skills: Record<string, { theme: string }>
    sections: Record<string, string>
  }
) {
  const all: Day[] = range.days.map((d) => ({ ...d, moments: [], observations: [], practices: [] }))
  for (const [kind, rows] of Object.entries(current)) {
    for (const { created_at, payload } of rows) {
      const iso = localDay(created_at, range.zone)
      const target = all.find((d) => d.iso === iso)
      if (!target) continue
      const { mood, type, intention, section } = payload
      if (kind === "moment" && typeof mood === "string" && labels.mood.includes(mood))
        target.moments.push(mood)
      if (kind === "map" && typeof section === "string" && Object.hasOwn(labels.sections, section))
        target.observations.push(labels.sections[section])
      if (
        kind === "practice" &&
        typeof type === "string" &&
        Object.hasOwn(labels.skills, type) &&
        typeof intention === "string" &&
        intention.trim()
      )
        target.practices.push(labels.skills[type].theme)
    }
  }
  return all
}
