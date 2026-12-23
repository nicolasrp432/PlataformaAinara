import assert from "node:assert/strict"
import { test } from "node:test"
import { readFile } from "node:fs/promises"
import { computeAchievements } from "../lib/achievements.ts"

test("new user only unlocks the welcome achievement", () => {
  const results = computeAchievements({
    level: 1,
    xp: 0,
    practiceDays: 0,
    lessonsCount: 0,
    reflectionsCount: 0,
    enrollmentsCount: 0,
    dailyReflectionsCount: 0,
    lifeWheelCount: 0,
  })
  const unlocked = results.filter((a) => a.unlocked).map((a) => a.id)
  assert.deepEqual(unlocked, ["awakening"])
})

test("unlocks real diary, life wheel, lesson, community and practice achievements", () => {
  const results = computeAchievements({
    level: 5,
    xp: 1200,
    practiceDays: 7,
    lessonsCount: 5,
    reflectionsCount: 1,
    enrollmentsCount: 2,
    dailyReflectionsCount: 7,
    lifeWheelCount: 1,
  })
  const unlocked = new Set(results.filter((a) => a.unlocked).map((a) => a.id))
  for (const id of [
    "awakening",
    "first_journal",
    "journal_habit",
    "first_wheel",
    "first_lesson",
    "first_voice",
    "explorer",
    "apprentice",
    "practice_days",
    "collector",
    "level5",
  ]) {
    assert.equal(unlocked.has(id), true, `Expected ${id} to be unlocked`)
  }
  assert.equal(unlocked.has("legend"), false)
})

test("remains backward compatible when optional diary and wheel counts are omitted", () => {
  const results = computeAchievements({
    level: 10,
    xp: 5000,
    practiceDays: 14,
    lessonsCount: 12,
    reflectionsCount: 4,
    enrollmentsCount: 3,
  })
  const byId = Object.fromEntries(results.map((a) => [a.id, a.unlocked]))
  assert.equal(byId.first_journal, false)
  assert.equal(byId.journal_habit, false)
  assert.equal(byId.first_wheel, false)
  assert.equal(byId.legend, true)
})

test("daily diary moods keep exact DB constraint ids and use friendly face icons", async () => {
  const source = await readFile(
    new URL("../app/(platform)/reflexion/moods.ts", import.meta.url),
    "utf8"
  )
  for (const dbId of ["radiante", "en_calma", "neutral", "nublado", "tormenta"]) {
    assert.match(source, new RegExp(`id:\\s*"${dbId}"`))
  }
  for (const faceIcon of ["Laugh", "Smile", "Meh", "Frown", "Annoyed"]) {
    assert.match(source, new RegExp(`\\b${faceIcon}\\b`))
  }
  assert.doesNotMatch(source, /\b(Cloud|CloudRain|Sun)\b/)
})
