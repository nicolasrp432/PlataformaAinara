import assert from "node:assert/strict"
import test from "node:test"
import type { NatalChartRecord } from "../types/index.ts"
import { explore, hasBirthTime } from "../components/profile/chart-exploration.ts"
import { practicePath, questionMoment, themes, type Theme } from "../components/profile/map-content.ts"
import { privatePayload } from "../lib/emotional/records.ts"

const chart: NatalChartRecord = {
  id: "carta", user_id: "cuenta", created_at: "", updated_at: "", calculated_at: "",
  birth_time: "00:00", birth_date: "1998-02-19", birth_city: "Ciudad ficticia", birth_country: null,
  latitude: null, longitude: null, timezone: null,
  planets: [
    { name: "Sol", sign: "Aries", absoluteDegree: 0, degree: 0, minutes: 0, house: 1, retrograde: false },
    { name: "Luna", sign: "Cáncer", absoluteDegree: 90, degree: 0, minutes: 0, house: 4, retrograde: false },
    { name: "Venus", sign: "Tauro", absoluteDegree: 32, degree: 2, minutes: 0, house: 2, retrograde: true },
  ],
  houses: [
    { houseNumber: 1, sign: "Aries", absoluteDegree: 0, degree: 0 },
    { houseNumber: 12, sign: "Piscis", absoluteDegree: 332.25, degree: 2.25 },
  ],
  aspects: [{ planet1: "Sol", planet2: "Luna", type: "Square", angle: 90, orb: 0 }],
  ascendant: { name: "Ascendente", sign: "Aries", absoluteDegree: 0, degree: 0, minutes: 0 },
  midheaven: null,
}

test("sin hora válida solo hay preguntas sin posiciones, incluso si hay ángulos almacenados", () => {
  for (const time of ["", "24:00", "12:61", "0:00", "no sé"]) {
    assert.equal(hasBirthTime(time), false)
    const groups = explore({ ...chart, birth_time: time })
    assert.deepEqual(groups, explore(null))
    assert.deepEqual(groups.Símbolos.map(point => point.title), ["Sol", "Luna"])
    assert.ok(groups.Símbolos.every(point => point.degrees.length === 0))
    assert.deepEqual([groups.Casas, groups.Planetas, groups.Aspectos], [[], [], []])
  }
  assert.ok(hasBirthTime("00:00"))
  assert.ok(hasBirthTime("23:59:59"))
})

test("el explorador conserva los grados cero y decimales, las casas vacías y los aspectos", () => {
  const groups = explore(chart)
  assert.deepEqual(groups.Símbolos.map(item => item.theme), ["Sol", "Luna", "Ascendente"])
  assert.deepEqual(groups.Planetas[0].degrees, [0])
  assert.match(groups.Planetas[2].detail, /Retrógrado/)
  assert.match(groups.Casas[0].detail, /Sol/)
  assert.deepEqual(groups.Casas[1].degrees, [332.25])
  assert.match(groups.Casas[1].detail, /2.25° · Sin planetas/)
  assert.equal(groups.Casas[1].theme, "casa12")
  assert.equal(groups.Aspectos[0].title, "Sol y Luna · Cuadratura")
  assert.deepEqual(groups.Aspectos[0].degrees, [0, 90])
  assert.equal(groups.Aspectos[0].detail, "Ángulo 90° · Orbe 0°")
})

test("un aspecto con una posición ausente conserva la descripción y no dibuja extremos inventados", () => {
  const groups = explore({ ...chart, planets: chart.planets.slice(0, 1), ascendant: null })
  assert.deepEqual(groups.Símbolos.map(row => row.theme), ["Sol"])
  assert.deepEqual(groups.Aspectos[0].degrees, [])
  assert.match(groups.Aspectos[0].detail, /Sin ambas posiciones/)
})

test("las rutas y el diario solo usan temas editoriales, incluso con nombres inesperados del proveedor", () => {
  const groups = explore({ ...chart, planets: [{ ...chart.planets[0], name: "__proto__" }] })
  assert.equal(groups.Planetas[0].theme, "Otro")
  const routes = new Set()
  for (const theme of Object.keys(themes) as Theme[]) {
    const payload = questionMoment(theme)
    assert.ok(privatePayload.safeParse(payload).success)
    assert.deepEqual(payload, { word: "Reflexión", note: themes[theme].question, context: "Diario" })
    assert.doesNotMatch(payload.note, /Ciudad ficticia|1998-02-19|00:00|__proto__|ascendente|carta natal/i)
    const href = practicePath(theme)
    assert.match(href, /^\/itinerario\?habilidad=(tiempo|pausa|apoyo|celebrar)$/)
    routes.add(href)
  }
  assert.equal(routes.size, 4)
})
