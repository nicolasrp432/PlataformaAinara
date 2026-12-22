import test from "node:test"
import assert from "node:assert/strict"
import * as vocabulary from "../lib/emotional/moments.ts"
import { compareMoments, type Sample } from "../lib/emotional/patterns.ts"

const sample = (payload: Sample["payload"]): Sample => ({
  created_at: "2026-12-18T16:30:00Z",
  payload,
})
const week = (now: Sample[], before: Sample[] = []) => compareMoments(now, before, vocabulary)
const full = sample({
  mood: "Calma",
  context: "Trabajo",
  sensation: "Calor",
  zone: "Pecho",
  need: "Compañía",
})
const quick = sample({ mood: "Alegría" })
const other = sample({
  mood: "Miedo",
  context: "En casa",
  sensation: "Tensión",
  zone: "Hombros",
  need: "Tiempo",
})

test("Cada respuesta usa su propio denominador por semana, incluso al faltar una semana", () => {
  const pattern = week([full, quick, quick], [other, full])
  assert.deepEqual(pattern.mood, {
    current: 3,
    previous: 2,
    rows: [
      { label: "Calma", current: 1, previous: 1 },
      { label: "Alegría", current: 2, previous: 0 },
      { label: "Miedo", current: 0, previous: 1 },
    ],
  })
  for (const field of ["zone", "sensation", "need", "context"] as const) {
    assert.equal(pattern[field].current, 1)
    assert.equal(pattern[field].previous, 2)
  }
  assert.equal(week([], [full]).mood.current, 0)
  assert.deepEqual(week([]).mood.rows, [])
})

test("Nunca entran notas, respuestas fuera del catálogo ni reflexiones sin emoción", () => {
  const invalid = sample({
    mood: "Calma",
    context: "__proto__",
    need: false,
    zone: "Privado",
    word: "Privado",
    note: "Privado",
    sensation: ["Calor"],
  })
  const question = sample({ context: "Diario", word: "Reflexión", note: "Privado" })
  assert.deepEqual(
    week([question, sample({ mood: "Otro", need: "Tiempo" }), sample({ need: "Tiempo" }), invalid]),
    week([sample({ mood: "Calma" })])
  )
})

test("La repetición requiere tres valores explícitos por campo, y no hereda la sugerencia anterior", () => {
  const before = [full, full, other]
  for (const now of [[], [full], [full, full], [full, full, quick, quick]]) {
    const pattern = week(now, before)
    assert.equal(pattern.situation, null)
    assert.equal(pattern.body, null)
    assert.equal(pattern.repeatedNeed, null)
  }
  const pattern = week([full, full, other, quick])
  assert.deepEqual(pattern.situation, { left: "Calma", right: "Trabajo", count: 2, total: 3 })
  assert.deepEqual(pattern.body, { left: "Calor", right: "Pecho", count: 2, total: 3 })
  assert.deepEqual(pattern.repeatedNeed, { value: "Compañía", count: 2, total: 3 })
  assert.equal(vocabulary.suggestPractice(pattern.repeatedNeed!.value), "apoyo")
})

test("Un empate nunca decide la práctica ni la combinación mostrada", () => {
  const rows = [full, other, full, other]
  for (const order of [rows, rows.slice().reverse()]) {
    const result = week(order)
    assert.equal(result.situation, null)
    assert.equal(result.body, null)
    assert.equal(result.repeatedNeed, null)
  }
})

test("Las combinaciones corresponden al mismo registro y las respuestas dudosas se conservan sin destacarse", () => {
  const mixed = sample({ ...full.payload, context: "En casa", zone: "Hombros" })
  const split = week([full, other, mixed])
  assert.equal(split.situation, null)
  assert.equal(split.body, null)
  const uncertain = sample({ mood: "Aún no lo sé", context: "Trabajo", need: "No lo sé" })
  const result = week([uncertain, uncertain, other])
  assert.equal(result.situation, null)
  assert.equal(result.repeatedNeed, null)
  assert.equal(result.mood.current, 3)
  assert.equal(result.need.rows.find((row) => row.label === "No lo sé")?.current, 2)
})
