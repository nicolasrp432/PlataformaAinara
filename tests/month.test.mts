import test from "node:test"
import assert from "node:assert/strict"
import {
  monthPath,
  monthRange,
  monthSummary,
  type MonthlyRecord,
  type DailyChallenge,
} from "../lib/emotional/month.ts"
import { moods } from "../lib/emotional/moments.ts"
import { skillKeys as keys } from "../lib/practice.ts"

test("Enero compara solo los mismos días de diciembre y excluye horas futuras", () => {
  const now = Date.parse("2027-01-03T11:10:30Z")
  const r = monthRange(undefined, now, "UTC")
  assert.equal(r.from, Date.UTC(2026, 11, 1))
  assert.equal(r.start, Date.UTC(2027, 0, 1))
  assert.equal(r.days, 3)
  assert.equal(r.previousUntil, Date.UTC(2026, 11, 4))
  assert.equal(r.until, now + 1)
  assert.equal(r.pairedUntil, r.until)
})
test("Los días que no existen en febrero se conservan en el total de marzo y se omiten de la comparación", () => {
  for (const year of [2024, 2026]) {
    const r = monthRange("1", Date.UTC(year, 3, 7), "UTC")
    const days = year === 2024 ? 29 : 28
    assert.equal(r.days, 31)
    assert.equal(r.shared, days)
    assert.equal(r.pairedUntil, Date.UTC(year, 2, days + 1))
    assert.equal(r.until, Date.UTC(year, 3, 1))
    assert.equal(r.previousUntil, r.start)
    assert.equal(r.start, Date.UTC(year, 2, 1))
  }
})
test("Navegación acotada al año móvil, sin fechas futuras", () => {
  const now = Date.UTC(2026, 11, 1)
  assert.equal(monthRange("11", now, "UTC").start, Date.UTC(2026, 0, 1))
  assert.equal(monthPath(0), "/entrenador/mes")
  assert.equal(monthPath(1), "/entrenador/mes?mes=1")
  for (const input of ["12", "-1", false, ["1"], "02", "x", null, undefined])
    assert.equal(monthRange(input, now, "UTC").index, 0)
})
test("Distingue ensayos, días de práctica y retos cotidianos sin contabilizar el diario privado", () => {
  const r = monthRange("1", Date.UTC(2026, 11, 10), "UTC")
  const records: MonthlyRecord[] = [
    { kind: "moment", created_at: "2026-10-31T23:59:59Z", payload: { mood: "Calma" } },
    { kind: "moment", created_at: "2026-11-01T00:00:00Z", payload: { mood: "Calma" } },
    { kind: "moment", created_at: "2026-11-01T12:15:00Z", payload: { mood: "Alegría" } },
    {
      kind: "moment",
      created_at: "2026-11-02T00:00:00Z",
      payload: { context: "Diario", note: "PRIVADO" },
    },
    { kind: "moment", created_at: "2026-11-03T00:00:00Z", payload: { mood: "PRIVADO" } },
    { kind: "practice", created_at: "2026-11-05T00:00:00Z", payload: { type: "tiempo" } },
    { kind: "practice", created_at: "2026-11-05T00:15:00Z", payload: { type: "tiempo" } },
    { kind: "practice", created_at: "2026-11-06T00:15:00Z", payload: { type: "constructor" } },
    { kind: "practice", created_at: "2026-12-01T00:00:00Z", payload: { type: "tiempo" } },
  ]
  const challenges: DailyChallenge[] = [
    { day: "2026-10-31", skill: "tiempo", status: "tried" },
    { day: "2026-11-01", skill: "apoyo", status: "planned" },
    { day: "2026-11-02", skill: "pausa", status: "difficult" },
    { day: "2026-11-03", skill: "celebrar", status: "skipped" },
    { day: "2026-11-30", skill: "tiempo", status: "tried" },
    { day: "2026-12-01", skill: "tiempo", status: "tried" },
  ]
  const result = monthSummary(records, challenges, r.start, r.until, { moods, keys, zone: r.zone })
  assert.equal(result.moodDays, 1)
  assert.equal(result.moments.length, 2)
  assert.equal(result.practiceDays, 1)
  assert.equal(result.skills.find((s) => s.skill === "tiempo")?.count, 2)
  assert.equal(result.attempts, 2)
  assert.deepEqual(
    result.timeline.map((c) => c.day),
    ["2026-11-30", "2026-11-03", "2026-11-02", "2026-11-01"]
  )
  assert.deepEqual(result.status, { planned: 1, tried: 1, difficult: 1, skipped: 1 })
  assert.ok(!JSON.stringify(result).includes("PRIVADO"))
})
test("El mes cambia a medianoche de cada persona", () => {
  const now = Date.parse("2026-12-31T23:30:00Z")
  const madrid = monthRange(undefined, now, "Europe/Madrid")
  assert.deepEqual([madrid.current, madrid.days, madrid.lastDay], ["enero", 1, "2027-01-01"])
  assert.equal(new Date(madrid.start).toISOString(), "2026-12-31T23:00:00.000Z")
  const bogota = monthRange(undefined, now, "America/Bogota")
  assert.deepEqual([bogota.current, bogota.days, bogota.shared], ["diciembre", 31, 30])
  const records: MonthlyRecord[] = ["2026-12-31T22:50:00Z", "2026-12-31T23:10:00Z"].map((created_at) => ({
    kind: "moment", created_at, payload: { mood: "Calma" },
  }))
  const challenges: DailyChallenge[] = [
    { day: "2026-12-31", skill: "tiempo", status: "tried" },
    { day: "2027-01-01", skill: "tiempo", status: "tried" },
  ]
  const result = monthSummary(records, challenges, madrid.start, madrid.until, { moods, keys, zone: madrid.zone })
  assert.equal(result.moments.length, 1)
  assert.deepEqual(result.timeline.map((c) => c.day), ["2027-01-01"])
})
