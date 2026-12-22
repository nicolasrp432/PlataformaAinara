import test from "node:test"
import assert from "node:assert/strict"
import { LIFE_AREAS, INITIAL_SCORES } from "../lib/life-wheel.ts"
import { wheelSteps, wheelExtremes, wheelGoalHref } from "../lib/wheel-steps.ts"
import { getRouteAccess, tierMeetsRoute } from "../lib/access.ts"

test("Las ocho áreas tienen dos pasos, una pregunta y una herramienta accesible", () => {
  assert.deepEqual(Object.keys(wheelSteps), LIFE_AREAS.map(a => a.key))
  for (const {key} of LIFE_AREAS) {
    const plan = wheelSteps[key]
    assert.ok(plan.step && plan.tiny && plan.step !== plan.tiny)
    assert.match(plan.question, /^¿.+\?$/)
    assert.ok(tierMeetsRoute("free", getRouteAccess(new URL(plan.href, "https://example.test").pathname)))
    assert.equal(wheelGoalHref(key), "/acompanamiento?area="+key+"&origen=rueda#objetivo")
  }
})

test("Las puntuaciones iguales no atribuyen una fortaleza o una prioridad arbitraria", () => {
  const all = LIFE_AREAS.map(a=>a.key)
  assert.deepEqual(wheelExtremes(INITIAL_SCORES), { lowest: all, highest: all })
  const tied = { ...INITIAL_SCORES, work: 3, family: 3, health: 9, environment: 9 }
  assert.deepEqual(wheelExtremes(tied), { lowest: ["family","work"], highest: ["health","environment"] })
  assert.deepEqual(wheelExtremes({...tied,work: 2, health: 10}), { lowest: ["work"], highest: ["health"] })
})
