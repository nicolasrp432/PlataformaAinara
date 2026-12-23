import test from "node:test"
import assert from "node:assert/strict"
import { coachExercises, coachRecord, coachScene } from "../lib/emotional/coach-exercise.ts"
import { goalDays } from "../lib/emotional/guidance.ts"
import { privatePayload } from "../lib/emotional/records.ts"
import { LIFE_AREAS } from "../lib/life-wheel.ts"
import { isPracticeDue, skillKeys } from "../lib/practice.ts"

test("El entrenador usa situaciones específicas para cada área y descarta contextos libres", () => {
  const scenes = new Set<string>()
  for (const skill of skillKeys) {
    for (const { label } of LIFE_AREAS) {
      const { scene, setting } = coachScene(skill, label)
      assert.equal(setting, label)
      assert.ok(scene.length > 30)
      scenes.add(scene)
    }
    const fallback = coachScene(skill, "Tu día a día")
    for (const raw of ["", "mi nota privada", "__proto__", "constructor"])
      assert.deepEqual(coachScene(skill, raw), fallback)
  }
  assert.equal(scenes.size, LIFE_AREAS.length * skillKeys.length)
})

test("Cada camino y cada respuesta a un obstáculo ofrecen una intención concreta", () => {
  for (const skill of skillKeys) {
    const exercise = coachExercises[skill]
    const branches = [...exercise.paths, ...exercise.alternatives]
    for (const field of ["label", "insight", "example", "intention"] as const) {
      assert.equal(new Set(branches.map((choice) => choice[field])).size, 4)
      assert.ok(branches.every((choice) => choice[field].trim()))
    }
    for (const choice of branches) assert.ok(coachRecord(skill, false, choice.intention, true))
  }
})

test("El ensayo cuenta para la meta y respeta el seguimiento opcional sin guardar apuntes", () => {
  const now = Date.parse("2026-03-29T04:30:00Z")
  const created_at = new Date(now - 36 * 3600000).toISOString()
  for (const skill of skillKeys) {
    for (const brief of [true, false]) {
      const payload = coachRecord(skill, brief, "   Mi intención   ", !brief)
      assert.ok(payload)
      assert.equal(payload.intention, "Mi intención")
      assert.deepEqual(Object.keys(payload).sort(), [
        "brief",
        "coach",
        "followup",
        "intention",
        "timezone",
        "type",
      ])
      assert.ok(privatePayload.safeParse(payload).success)
      const attempt = { created_at, payload }
      assert.equal(isPracticeDue(attempt, new Date(now)), !brief)
      assert.equal(
        goalDays(
          [attempt, attempt],
          { skill, area: "work", target: 2, startedAt: created_at },
          now,
          "UTC"
        ),
        1
      )
    }
  }
  assert.equal(coachRecord("tiempo", true, "  ", false), null)
  assert.equal(coachRecord("tiempo", true, "x".repeat(501), false), null)
})
