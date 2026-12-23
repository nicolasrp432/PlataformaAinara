/**
 * Días de práctica: cuentan los días distintos en que se hizo algo, sin exigir
 * que sean seguidos. Saltarse uno no resta nada. Los días van en UTC, como el
 * resto de la plataforma.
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

const monthName = (date: Date) => date.toLocaleDateString("es-ES", { month: "long", timeZone: "UTC" })

/** Primer día del mes anterior: basta para el mes en curso y su referencia. */
export function practiceWindowStart(now: Date) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1))
}

/** Acepta fechas (`2026-12-23`) o marcas de tiempo ISO en UTC, con repetidos. */
export function uniqueDays(dates: Iterable<string>) {
  return new Set(Array.from(dates, (date) => (date.length === 10 ? date : new Date(date).toISOString().slice(0, 10))))
}

export function practiceMonth(dates: Iterable<string>, now: Date): PracticeMonth {
  const days = uniqueDays(dates)
  const today = now.toISOString().slice(0, 10)
  const current = today.slice(0, 7)
  const before = practiceWindowStart(now)
  const previous = before.toISOString().slice(0, 7)
  const length = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate()
  const marks = Array.from({ length }, (_, index) => {
    const day = `${current}-${String(index + 1).padStart(2, "0")}`
    if (day > today) return "future"
    if (days.has(day)) return "done"
    return day === today ? "today" : "open"
  })
  return {
    days: marks.filter((mark) => mark === "done").length,
    doneToday: days.has(today),
    month: monthName(now),
    marks,
    previous: { month: monthName(before), days: [...days].filter((day) => day.startsWith(previous)).length },
  }
}

export const practiceDaysLabel = (days: number) => `${days} ${days === 1 ? "día" : "días"} de práctica`
