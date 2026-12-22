import { test } from "node:test"
import assert from "node:assert/strict"
import { isPracticeDue, practiceProgress, practiceView, skillKeys } from "../lib/practice.ts"

const attempt = {
  created_at: "2026-03-08T04:55:00Z",
  payload: { type: "tiempo", timezone: "America/New_York", intention: "Darme un minuto" },
}
const reviewed = (review: string) => ({ ...attempt, payload: { ...attempt.payload, review } })

test("practice routes allow only known skills and private history", () => {
  for (const type of [...skillKeys, "jardin", "seguimiento"]) assert.equal(practiceView(type), type)
  for (const invalid of ["__proto__", "constructor", ["tiempo"], undefined, null, "/login"]) {
    assert.equal(practiceView(invalid), "jardin")
  }
})

test("follow-up uses the local calendar day of practice across midnight and DST", () => {
  assert.equal(isPracticeDue(attempt, new Date("2026-03-08T04:59:59Z")), false)
  assert.equal(isPracticeDue(attempt, new Date("2026-03-08T05:00:00Z")), true)
  const dst = { ...attempt, created_at: "2026-03-08T05:01:00Z" }
  assert.equal(isPracticeDue(dst, new Date("2026-03-09T03:59:59Z")), false)
  assert.equal(isPracticeDue(dst, new Date("2026-03-09T04:00:00Z")), true)
})

test("malformed zones use UTC, and future, invalid or reviewed attempts never trigger", () => {
  const now = new Date("2026-03-09T00:01:00Z")
  assert.equal(isPracticeDue({ ...attempt, payload: { ...attempt.payload, timezone: "wrong/zone" } }, now), true)
  assert.equal(isPracticeDue({ ...attempt, payload: { ...attempt.payload, followup: false } }, now), false)
  assert.equal(isPracticeDue({ ...attempt, payload: { type: "tiempo" } }, now), false)
  assert.equal(isPracticeDue({ ...attempt, created_at: "bad" }, now), false)
  assert.equal(isPracticeDue({ ...attempt, created_at: "2026-03-10T00:00:00Z" }, now), false)
  assert.equal(isPracticeDue({ ...attempt, payload: { type: "invalid" } }, now), false)
  assert.equal(isPracticeDue(reviewed("Prefiero pasar"), now), false)
})

test("garden counts trying even when it was difficult, and keeps each skill separate", () => {
  const records = [attempt, reviewed("Prefiero pasar"), reviewed("No se dio la ocasión"), reviewed("Me costó"),
    reviewed("Pude probarlo"), { ...attempt, payload: { type: "pausa" } }]
  assert.deepEqual(practiceProgress(records, "tiempo"), { attempts: 5, tried: 2 })
  assert.deepEqual(practiceProgress(records, "pausa"), { attempts: 1, tried: 0 })
  assert.deepEqual(practiceProgress(records, "apoyo"), { attempts: 0, tried: 0 })
})
