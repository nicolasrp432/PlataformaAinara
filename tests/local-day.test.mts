import assert from "node:assert/strict"
import { test } from "node:test"
import { canWriteDay, dayStart, daysBetween, isZone, localDay, shiftDay, weekdayOf } from "../lib/local-day.ts"

const at = (value: string) => Date.parse(value)

test("el día cambia a medianoche de cada lugar, en invierno y en verano", () => {
  assert.equal(localDay("2026-12-23T22:59:59Z", "Europe/Madrid"), "2026-12-23")
  assert.equal(localDay("2026-12-23T23:00:00Z", "Europe/Madrid"), "2026-12-24")
  assert.equal(localDay("2026-07-10T21:59:59Z", "Europe/Madrid"), "2026-07-10")
  assert.equal(localDay("2026-07-10T22:00:00Z", "Europe/Madrid"), "2026-07-11")
  assert.equal(localDay("2026-12-24T04:59:00Z", "America/Bogota"), "2026-12-23")
  assert.equal(localDay("2026-12-24T10:00:00Z", "Pacific/Kiritimati"), "2026-12-25")
})

test("el inicio del día es exacto en todo el año, también si cambia la hora", () => {
  // Santiago, Asunción y La Habana cambian la hora a medianoche o muy cerca.
  const zones = ["Europe/Madrid", "America/Mexico_City", "America/New_York", "America/Santiago", "America/Asuncion",
    "America/Havana", "Atlantic/Canary", "Asia/Kolkata", "Pacific/Kiritimati", "Pacific/Pago_Pago", "UTC"]
  for (const zone of zones) {
    for (let day = "2026-01-01"; day < "2027-01-01"; day = shiftDay(day, 1)) {
      const start = dayStart(day, zone)
      assert.equal(localDay(start, zone), day, `${zone} ${day}`)
      assert.equal(localDay(start - 1, zone), shiftDay(day, -1), `${zone} ${day}`)
    }
  }
  assert.equal(dayStart("2026-03-30", "Europe/Madrid") - dayStart("2026-03-29", "Europe/Madrid"), 23 * 3_600_000)
  assert.equal(dayStart("2026-10-26", "Europe/Madrid") - dayStart("2026-10-25", "Europe/Madrid"), 25 * 3_600_000)
})

test("lo empezado antes de medianoche se guarda en su día durante tres horas, nunca en el futuro", () => {
  const zone = "Europe/Madrid"
  const night = at("2026-12-23T23:20:00Z")
  assert.equal(canWriteDay("2026-12-24", night, zone), true)
  assert.equal(canWriteDay("2026-12-23", night, zone), true)
  assert.equal(canWriteDay("2026-12-22", night, zone), false)
  assert.equal(canWriteDay("2026-12-25", night, zone), false)
  assert.equal(canWriteDay("2026-12-23", at("2026-12-24T02:01:00Z"), zone), false)
})

test("solo se aceptan zonas reales", () => {
  for (const zone of ["Europe/Madrid", "America/Argentina/Buenos_Aires", "UTC"]) assert.equal(isZone(zone), true)
  for (const zone of ["", "Marte/Olympus", "x".repeat(200), undefined, null, 3, "Europe/Madrid; path=/"]) assert.equal(isZone(zone), false)
})

test("aritmética de fechas", () => {
  assert.equal(shiftDay("2026-12-31", 1), "2027-01-01")
  assert.equal(shiftDay("2024-03-01", -1), "2024-02-29")
  assert.equal(daysBetween("2026-03-28", "2026-03-31"), 3)
  assert.equal(weekdayOf("2026-12-21"), 0)
  assert.equal(weekdayOf("2026-12-27"), 6)
})
