/**
 * Días según la hora de cada persona. Un día es una fecha `AAAA-MM-DD` y un
 * instante, milisegundos: así los cambios de hora no descuadran ninguna cuenta.
 */
export const DEFAULT_ZONE = "Europe/Madrid"
export const ZONE_COOKIE = "mitra-zone"
/** Quien empieza a escribir antes de medianoche puede guardar un poco después. */
const LATE_SAVE = 3 * 3_600_000

type Instant = number | string | Date

const formats = new Map<string, Intl.DateTimeFormat>()
function dayFormat(zone: string) {
  let format = formats.get(zone)
  if (!format) {
    format = new Intl.DateTimeFormat("en-US", {
      timeZone: zone, calendar: "gregory", numberingSystem: "latn",
      year: "numeric", month: "2-digit", day: "2-digit",
    })
    formats.set(zone, format)
  }
  return format
}

export function isZone(value: unknown): value is string {
  if (typeof value !== "string" || !value || value.length > 80) return false
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value })
    return true
  } catch {
    return false
  }
}

/** Fecha del calendario en la que cae un instante. */
export function localDay(instant: Instant, zone: string) {
  const parts: Record<string, string> = {}
  for (const { type, value } of dayFormat(zone).formatToParts(new Date(instant))) parts[type] = value
  return `${parts.year.padStart(4, "0")}-${parts.month}-${parts.day}`
}

export function shiftDay(day: string, amount: number) {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + amount)
  return date.toISOString().slice(0, 10)
}

export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)

/** Lunes = 0. */
export const weekdayOf = (day: string) => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7

const clocks = new Map<string, Intl.DateTimeFormat>()
function offsetAt(instant: number, zone: string) {
  const parts: Record<string, number> = {}
  let format = clocks.get(zone)
  if (!format) {
    format = new Intl.DateTimeFormat("en-US", {
      timeZone: zone, calendar: "gregory", numberingSystem: "latn", hourCycle: "h23",
      year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",
    })
    clocks.set(zone, format)
  }
  for (const { type, value } of format.formatToParts(instant)) parts[type] = Number(value)
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) - instant
}

/** Primer instante del día. Hay países que cambian la hora justo a medianoche. */
export function dayStart(day: string, zone: string) {
  const midnight = Date.parse(`${day}T00:00:00Z`)
  const candidates = [midnight - 86_400_000, midnight + 86_400_000]
    .map((near) => midnight - offsetAt(near, zone))
    .sort((a, b) => a - b)
  return candidates.find((instant) => localDay(instant, zone) === day) ?? candidates[1]
}

/** Días en los que aún se puede crear una entrada: hoy y, de madrugada, ayer. */
export function canWriteDay(day: string, now: number, zone: string) {
  return day === localDay(now, zone) || day === localDay(now - LATE_SAVE, zone)
}

/** Formatea una fecha del calendario sin que ninguna zona la mueva. */
export const formatDay = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("es-ES", { ...options, timeZone: "UTC" })
