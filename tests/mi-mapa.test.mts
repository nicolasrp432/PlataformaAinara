import assert from "node:assert/strict"
import test from "node:test"
import { exercises, isSection, mapAnswers, questionMoment, themes } from "../components/profile/map-content.ts"
import { privatePayload } from "../lib/emotional/records.ts"

test("Mi mapa solo admite sus tres vistas de observación", () => {
  for (const section of ["cuerpo", "temperamento", "personalidad"]) assert.ok(isSection(section))
  for (const value of ["constructor", "toString", "__proto__", ["cuerpo"], "carta", null, 1, ""]) {
    assert.equal(isSection(value), false)
  }
})

test("cada ejercicio admite respuestas parciales y produce un registro válido", () => {
  for (const section of ["cuerpo", "temperamento", "personalidad"] as const) {
    const { fields } = exercises[section]
    const answers = Object.fromEntries(fields.map(({ id, choices }) => [id, choices[0]]))
    assert.equal(Object.keys(answers).length, fields.length)
    assert.deepEqual(mapAnswers(section, answers), answers)
    assert.deepEqual(mapAnswers(section, { note: " En casa  " }), { note: "En casa" })
    assert.deepEqual(mapAnswers(section, { note: "    " }), {})
    assert.ok(privatePayload.safeParse({ section, ...answers, note: "Es una observación privada." }).success)
  }
})

test("la lectura del historial descarta campos ajenos y respuestas desconocidas", () => {
  const values = {
    note: "x".repeat(1500),
    rest: "Bien",
    energy: 15,
    sensation: "texto inesperado",
    cooperation: "A menudo",
    birth_date: "1999-12-01",
    user_id: "otra cuenta",
    section: "personalidad",
  }
  assert.deepEqual(mapAnswers("cuerpo", values), { note: "x".repeat(1000), rest: "Bien" })
  assert.deepEqual(mapAnswers("temperamento", { note: {}, attention: null }), {})
})

test("Carta natal solo envía al diario la pregunta seleccionada, sin datos de nacimiento", () => {
  const questions = new Set()
  for (const theme of ["Sol", "Luna", "Ascendente"] as const) {
    const moment = questionMoment(theme)
    assert.deepEqual(moment, { word: "Reflexión", note: themes[theme].question, context: "Diario" })
    assert.ok(privatePayload.safeParse(moment).success)
    assert.doesNotMatch(moment.note, /carta natal|signo|nacimiento|ascendente|luna|\bsol\b/i)
    questions.add(moment.note)
  }
  assert.equal(questions.size, 3)
})
