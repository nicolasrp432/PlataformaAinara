import test from "node:test"
import assert from "node:assert/strict"
import { planFrom, chooseLesson, nextStep, goalBySkill, rehearsal } from "../lib/itinerary.ts"
import { getRouteAccess, tierMeetsRoute } from "../lib/access.ts"

test("Recupera intenciones antiguas, ignora otros datos y exige sesión", () => {
  for (const [skill, text] of Object.entries(goalBySkill)) {
    assert.equal(planFrom({ text }).skill, skill)
    assert.equal(Object.keys(rehearsal[skill as keyof typeof rehearsal]).length, 3)
  }
  assert.deepEqual(planFrom({ text: "Tiempo", pace: {}, setting: "__proto__" }), {
    skill: undefined,
    pace: "breve",
    setting: "personal",
  })
  assert.deepEqual(planFrom({ text: "Pedir apoyo", pace: "profundo", setting: "vinculos" }), {
    skill: "apoyo",
    pace: "profundo",
    setting: "vinculos",
  })
  assert.equal(getRouteAccess("/itinerario"), "authenticated")
  assert.ok(tierMeetsRoute("free", getRouteAccess("/itinerario")))
  assert.ok(!tierMeetsRoute("free", getRouteAccess("/taberna")))
})
test("Propone un siguiente paso con opción de pasar, sin puntuar el estado de ánimo", () => {
  const done = { attempts: 2, tried: 1, due: false, pending: false }
  assert.equal(nextStep(done, "profundo").kind, "challenge")
  assert.equal(nextStep(done, "breve").kind, "practice")
  assert.equal(nextStep({ ...done, lastFeedback: "No me sirvió" }, "profundo").kind, "practice")
  assert.equal(nextStep({ ...done, lastReview: "Me costó" }, "profundo").kind, "practice")
  assert.equal(
    nextStep({ ...done, lastReview: "No se dio la ocasión" }, "profundo").kind,
    "practice"
  )
  assert.equal(nextStep({ ...done, pending: true }, "profundo").kind, "wait")
  assert.equal(nextStep({ ...done, pending: true, due: true }, "profundo").kind, "review")
})
test("Evita inventar una clase pertinente y prioriza temas explícitos y clases en curso", () => {
  const a = {
    courseId: "1",
    course: "Atención plena",
    slug: "atencion",
    title: "Cómo empezar",
    enrolled: true,
    started: true,
    id: "1",
    seconds: 80,
  }
  const b = { ...a, id: "2", title: "Pausa consciente", started: false }
  assert.equal(chooseLesson("pausa", [a, b])?.id, "2")
  assert.equal(chooseLesson("pausa", [b, { ...b, id: "3", started: true }])?.id, "3")
  assert.equal(chooseLesson("apoyo", [a, b]), null)
  assert.equal(chooseLesson("tiempo", [{ ...a, title: "Aprender a poner límites" }])?.id, "1")
  assert.equal(chooseLesson("celebrar", []), null)
})
