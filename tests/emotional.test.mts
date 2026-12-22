import { test } from "node:test"
import assert from "node:assert/strict"
import { weeklyPattern, suggestPractice } from "../lib/emotional/moments.ts"
import { privatePayload, revision, field } from "../lib/emotional/records.ts"

test("Los patrones separan el registro emocional de las preguntas y cuentan excepciones", () => {
  const now = Date.parse("2026-03-08T12:00:00Z")
  const moment = (mood: string, context: string, days = 1) => ({
    created_at: new Date(now - days * 86400000).toISOString(),
    payload: { mood, context },
  })
  const rows = [
    moment("Calma", "Trabajo"),
    moment("Miedo", "Trabajo"),
    moment("Calma", "Trabajo"),
    moment("Alegría", "A solas"),
    moment("Calma", ""),
    moment("Calma", "Trabajo", 7),
    moment("Miedo", "Trabajo", -1),
    moment("Reflexión", "Diario"),
  ]
  assert.equal(weeklyPattern(rows.slice(0, 2), now).example, null)
  assert.deepEqual(weeklyPattern(rows, now), {
    total: 5,
    withContext: 4,
    example: { context: "Trabajo", entries: 3, mood: "Calma", count: 2 },
  })
  assert.equal(weeklyPattern([], now).example, null)
})
test("Las prácticas se sugieren por necesidad declarada", () => {
  assert.equal(suggestPractice("Celebrar"), "celebrar")
  assert.equal(suggestPractice("Compañía"), "apoyo")
  assert.equal(suggestPractice("Tiempo"), "tiempo")
  assert.equal(suggestPractice("No lo sé"), "pausa")
})
test("Se acotan texto y forma de los datos privados y se exige versión para editar", () => {
  assert.ok(privatePayload.safeParse({ word: "Alegría", note: "", followup: true }).success)
  for (const payload of [
    {},
    { note: "a".repeat(2001) },
    { note: ["dato"] },
    { constructor: 1 },
    { score: Infinity },
    JSON.parse('{"__proto__":"x"}'),
    Object.fromEntries(Array.from({ length: 26 }, (_, i) => ["v" + i, "x"])),
  ]) {
    assert.equal(privatePayload.safeParse(payload).success, false)
  }
  assert.equal(field({ note: {} }, "note"), "")
  assert.ok(!revision.safeParse({ id: "incorrecto" }).success)
  assert.ok(
    revision.safeParse({
      id: "11111111-2222-4333-8444-555555555555",
      updated_at: "2026-12-21T07:10:30.000183+00:00",
    }).success
  )
})
