import assert from "node:assert/strict"
import { test } from "node:test"
import { practiceDaysLabel, practiceMonth, practiceWindowStart } from "../lib/practice-days.ts"

const now = new Date("2026-12-23T10:00:00Z")

test("cuenta días distintos del mes aunque haya huecos y varias prácticas al día", () => {
  const month = practiceMonth(
    ["2026-12-02", "2026-12-02T08:00:00+00:00", "2026-12-02T20:00:00Z", "2026-12-10", "2026-12-23T09:59:00Z", "2026-11-30", "2026-11-04"],
    now
  )
  assert.equal(month.days, 3)
  assert.equal(month.doneToday, true)
  assert.equal(month.month, "diciembre")
  assert.deepEqual(month.previous, { month: "noviembre", days: 2 })
  assert.equal(month.marks.length, 31)
  assert.deepEqual([month.marks[0], month.marks[1], month.marks[22], month.marks[23]], ["open", "done", "done", "future"])
})

test("faltar un día no reduce la cuenta", () => {
  const dates = ["2026-12-01", "2026-12-02", "2026-12-03"]
  const before = practiceMonth(dates, new Date("2026-12-03T12:00:00Z"))
  const after = practiceMonth(dates, new Date("2026-12-20T12:00:00Z"))
  assert.equal(before.days, 3)
  assert.equal(after.days, 3)
  assert.equal(after.marks[19], "today")
})

test("en enero el mes anterior es diciembre y las horas se leen en UTC", () => {
  const january = new Date("2027-01-01T00:30:00Z")
  assert.equal(practiceWindowStart(january).toISOString(), "2026-12-01T00:00:00.000Z")
  const month = practiceMonth(["2027-01-01T00:10:00+01:00", "2026-12-15"], january)
  assert.equal(month.days, 0)
  assert.deepEqual(month.previous, { month: "diciembre", days: 2 })
})

test("singular y plural", () => {
  assert.equal(practiceDaysLabel(1), "1 día de práctica")
  assert.equal(practiceDaysLabel(9), "9 días de práctica")
})
