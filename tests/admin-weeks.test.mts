import assert from "node:assert/strict"
import test from "node:test"
import { weekWindows } from "../lib/admin-weeks.ts"

test("las semanas del panel son contiguas, de siete días y acaban ahora", () => {
  const now = new Date("2026-12-23T10:00:00.000Z")
  const weeks = weekWindows(now)
  assert.equal(weeks.length, 8)
  assert.equal(weeks.at(-1)?.to, now.toISOString())
  weeks.forEach((week, index) => {
    assert.equal(Date.parse(week.to) - Date.parse(week.from), 7 * 864e5)
    if (index) assert.equal(week.from, weeks[index - 1].to)
  })
})
