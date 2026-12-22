import test from "node:test"
import assert from "node:assert/strict"
import { circleExperience, experienceText } from "../lib/circle-experience.ts"
import { skillKeys } from "../lib/practice.ts"

test("Los círculos comparten una propuesta desde el lunes UTC, incluso al cambiar de año", () => {
  const monday = Date.UTC(2025, 11, 29)
  const change = Date.UTC(2026, 0, 5)
  for (const skill of skillKeys) {
    const current = circleExperience(skill, monday)
    assert.equal(current.start, "2025-12-29T00:00:00.000Z")
    assert.equal(current.until, "2026-01-05T00:00:00.000Z")
    assert.deepEqual(circleExperience(skill, change - 1), current)
    assert.notEqual(circleExperience(skill, change).title, current.title)
  }
})

test("Cada habilidad ofrece cuatro propuestas rotativas propias y un guion opcional", () => {
  const titles = new Set<string>()
  const start = Date.UTC(2023, 11, 18)
  for (const skill of skillKeys) {
    for (let i = 0; i < 4; i++) {
      const current = circleExperience(skill, start + i * 7 * 86400000)
      assert.ok(current.exercise && current.starter)
      titles.add(current.title)
    }
    assert.equal(circleExperience(skill, start).title, circleExperience(skill, start + 28 * 86400000).title)
  }
  assert.equal(titles.size, 16)
})

test("La vista previa solo contiene los textos que la persona escribió", () => {
  assert.equal(experienceText("", "  "), "")
  assert.equal(experienceText(" Practiqué. ", ""), "Practiqué.")
  assert.equal(experienceText("", "Mi idea"), "Mi idea")
  assert.equal(experienceText("Probé.\n Me gustó.", " Después… "), "Probé.\n Me gustó.\n\nDespués…")
})
