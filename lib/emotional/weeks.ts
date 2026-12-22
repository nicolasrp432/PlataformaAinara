const day = 86_400_000
export const lastWeek = 7
export const weekPath = (index: number) =>
  index ? "/mi-mapa/evolucion?semana=" + index : "/mi-mapa/evolucion"
const short = new Intl.DateTimeFormat("es-ES", { timeZone: "UTC", day: "numeric", month: "short" })
const weekday = new Intl.DateTimeFormat("es-ES", { timeZone: "UTC", weekday: "short" })

export function weekRange(input: unknown, now: number) {
  const index = typeof input === "string" && /^[0-7]$/.test(input) ? Number(input) : 0
  const stop = (Math.floor(now / day) + 1 - 7 * index) * day
  const start = stop - 7 * day
  const from = start - 7 * day
  function range(t: number) {
    return (
      short.format(t) +
      " – " +
      short.format(t + 6 * day) +
      " " +
      new Date(t + 6 * day).getUTCFullYear()
    )
  }
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(start + i * day)
    return {
      iso: date.toISOString().slice(0, 10),
      label: short.format(date),
      weekday: weekday.format(date).replace(".", ""),
      number: date.getUTCDate(),
    }
  })
  return {
    index,
    from,
    start,
    stop,
    until: Math.min(now + 1, stop),
    days,
    label: range(start),
    previousLabel: range(from),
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
      const target = all.find((d) => created_at.startsWith(d.iso))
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
