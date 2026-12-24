import { formatDay, localDay } from "./local-day.ts"

/**
 * Días de práctica: cuentan los días distintos en que se hizo algo, sin exigir
 * que sean seguidos. Saltarse uno no resta nada. Los días son los del
 * calendario de cada persona.
 */
export interface PracticeMonth {
  /** Días con práctica en lo que va de mes. */
  days: number
  doneToday: boolean
  /** Nombre del mes en curso, en minúscula. */
  month: string
  /** Un valor por día del mes; `future` marca los que aún no han llegado. */
  marks: ("done" | "open" | "today" | "future")[]
  previous: { month: string; days: number }
}

const monthName = (day: string) => formatDay(day, { month: "long" })
const iso = (year: number, month: number, day: number) => new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10)

/** Primer día del mes anterior: basta para el mes en curso y su referencia. */
export function practiceWindowStart(today: string) {
  const [year, month] = today.split("-").map(Number)
  return iso(year, month - 2, 1)
}

/** Acepta fechas (`2026-12-23`) o marcas de tiempo ISO, con repetidos. */
export function uniqueDays(dates: Iterable<string>, zone: string) {
  return new Set(Array.from(dates, (date) => (date.length === 10 ? date : localDay(date, zone))))
}

export function practiceMonth(dates: Iterable<string>, today: string, zone: string): PracticeMonth {
  const days = uniqueDays(dates, zone)
  const [year, month] = today.split("-").map(Number)
  const before = practiceWindowStart(today)
  const length = Number(iso(year, month, 0).slice(8))
  const marks = Array.from({ length }, (_, index) => {
    const day = iso(year, month - 1, index + 1)
    if (day > today) return "future"
    if (days.has(day)) return "done"
    return day === today ? "today" : "open"
  })
  return {
    days: marks.filter((mark) => mark === "done").length,
    doneToday: days.has(today),
    month: monthName(today),
    marks,
    previous: { month: monthName(before), days: [...days].filter((day) => day.startsWith(before.slice(0, 7))).length },
  }
}

export const practiceDaysLabel = (days: number) => `${days} ${days === 1 ? "día" : "días"} de práctica`
