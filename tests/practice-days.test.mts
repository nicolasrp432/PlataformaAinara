import assert from "node:assert/strict"
import { test } from "node:test"
import { practiceDaysLabel, practiceMonth, practiceWindowStart } from "../lib/practice-days.ts"

const today = "2026-12-23"

test("cuenta días distintos del mes aunque haya huecos y varias prácticas al día", () => {
  const month = practiceMonth(
    ["2026-12-02", "2026-12-02T08:00:00+00:00", "2026-12-02T20:00:00Z", "2026-12-10", "2026-12-23T09:59:00Z", "2026-11-30", "2026-11-04"],
    today,
    "UTC"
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
  const before = practiceMonth(dates, "2026-12-03", "UTC")
  const after = practiceMonth(dates, "2026-12-20", "UTC")
  assert.equal(before.days, 3)
  assert.equal(after.days, 3)
  assert.equal(after.marks[19], "today")
})

test("en enero el mes anterior es diciembre y las horas se leen en la zona de la persona", () => {
  assert.equal(practiceWindowStart("2027-01-01"), "2026-12-01")
  const dates = ["2027-01-01T00:10:00+01:00", "2026-12-15"]
  const utc = practiceMonth(dates, "2027-01-01", "UTC")
  assert.deepEqual([utc.days, utc.previous.days], [0, 2])
  const madrid = practiceMonth(dates, "2027-01-01", "Europe/Madrid")
  assert.deepEqual([madrid.days, madrid.previous.days, madrid.doneToday], [1, 1, true])
})

test("singular y plural", () => {
  assert.equal(practiceDaysLabel(1), "1 día de práctica")
  assert.equal(practiceDaysLabel(9), "9 días de práctica")
})
