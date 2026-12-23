import assert from "node:assert/strict"
import { test } from "node:test"
import { weeklyPractice } from "../lib/emotional/weekly-practice.ts"
import type { Sample as PracticeSample } from "../lib/emotional/weeks.ts"
import { reviewChoices, skillKeys } from "../lib/practice.ts"
import { recentSkillProgress } from "../lib/garden.ts"

const row = (fields: Record<string, unknown>, date = "2026-03-08T00:10:00Z"): PracticeSample => ({
  created_at: date,
  payload: { type: "tiempo", intention: "✓", ...fields },
})
const summarize = (rows: PracticeSample[]) => weeklyPractice(rows, skillKeys, reviewChoices, "UTC")

test("La práctica semanal distingue intentos, falta de ocasión y seguimientos voluntarios", () => {
  const rows = [
    row({ review: "Pude probarlo" }),
    row({ review: "Me costó" }),
    row({ type: "pausa", review: "No se dio la ocasión" }),
    row({ type: "pausa", review: "Prefiero pasar" }),
    row({ type: "apoyo", followup: false }),
    row({ type: "apoyo", followup: true }),
    row({ type: "celebrar" }),
  ]
  const { bySkill, ...summary } = summarize(rows)
  assert.deepEqual(summary, { days: 1, attempts: 7, tried: 2, noOccasion: 1, pending: 2 })
  for (const skill of skillKeys) {
    const garden = recentSkillProgress(skill, rows, reviewChoices, "UTC")
    const item = bySkill.find((item) => item.skill === skill)
    assert.equal(item?.attempts, garden.attempts)
    assert.equal(item?.tried, garden.tried)
  }
  assert.equal(bySkill.find((item) => item.skill === "apoyo")?.pending, 1)
  assert.equal(bySkill.find((item) => item.skill === "pausa")?.noOccasion, 1)
})

test("Los días son distintos en UTC incluso al combinar habilidades y fechas con distinto huso", () => {
  const rows = [
    row({}),
    row({ type: "pausa" }, "2026-03-07T21:40:00-03:00"),
    row({ type: "pausa" }, "2026-03-08T00:50:00+02:00"),
  ]
  assert.equal(summarize(rows.slice(0, 2)).days, 1)
  assert.equal(summarize(rows).days, 2)
})

test("Las semanas se calculan de forma independiente, sin leer frases ni exponer datos privados", () => {
  const attempt = row({ type: "apoyo", intention: "Intención privada", review: "Me costó" })
  Object.defineProperty(attempt.payload, "phrase", {
    get() {
      throw new Error("Acceso a frase")
    },
  })
  const previous = summarize([attempt])
  const current = summarize([])
  assert.equal(previous.tried, 1)
  assert.equal(current.tried, 0)
  assert.equal(current.bySkill.length, skillKeys.length)
  assert.ok(current.bySkill.every((row) => row.attempts === 0))
  assert.ok(!JSON.stringify(previous).includes("privada"))
})

test("Los registros inválidos y las respuestas desconocidas no generan intentos ni tareas", () => {
  const { bySkill, ...summary } = summarize([
    row({ type: "constructor" }),
    row({ intention: "  " }),
    row({ intention: false }),
    row({}, "fecha inválida"),
    row({ review: "No consta" }),
  ])
  assert.deepEqual(summary, { days: 1, attempts: 1, tried: 0, noOccasion: 0, pending: 0 })
  assert.equal(bySkill.find((item) => item.skill === "tiempo")?.attempts, 1)
})
