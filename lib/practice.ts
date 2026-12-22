export const skills = {
  tiempo: { title: "Pedir tiempo", theme: "Poner límites", minutes: 3, art: 9 },
  pausa: { title: "Volver al presente", theme: "Hacer una pausa", minutes: 1, art: 0 },
  celebrar: { title: "Saborear un buen momento", theme: "Reconocer la alegría", minutes: 2, art: 1 },
  apoyo: { title: "Pedir que me escuchen", theme: "Buscar compañía", minutes: 2, art: 10 },
} as const

export type Skill = keyof typeof skills
export const skillKeys = Object.keys(skills) as Skill[]
export type PracticeView = Skill | "jardin" | "seguimiento"

export const isSkill = (value: unknown): value is Skill =>
  typeof value === "string" && Object.hasOwn(skills, value)

export const practiceView = (value: unknown): PracticeView =>
  isSkill(value) || value === "seguimiento" ? value : "jardin"

export const practiceURL = (view: PracticeView) => `/practicar?tipo=${view}`

type Attempt = { created_at: string; payload: Record<string, unknown> }
export const reviewChoices = ["Pude probarlo", "Me costó", "No se dio la ocasión", "Prefiero pasar"] as const
export const feedbackChoices = ["Me ayudó", "En parte", "No me sirvió"] as const

// The day belongs to the practice location, even when the person later travels.
// A missing/invalid time zone uses UTC rather than the browser or server locale.
export function practiceCalendar(zone: unknown, style: "short" | "medium" = "short") {
  const format = (timeZone: string) => new Intl.DateTimeFormat("es-ES", { timeZone, dateStyle: style })
  try {
    return format(typeof zone === "string" && zone.length <= 80 ? zone : "UTC")
  } catch {
    return format("UTC")
  }
}

export function isPracticeDue(record: Attempt, now = new Date()): boolean {
  const { type, review, timezone, followup, intention } = record.payload
  if (!isSkill(type) || typeof intention !== "string" || review || followup === false) return false
  const created = new Date(record.created_at)
  if (!(created < now)) return false
  const date = practiceCalendar(timezone)
  return date.format(created) !== date.format(now)
}

export function practiceProgress(records: Attempt[], type: Skill) {
  const own = records.filter(record => record.payload.type === type)
  const tried = own.filter(({ payload }) =>
    payload.review === reviewChoices[0] || payload.review === reviewChoices[1]
  ).length
  return { attempts: own.length, tried }
}
