import test from "node:test"
import assert from "node:assert/strict"
import {
  weeklyGuidance,
  goalDays,
  type GuidanceGoal,
  type GuidanceInput,
} from "../lib/emotional/guidance.ts"
import { compareMoments } from "../lib/emotional/patterns.ts"
import { compareTraits } from "../lib/emotional/traits.ts"
import * as moments from "../lib/emotional/moments.ts"
import { smallerStep } from "../lib/itinerary.ts"
import { LIFE_AREAS } from "../lib/life-wheel.ts"
import { wheelSteps, wheelGoalHref } from "../lib/wheel-steps.ts"
import { skills, isPracticeDue } from "../lib/practice.ts"
import { exercises } from "../components/profile/map-content.ts"

const tools = {
  skills,
  isPracticeDue,
  smallerStep,
  moments,
  compareMoments,
  compareTraits,
  exercises,
  areas: LIFE_AREAS,
  wheelSteps,
  wheelGoalHref,
}
const now = Date.parse("2026-03-15T00:15:00Z")
const iso = (ago: number) => new Date(now - ago * 86_400_000).toISOString()
const goal: GuidanceGoal = { skill: "tiempo", area: "work", target: 3, startedAt: iso(11) }
const wheel = { focus: "family" as const, created_at: iso(4) }
const entry = (days: number, payload: Record<string, unknown>) => ({
  created_at: iso(days),
  payload,
})
const practice = (days: number, payload: Record<string, unknown> = {}) =>
  entry(days, { type: "tiempo", intention: "✓", followup: false, ...payload })
const empty = { map: [], moment: [], practice: [] }
const recommend = (input: Partial<GuidanceInput>) =>
  weeklyGuidance({ current: empty, previous: empty, wheel: null, goal: null, now, zone: "UTC", ...input }, tools)
const need = (name: string) => entry(0, { need: name, mood: "Calma" })
const support = [need("Compañía"), need("Compañía"), need("Tiempo")]

test("La meta solo cuenta días UTC distintos de la habilidad elegida después de su creación", () => {
  const data = [
    practice(0),
    practice(0),
    practice(-1),
    practice(1),
    practice(6),
    practice(7),
    practice(3, { type: "apoyo" }),
    practice(2, { intention: " " }),
    { ...practice(3), created_at: "2026-03-14T22:30:00-03:00" },
    { ...practice(1), created_at: "invalida" },
  ]
  assert.equal(goalDays(data, goal, now, "UTC"), 3)
  assert.equal(goalDays(data, { ...goal, startedAt: iso(1) }, now, "UTC"), 2)
  assert.equal(goalDays(data, { ...goal, startedAt: iso(0) }, now, "UTC"), 1)
  // 22:15 y 00:15 en UTC son el mismo domingo en Tokio y dos días en Londres.
  const night = [practice(0), practice(2 / 24)]
  assert.equal(goalDays(night, goal, now, "Asia/Tokyo"), 1)
  assert.equal(goalDays(night, goal, now, "Europe/London"), 2)
})

test("Un objetivo explícito tiene prioridad sobre necesidades, la rueda y ensayos previos o ajenos", () => {
  const tip = recommend({
    goal,
    wheel,
    current: {
      ...empty,
      moment: support,
      practice: [practice(1, { type: "apoyo", followup: true })],
    },
    previous: { ...empty, practice: [practice(12, { review: "Me costó" })] },
  })
  assert.equal(tip.href, "/practicar?tipo=tiempo")
  assert.match(tip.reason, /Trabajo y propósito/)
})

test("El seguimiento respeta el día local del ensayo, la habilidad y si la persona optó por pasar", () => {
  const planned = { ...goal, target: 1 }
  const row = practice(1 / 24, { followup: true, timezone: "America/Bogota" })
  const current = { ...empty, practice: [row] }
  assert.equal(recommend({ goal: planned, current }).kind, "reflect")
  const midnight = practice(1 / 24, { followup: true, timezone: "UTC" })
  assert.equal(
    recommend({ goal: planned, current: { ...empty, practice: [midnight] } }).href,
    "/practicar?tipo=seguimiento&habilidad=tiempo"
  )
  assert.equal(
    recommend({
      current: { ...empty, practice: [practice(1, { followup: true, review: "Prefiero pasar" })] },
    }).kind,
    "start"
  )
  assert.equal(
    recommend({ goal, current: { ...empty, practice: [practice(0)] } }).href,
    "/momento?modo=rapido"
  )
})

test("No ofrece un seguimiento que el jardín ya no puede abrir", () => {
  const practiceRows = [...Array(60).fill(practice(0)), practice(3, { followup: true })]
  assert.notEqual(recommend({ goal, current: { ...empty, practice: practiceRows } }).kind, "review")
})

test("La dificultad, la falta de ocasión y el objetivo alcanzado invitan a acciones diferentes", () => {
  for (const payload of [{ review: "Me costó" }, { feedback: "No me sirvió" }]) {
    const current = { ...empty, practice: [practice(3), practice(1, payload)] }
    assert.equal(recommend({ goal, current }).step, smallerStep.tiempo)
    assert.equal(
      recommend({ goal: { ...goal, target: 2 }, current }).href,
      "/mi-mapa/evolucion#revision"
    )
  }
  assert.equal(
    recommend({
      goal,
      current: { ...empty, practice: [practice(1, { review: "No se dio la ocasión" })] },
    }).href,
    "/itinerario?habilidad=tiempo"
  )
})

test("Compara días distintos entre semanas sin premiar la cantidad de ensayos", () => {
  const previous = { ...empty, practice: [practice(7), practice(8), practice(8)] }
  const tip = recommend({ goal, previous, current: { ...empty, practice: [practice(2)] } })
  assert.match(tip.reason, /2 días.*1 día/)
  assert.match(tip.step, /menos tiempo/)
})

test("Una necesidad marcada puede orientar el itinerario salvo empates o muestras pequeñas", () => {
  const tip = recommend({ current: { ...empty, moment: support } })
  assert.equal(tip.href, "/itinerario?habilidad=apoyo")
  assert.match(tip.reason, /2 de 3/)
  for (const moment of [support.slice(0, 2), [...support, need("Tiempo")]]) {
    assert.equal(recommend({ current: { ...empty, moment } }).kind, "start")
  }
})

test("Cada área de la rueda propone un paso concreto y prepara el objetivo sin guardar decisiones", () => {
  for (const { key, label } of LIFE_AREAS) {
    const result = recommend({ wheel: { ...wheel, focus: key } })
    assert.equal(result.title, label)
    assert.equal(result.href, "/acompanamiento?area=" + key + "&origen=rueda#objetivo")
    assert.equal(result.step, wheelSteps[key].step)
  }
})

test("Mi mapa compara la misma respuesta entre periodos sin leer datos libres ni atribuir rasgos", () => {
  const response = entry(0, { section: "cuerpo", rest: "Bien" })
  Object.defineProperty(response.payload, "note", {
    get() {
      throw Error("Nota privada")
    },
  })
  const current = { ...empty, map: [response] }
  assert.equal(recommend({ current }).href, "/mi-mapa?vista=cuerpo")
  const previous = { ...empty, map: [entry(7, { section: "cuerpo", rest: "A ratos" })] }
  const result = recommend({ current, previous })
  assert.equal(result.href, "/mi-mapa/evolucion#observaciones")
  assert.doesNotMatch(JSON.stringify(result), /A ratos|Bien/)
  assert.equal(recommend({}).href, "/momento?paso=cuerpo")
})
