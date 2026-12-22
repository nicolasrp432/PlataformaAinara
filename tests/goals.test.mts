import test from "node:test"
import assert from "node:assert/strict"
import {
  isArea,
  areaSkills,
  planFields,
  readStart,
  startPath,
  starts,
  asGuidanceGoal,
} from "../lib/emotional/goals.ts"
import { LIFE_AREAS } from "../lib/life-wheel.ts"
import { skillKeys } from "../lib/practice.ts"
import { getRouteAccess, tierMeetsRoute } from "../lib/access.ts"
import { WELCOME_OPTIONS } from "../lib/onboarding.ts"
test("Cada área de la rueda propone una habilidad y permite cambiarla", () => {
  assert.deepEqual(Object.keys(areaSkills).sort(), LIFE_AREAS.map((a) => a.key).sort())
  for (const area of LIFE_AREAS) {
    assert.ok(isArea(area.key) && skillKeys.includes(areaSkills[area.key]))
    for (const skill of skillKeys)
      assert.equal(
        planFields.parse({ area: area.key, skill, target: 1, step: " Un paso " }).step,
        "Un paso"
      )
  }
})
test("Valida objetivos, área de origen y accesos de bienvenida", () => {
  for (const item of [
    [],
    null,
    {},
    "constructor",
    "toString",
    "__proto__",
    "https://example.com",
  ]) {
    assert.equal(isArea(item), false)
    assert.equal(readStart(item), undefined)
  }
  const goal = { area: "health", step: "Dar un paseo", target: 3, skill: "pausa" }
  for (const partial of [
    { target: 0 },
    { target: 8 },
    { target: 2.5 },
    { target: "1" },
    { step: "   " },
    { step: "x".repeat(501) },
    { area: "" },
    { skill: "x" },
    { status: "done" },
    { user_id: "otra" },
  ])
    assert.equal(planFields.safeParse({ ...goal, ...partial }).success, false)
  assert.deepEqual(WELCOME_OPTIONS.map((o) => o.key).sort(), [...starts].sort())
  for (const key of starts) assert.match(startPath(key).href, /^(\/[a-z]|#[a-z])/)
  assert.equal(getRouteAccess("/acompanamiento"), "authenticated")
  assert.ok(tierMeetsRoute("free", getRouteAccess("/acompanamiento")))
})
test("La recomendación recibe solo el área, habilidad, días y comienzo", () => {
  const value = asGuidanceGoal({
    id: "interno",
    area: "work",
    skill: "tiempo",
    step: "PRIVADO",
    target: 2,
    status: "active",
    updated_at: "hoy",
    started_at: "ayer",
  })
  assert.deepEqual(value, { area: "work", skill: "tiempo", target: 2, startedAt: "ayer" })
})
