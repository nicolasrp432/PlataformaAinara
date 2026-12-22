import type { NatalChartRecord } from "@/types"
import type { Theme } from "./map-content"

export const aspectNames = {
  Conjunction: "Conjunción",
  Square: "Cuadratura",
  Opposition: "Oposición",
  Sextile: "Sextil",
  Trine: "Trígono",
}

const planets = ["Sol", "Luna", "Mercurio", "Venus", "Marte", "Júpiter", "Saturno", "Urano", "Neptuno", "Plutón"] as const
const houses = ["casa1", "casa2", "casa3", "casa4", "casa5", "casa6", "casa7", "casa8", "casa9", "casa10", "casa11", "casa12"] as const

export type Selection = {
  theme: Theme
  title: string
  detail: string
  degrees: number[]
  cusp?: boolean
}

export const explanation = {
  Símbolos: "Elige un símbolo como punto de partida para reflexionar.",
  Planetas: "Las posiciones muestran el signo y los grados de cada cuerpo. «Retrógrado» indica movimiento aparente en sentido inverso.",
  Casas: "Cada casa es un sector de la rueda. La cúspide marca dónde empieza. Puedes ver qué planetas aparecen en ese sector.",
  Aspectos: "Son ángulos entre dos posiciones. El orbe indica cuánto se aleja el ángulo del valor exacto del aspecto.",
}
export type Group = keyof typeof explanation

export function hasBirthTime(time: string | null | undefined) {
  return typeof time === "string" && /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(time)
}

export function explore(chart: NatalChartRecord | null): Record<Group, Selection[]> {
  const groups: Record<Group, Selection[]> = { Símbolos: [], Planetas: [], Casas: [], Aspectos: [] }
  if (!chart || !hasBirthTime(chart.birth_time)) {
    groups.Símbolos = [
      { theme: "Sol", title: "Sol", detail: "", degrees: [] },
      { theme: "Luna", title: "Luna", detail: "", degrees: [] },
    ]
    return groups
  }

  const longitudes = new Map<string, number>()
  for (const point of chart.planets ?? []) {
    longitudes.set(point.name, point.absoluteDegree)
    const theme = planets.find(name => name === point.name) ?? "Otro"
    const item: Selection = {
      title: `${point.name} · ${point.sign}`,
      detail: `${point.degree}° ${point.minutes}′ · Casa ${point.house}${point.retrograde ? " · Retrógrado" : ""}`,
      theme, degrees: [point.absoluteDegree],
    }
    groups.Planetas.push(item)
  }
  for (const key of ["Sol", "Luna"]) {
    const symbol = groups.Planetas.find(item => item.theme === key)
    if (symbol) groups.Símbolos.push(symbol)
  }
  const asc = chart.ascendant
  if (asc) {
    longitudes.set(asc.name, asc.absoluteDegree)
    groups.Símbolos.push({
      theme: "Ascendente", title: `Ascendente · ${asc.sign}`,
      detail: `${asc.degree}° ${asc.minutes}′`, degrees: [asc.absoluteDegree],
    })
  }
  if (chart.midheaven) longitudes.set(chart.midheaven.name, chart.midheaven.absoluteDegree)

  for (const house of chart.houses ?? []) {
    const theme = houses[house.houseNumber - 1]
    if (!theme) continue
    const occupants = chart.planets?.filter(p => p.house === house.houseNumber).map(p => p.name)
    groups.Casas.push({
      title: `Casa ${house.houseNumber} · ${house.sign}`,
      detail: `Cúspide ${house.degree}° · ${occupants?.join(", ") || "Sin planetas registrados"}`,
      theme, degrees: [house.absoluteDegree], cusp: true,
    })
  }
  for (const a of chart.aspects ?? []) {
    if (!Object.hasOwn(aspectNames, a.type)) continue
    const from = longitudes.get(a.planet1)
    const to = longitudes.get(a.planet2)
    const degrees = from === undefined || to === undefined ? [] : [from, to]
    groups.Aspectos.push({
      title: `${a.planet1} y ${a.planet2} · ${aspectNames[a.type]}`,
      detail: `Ángulo ${a.angle}° · Orbe ${a.orb}°${degrees.length ? "" : " · Sin ambas posiciones para el dibujo"}`,
      theme: a.type, degrees,
    })
  }
  return groups
}
