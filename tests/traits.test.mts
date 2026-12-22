import assert from "node:assert/strict"
import test from "node:test"
import { exercises } from "../components/profile/map-content.ts"
import { compareTraits, type Sample } from "../lib/emotional/traits.ts"

const row = (created_at: string, payload: Sample["payload"]): Sample => ({ created_at, payload })

test("Una respuesta parcial posterior conserva las demás preguntas de esa semana", () => {
  const section = "personalidad"
  const first = row("2026-03-10T09:00:00Z", { section, planning: "A veces", social: "Depende" })
  const second = row("2026-03-11T09:00:00Z", { section, planning: "A menudo" })
  const note = row("2026-03-12T09:00:00Z", { section, note: "personal", social: "sin validar" })
  const result = compareTraits(section, exercises, [note, second, first], [])
  assert.deepEqual(
    result.map((r) => [r.id, r.current?.value, r.previous]),
    [
      ["planning", "A menudo", undefined],
      ["social", "Depende", undefined],
    ]
  )
  assert.deepEqual(result, compareTraits(section, exercises, [first, second, note], []))
  assert.doesNotMatch(JSON.stringify(result), /personal|sin validar/)
})

test("Cada respuesta conserva su fecha UTC y su pregunta, con y sin comparación", () => {
  const section = "temperamento"
  const current = [
    row("2026-03-15T00:30:00+02:00", { section, attention: "No lo sé", intensity: "Suave" }),
  ]
  const previous = [
    row("2026-03-08T00:30:00+02:00", { section, recovery: "Hablar", intensity: "Intensa" }),
  ]
  const [both, onlyNow, onlyBefore] = compareTraits(section, exercises, current, previous)
  assert.equal(both.question, exercises.temperamento.fields[1].question)
  assert.deepEqual(both.current, { value: "Suave", date: "2026-03-14T22:30:00.000Z" })
  assert.deepEqual(both.previous, { value: "Intensa", date: "2026-03-07T22:30:00.000Z" })
  assert.equal(onlyNow.current?.value, "No lo sé")
  assert.equal(onlyNow.previous, undefined)
  assert.equal(onlyBefore.current, undefined)
  assert.equal(onlyBefore.previous?.value, "Hablar")
})

test("Cuerpo conserva coincidencias y omite datos privados, fechas inválidas y otras secciones", () => {
  const section = "cuerpo"
  const current = [
    row("inválida", { section, energy: "Poca" }),
    row("2026-03-14T00:00:00Z", { section: "personalidad", energy: "Mucha" }),
    row("2026-03-13T00:00:00Z", {
      section,
      sensation: "Ligereza",
      note: "privada",
      rest: ["Bien"],
    }),
  ]
  const previous = [row("2026-03-06T00:00:00Z", { section, sensation: "Ligereza" })]
  const results = compareTraits(section, exercises, current, previous)
  assert.equal(results.length, 1)
  assert.equal(results[0].current?.value, "Ligereza")
  assert.equal(results[0].previous?.value, "Ligereza")
  assert.doesNotMatch(JSON.stringify(results), /privada|note|energy|rest/)
})

test("Dos semanas vacías o con notas sueltas no generan comparaciones", () => {
  assert.deepEqual(compareTraits("cuerpo", exercises, [], []), [])
  const note = row("2026-03-14T00:00:00Z", { section: "cuerpo", note: "privada" })
  assert.deepEqual(compareTraits("cuerpo", exercises, [note], []), [])
})
