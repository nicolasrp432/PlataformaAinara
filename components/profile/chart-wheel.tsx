import { aspectNames, type Selection } from "./chart-exploration"
import type { NatalChartRecord } from "@/types"

// Trazos del prototipo de Mitra, ordenados desde Aries (0°).
const glyphs = [
  'M12 21C12 -5 -5 5 5 11M12 21C12 -5 29 5 19 11',
  'M5 15a7 7 0 1 0 14 0a7 7 0 1 0 -14 0 M2 3Q12 14 22 3',
  'M4 3Q12 6 20 3 M4 21Q12 18 20 21 M8 5V19 M16 5V19',
  'M2 11Q10 0 22 7 M2 11A4 4 0 1 0 10 11A4 4 0 1 0 2 11M22 13Q14 24 2 17 M22 13A4 4 0 1 0 14 13A4 4 0 1 0 22 13',
  'M3 16A4 4 0 1 0 11 16A4 4 0 1 0 3 16 M10 13C0 -2 23 1 17 13Q12 23 22 18',
  'M2 5Q6 2 6 9V17 M6 9Q11 0 11 8V17 M11 8Q16 0 16 9V15Q16 21 22 21 M12 21Q25 12 20 9Q17 8 16 11',
  'M2 19H22 M2 15H8 C1 4 23 4 16 15 H22',
  'M2 6Q5 3 6 8V18 M6 8Q10 1 11 8V18 M11 8Q16 1 16 8V16Q16 21 22 17 M18 16L22 17 21 21',
  'M4 20L20 4 M10 4H20V14 M5 10L14 19',
  'M1 7Q5 1 7 11L9 19Q12 4 16 5Q19 5 15 14C14 23 25 19 21 14C17 9 10 21 7 21',
  'M1 11L6 6 9 10 14 6 17 10 22 5M1 18L6 13 9 17 14 13 17 17 22 12',
  'M5 3Q13 12 5 21 M19 3Q11 12 19 21 M3 12H21',
]

const ink = ["#ffa38e", "#a9e3b2", "#ffe192", "#a6ceff"]

export function ChartWheel({ chart, selected }: { chart: NatalChartRecord; selected: Selection }) {
  const offset = (chart.birth_time && chart.ascendant?.absoluteDegree) || 0
  function at(longitude: number, radius: number) {
    const angle = (longitude - offset) * Math.PI / 180
    return { x: 180 - radius * Math.cos(angle), y: 180 + radius * Math.sin(angle) }
  }
  const positions = new Map(chart.planets.map(p => [p.name, at(p.absoluteDegree, 101)]))
  const highlights = selected.degrees.map(degree => at(degree, selected.cusp ? 125 : 101))

  return (
    <svg viewBox="0 0 360 360" className="block w-full" aria-hidden="true">
      <g fill="none" stroke="#ffe0a6">
        {[170, 164, 125, 101, 82].map(r => <circle key={r} cx="180" cy="180" r={r} opacity={r === 164 ? 0.9 : 0.45} />)}
        {Array.from({ length: 72 }, (_, i) => {
          const a = at(i * 5, i % 6 === 0 ? 125 : 160)
          const b = at(i * 5, 164)
          return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} opacity=".55" />
        })}
        {glyphs.map((d, i) => {
          const { x, y } = at(i * 30 + 15, 144)
          return <path key={i} d={d} transform={`translate(${x} ${y}) scale(.92) translate(-12 -12)`}
            stroke={ink[i % 4]} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        })}
        {chart.birth_time && chart.houses?.map(house => {
          const { x, y } = at(house.absoluteDegree, 125)
          return <line key={house.houseNumber} x1="180" y1="180" x2={x} y2={y} opacity={house.houseNumber === 1 ? 1 : .35} />
        })}
        {chart.aspects?.map((aspect, i) => {
          const a = positions.get(aspect.planet1)
          const b = positions.get(aspect.planet2)
          if (!a || !b) return null
          return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeOpacity=".6"
            stroke={["Square", "Opposition"].includes(aspect.type) ? "#ff9685" : "#93cff9"} />
        })}
      </g>
      {chart.planets.map((planet, i) => {
        const { x, y } = at(planet.absoluteDegree, 101)
        return <circle key={i} cx={x} cy={y} r={4.5} fill="#f3edff" stroke="#1b2b48" />
      })}
      {selected.cusp && highlights[0] && <line x1="180" y1="180" x2={highlights[0].x} y2={highlights[0].y} stroke="#f6d25c" strokeWidth="3" />}
      {highlights.length === 2 && <line x1={highlights[0].x} y1={highlights[0].y} x2={highlights[1].x} y2={highlights[1].y} stroke="#f6d25c" strokeWidth="3" />}
      {highlights.map((highlight, i) => <g key={i}>
        <circle cx={highlight.x} cy={highlight.y} r="11" stroke="#f6d25c" strokeWidth="2" fill="#1b2b48" />
        <circle cx={highlight.x} cy={highlight.y} r="6" fill="#f6d25c" />
      </g>)}
    </svg>
  )
}

export function ChartDetails({ chart }: { chart: NatalChartRecord }) {
  return (
    <div className="grid gap-3 text-sm sm:grid-cols-2">
      {chart.birth_time && chart.houses?.length > 0 && (
        <details>
          <summary className="cursor-pointer py-3 font-semibold">Casas ({chart.houses.length})</summary>
          <ul className="space-y-1">
            {chart.houses.map(house => <li key={house.houseNumber}>Casa {house.houseNumber} · {house.sign} {house.degree}°</li>)}
          </ul>
        </details>
      )}
      {chart.aspects?.length > 0 && (
        <details>
          <summary className="cursor-pointer py-3 font-semibold">Aspectos ({chart.aspects.length})</summary>
          <ul className="space-y-1">
            {chart.aspects.map((a, i) => <li key={i}>{a.planet1} y {a.planet2} · {aspectNames[a.type]} · Orbe {a.orb}°</li>)}
          </ul>
        </details>
      )}
    </div>
  )
}
