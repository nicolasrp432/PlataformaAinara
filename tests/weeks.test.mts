import test from "node:test"
import assert from "node:assert/strict"
import {
  activityDays,
  partitionWeeks,
  weekRange,
  weekPath,
  lastWeek,
  type Row,
} from "../lib/emotional/weeks.ts"
import { getRouteAccess, tierMeetsRoute } from "../lib/access.ts"
import { moods } from "../lib/emotional/moments.ts"
import { skills } from "../lib/practice.ts"

const now = Date.parse("2026-01-03T22:19:00Z")
const range = weekRange("0", now, "UTC")
const row = (
  time: number,
  kind: Row["kind"] = "moment",
  payload: Row["payload"] = { mood: "Calma" }
): Row => ({ created_at: new Date(time).toISOString(), kind, payload })
test("La vista requiere sesión, respeta el plan gratuito y acota el historial", () => {
  const route = getRouteAccess(weekPath(0))
  assert.equal(route, "authenticated")
  assert.ok(tierMeetsRoute("free", route))
  for (const input of ["a", "1.1", "08", "-1", ["2"], "8", "constructor", null])
    assert.equal(weekRange(input, now, "UTC").index, 0)
  assert.equal(weekRange(String(lastWeek), now, "UTC").index, 7)
  assert.equal(weekPath(1), "/mi-mapa/evolucion?semana=1")
})
test("Dos semanas UTC contiguas al cruzar el año, sin contar el futuro ni duplicar medianoche", () => {
  assert.equal(range.days[0].iso, "2025-12-28")
  assert.equal(range.days[6].iso, "2026-01-03")
  const prior = weekRange("1", now, "UTC")
  assert.equal(prior.stop, range.start)
  assert.equal(prior.label, range.previousLabel)
  const rows = [now + 1, now, range.start, range.start - 1, range.from, range.from - 1].map((t) =>
    row(t)
  )
  const weeks = partitionWeeks([...rows, { ...rows[0], created_at: "invalid" }], range)
  assert.equal(weeks.current.moment.length, 2)
  assert.equal(weeks.previous.moment.length, 2)
  assert.deepEqual(weeks.previous, partitionWeeks(rows, prior).current)
})
test("Los textos, las reflexiones sin emoción, los intentos vacíos y las claves extrañas no aparecen en el calendario", () => {
  const rows = [
    row(now, "moment", { word: "Revisión semanal", note: "SECRETO" }),
    row(now, "moment", { mood: "Tristeza", note: "SECRETO" }),
    row(now, "practice", { type: "apoyo", intention: "SECRETO" }),
    row(now, "practice", { type: "apoyo", intention: " " }),
    row(now, "map", { section: "constructor" }),
    row(now, "map", { section: "cuerpo", note: "SECRETO" }),
    row(now, "moment", { mood: "SECRETO" }),
  ]
  const days = activityDays(range, partitionWeeks(rows, range).current, {
    mood: moods,
    skills,
    sections: { cuerpo: "Cuerpo" },
  })
  assert.equal(days.length, 7)
  assert.equal(JSON.stringify(days).includes("SECRETO"), false)
  assert.deepEqual(days[6].moments, ["Tristeza"])
  assert.deepEqual(days[6].observations, ["Cuerpo"])
  assert.deepEqual(days[6].practices, ["Buscar compañía"])
})
test("El cambio de horario local no altera el día UTC ni limita la semana a 60 observaciones", () => {
  const r = weekRange(null, Date.parse("2026-03-30T00:01:00Z"), "UTC")
  const entry = { ...row(now), created_at: "2026-03-30T00:30:00+02:00" }
  const days = activityDays(r, partitionWeeks(Array(201).fill(entry), r).current, {
    mood: moods,
    skills,
    sections: {},
  })
  assert.equal(days[5].moments.length, 201)
  assert.equal(days[6].moments.length, 0)
})
test("En España el día nuevo empieza a su medianoche, también la semana del cambio de hora", () => {
  // 00:20 del lunes 30 de marzo en Madrid: todavía domingo en UTC.
  const r = weekRange(null, Date.parse("2026-03-29T22:20:00Z"), "Europe/Madrid")
  assert.equal(r.days[6].iso, "2026-03-30")
  assert.equal(new Date(r.start).toISOString(), "2026-03-23T23:00:00.000Z")
  assert.equal(new Date(r.stop).toISOString(), "2026-03-30T22:00:00.000Z")
  assert.equal(r.fromDay, "2026-03-17")
  const at = (created_at: string) => ({ ...row(now), created_at })
  const rows = [at("2026-03-29T22:10:00Z"), at("2026-03-29T21:50:00Z")]
  const days = activityDays(r, partitionWeeks(rows, r).current, { mood: moods, skills, sections: {} })
  assert.deepEqual(days.map((d) => d.moments.length), [0, 0, 0, 0, 0, 1, 1])
})
