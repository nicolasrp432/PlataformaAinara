import { test } from "node:test"
import assert from "node:assert/strict"
import { challenges, gardenLinks, gardenSummary, recentSkillProgress, skillStep } from "../lib/garden.ts"
import { skillKeys, reviewChoices } from "../lib/practice.ts"

const sample = (date: string, review?: string) => ({
  created_at: date,
  payload: { type: "tiempo", intention: "Darme un minuto", review, feeling: "Mal", clarity: "Todavía no" },
})
const one = sample("2026-03-08T00:13:00Z")
const summary = (records: ReturnType<typeof sample>[]) => recentSkillProgress("tiempo", records, reviewChoices, "UTC")

test("days are distinct UTC dates, irrespective of sequence, mood and reply content", () => {
  const now = sample("2026-03-07T21:40:00-03:00", "Me costó")
  const earlier = sample("2026-03-06T15:22:00Z", "Prefiero pasar")
  const row = summary([now, one, earlier, sample("broken")])
  assert.deepEqual(row, {
    skill: "tiempo", attempts: 3, tried: 1, reviewed: 2, practice_days: 2,
    last_attempt: "2026-03-08T00:40:00.000Z",
  })
  assert.equal(gardenSummary([row]).blooming, 1)
  assert.equal(gardenSummary([row]).badges[3].earned, false)
  const later = sample("2026-10-10T00:13:00Z", "No se dio la ocasión")
  assert.equal(gardenSummary([summary([one, later, earlier])]).badges[3].earned, true)
})

test("skips, opt-outs, invalid reviews and surrounding practice types do not count as real attempts", () => {
  const result = recentSkillProgress("tiempo", [
    sample(one.created_at, "No se dio la ocasión"), sample(one.created_at, "Prefiero pasar"),
    sample(one.created_at, "Me encanta"), { ...one, payload: { ...one.payload, type: "apoyo" } },
    { ...one, payload: { ...one.payload, intention: "   " } },
    { ...one, payload: { ...one.payload, followup: false } },
  ], reviewChoices, "UTC")
  assert.equal(result.attempts, 4)
  assert.equal(result.reviewed, 2)
  assert.equal(result.tried, 0)
  assert.deepEqual(gardenSummary([result]).badges.map(b => b.earned), [true, false, false, false])
  assert.equal(gardenSummary([{...result, attempts: 200}]).badges[2].earned, false)
  assert.equal(gardenSummary([result, {...result, skill: "apoyo"}]).badges[2].earned, true)
})

test("the skill's next step gives precedence to due and pending reviews", () => {
  const row = summary([one])
  assert.equal(skillStep(summary([]), false, false), "start")
  assert.equal(skillStep(row, true, true), "review")
  assert.equal(skillStep(row, false, true), "tomorrow")
  assert.equal(skillStep(row, false, false), "try")
  assert.equal(skillStep({ ...row, tried: 1 }, false, false), "return")
  assert.equal(skillStep({ ...row, tried: 1, practice_days: 3 }, false, false), "extend")
})

test("every challenge has a private route and only the skill travels to the community", () => {
  for (const type of skillKeys) {
    const links = gardenLinks(type)
    assert.ok(challenges[type].trim())
    assert.equal(links.community, "/taberna?habilidad=" + type)
    assert.equal(links.journey, "/itinerario?habilidad=" + type)
    assert.equal(links.challenge, "/practicar?tipo=" + type + "&reto=1")
    assert.equal(links.review, "/practicar?tipo=seguimiento&habilidad=" + type)
  }
})
