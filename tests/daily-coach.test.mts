import test from "node:test"
import assert from "node:assert/strict"
import { skillKeys } from "../lib/practice.ts"
import { getRouteAccess, tierMeetsRoute } from "../lib/access.ts"
import {
  coachPace,
  chooseFocus,
  challengeText,
  nextVariant,
  type Challenge,
} from "../lib/emotional/coach.ts"

const sample: Challenge = {
  id: "test",
  updated_at: "2026-12-01T04:00:00Z",
  day: "2026-12-01",
  brief: true,
  skill: "pausa",
  status: "planned",
  variant: 6,
}
test("El reto no sustituye la meta y una elección manual gana para el ejercicio", () => {
  const reason = "Necesidad marcada",
    need = { reason, skill: "apoyo" as const }
  assert.equal(chooseFocus({}).skill, "pausa")
  assert.equal(chooseFocus({ wheel: need }).skill, "apoyo")
  assert.equal(chooseFocus({ need, intention: "tiempo" }).skill, "apoyo")
  assert.equal(chooseFocus({ goal: "tiempo", need }).skill, "tiempo")
  assert.equal(chooseFocus({ today: sample, goal: "tiempo" }).skill, "pausa")
  assert.equal(chooseFocus({ today: sample, override: "celebrar" }).skill, "celebrar")
})
test("Los retos cambian por fecha y habilidad sin alterar la versión elegida", () => {
  for (const skill of skillKeys) {
    const set = new Set()
    for (let day = 1; day <= 7; day++) {
      const variant = nextVariant("2026-12-0" + day, skill, [])
      const brief = challengeText({ skill, variant, brief: true })
      const full = challengeText({ skill, variant, brief: false })
      assert.ok(full.startsWith(brief) && full.length > brief.length)
      set.add(brief)
    }
    assert.equal(set.size, 7)
  }
  assert.equal(nextVariant("2026-12-02", "pausa", [sample]), 0)
  assert.equal(nextVariant("2026-12-02", "apoyo", [sample]), 3)
})
test("Se propone un obstáculo tras probar, y se reduce la exigencia si costó o faltó ocasión", () => {
  const practice = (day: number) => ({
    created_at: "2026-12-0" + day + "T08:00:00Z",
    payload: { type: "pausa", intention: "✓" },
  })
  assert.equal(coachPace("pausa", [practice(2), practice(2)], []).brief, true)
  assert.equal(coachPace("pausa", [practice(2), practice(1)], []).brief, false)
  const done = { ...sample, status: "tried" as const }
  assert.equal(coachPace("pausa", [], [sample, done]).brief, false)
  assert.equal(coachPace("apoyo", [], [done]).brief, true)
  for (const status of ["skipped", "difficult"] as const)
    assert.equal(
      coachPace("pausa", [practice(2), practice(1)], [{ ...sample, status }, done]).brief,
      true
    )
})
test("El entrenador, el ejercicio y la revisión son privados y accesibles con cuenta gratuita", () => {
  for (const path of ["/entrenador", "/entrenador/mes", "/entrenador/ejercicio"]) {
    assert.equal(getRouteAccess(path), "authenticated")
    assert.ok(tierMeetsRoute("free", getRouteAccess(path)))
  }
  assert.ok(!tierMeetsRoute("free", getRouteAccess("/taberna")))
})
