import { AREA_SHORT, LIFE_AREAS, wheelAverage, type LifeAreaKey, type LifeWheelInput } from "@/lib/life-wheel"
import { AREA_ICONS } from "./area-icon"

const CX = 210
const CY = 214
const HUB = 38
const RIM = 134
const FOREST = "#193F38"

const radius = (score: number) => HUB + 4 + (RIM - HUB - 4) * (score / 10)
const at = (angle: number, r: number) => [CX + Math.cos(angle) * r, CY + Math.sin(angle) * r] as const
const n = (value: number) => value.toFixed(1)
const middle = (index: number) => (index * Math.PI) / 4 - Math.PI / 2

/** Pétalo entre dos radios, con la misma separación en píxeles dentro y fuera. */
function petal(index: number, inner: number, outer: number, gap = 5) {
  const from = middle(index - 0.5)
  const to = middle(index + 0.5)
  const [x1, y1] = at(from + gap / inner, inner)
  const [x2, y2] = at(from + gap / outer, outer)
  const [x3, y3] = at(to - gap / outer, outer)
  const [x4, y4] = at(to - gap / inner, inner)
  return `M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}A${n(outer)} ${n(outer)} 0 0 1 ${n(x3)} ${n(y3)}L${n(x4)} ${n(y4)}A${n(inner)} ${n(inner)} 0 0 0 ${n(x1)} ${n(y1)}Z`
}

/** Marca de la valoración anterior: un arco fino sobre el pétalo. */
function mark(index: number, r: number) {
  const [x1, y1] = at(middle(index - 0.5) + 7 / r, r)
  const [x2, y2] = at(middle(index + 0.5) - 7 / r, r)
  return `M${n(x1)} ${n(y1)}A${n(r)} ${n(r)} 0 0 1 ${n(x2)} ${n(y2)}`
}

export function WheelChart({
  scores,
  previous,
  rated,
  active,
  onSelect,
  labels = true,
  exportMode = false,
  className = "",
}: {
  scores: LifeWheelInput["scores"]
  previous?: LifeWheelInput["scores"]
  rated?: LifeAreaKey[]
  active?: LifeAreaKey
  /** Atajo táctil. Quien la use debe ofrecer también botones accesibles. */
  onSelect?: (key: LifeAreaKey) => void
  labels?: boolean
  exportMode?: boolean
  className?: string
}) {
  const isRated = (key: LifeAreaKey) => !rated || rated.includes(key)
  const done = LIFE_AREAS.filter((area) => isRated(area.key)).length
  const complete = done === LIFE_AREAS.length
  const muted = exportMode ? "#625C52" : "#535D59"
  return (
    <svg
      viewBox={labels ? "0 0 420 428" : `${CX - RIM - 8} ${CY - RIM - 8} ${(RIM + 8) * 2} ${(RIM + 8) * 2}`}
      role="img"
      aria-label="Gráfica de la rueda de la vida"
      className={`wheel-chart${exportMode ? " wheel-chart-export" : ""} ${className}`}
      style={exportMode ? { color: "#29251E", fontFamily: "Arial, sans-serif" } : undefined}
    >
      <title>Tu satisfacción en ocho áreas, del centro (0) al exterior (10)</title>
      <desc>
        {LIFE_AREAS.map(
          (area) => `${area.label}: ${isRated(area.key) ? `${scores[area.key]} de 10` : "por valorar"}`,
        ).join(". ")}
        {previous ? ". El arco oscuro de cada pétalo marca la evaluación de referencia." : ""}
      </desc>
      {LIFE_AREAS.map((area, index) => {
        const score = scores[area.key]
        const shown = isRated(area.key)
        const r = radius(score)
        const inside = score >= 4
        const [sx, sy] = at(middle(index), inside ? r - 17 : r + 15)
        const [lx, ly] = at(middle(index), 176)
        const Icon = AREA_ICONS[area.key]
        const current = active === area.key
        return (
          <g
            key={area.key}
            onClick={onSelect ? () => onSelect(area.key) : undefined}
            className={onSelect ? "cursor-pointer" : undefined}
          >
            <path
              d={petal(index, HUB + 4, RIM)}
              fill={area.tint}
              stroke={area.tint}
              strokeWidth="6"
              strokeLinejoin="round"
              opacity={current ? 0.34 : 0.17}
            />
            {shown && (
              <path
                d={petal(index, HUB + 4, r)}
                fill={area.tint}
                stroke={area.tint}
                strokeWidth="6"
                strokeLinejoin="round"
                className={exportMode ? undefined : "wheel-petal"}
                style={exportMode ? undefined : { animationDelay: `${index * 45}ms` }}
              />
            )}
            {previous && (
              <path
                d={mark(index, radius(previous[area.key]))}
                fill="none"
                stroke={FOREST}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeDasharray="1 6"
              />
            )}
            {current && (
              <path
                d={petal(index, HUB + 4, RIM, 2)}
                fill="none"
                stroke={FOREST}
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
            )}
            {shown && (
              <text
                x={n(sx)}
                y={n(sy + 6)}
                textAnchor="middle"
                fontSize="17"
                fontWeight="700"
                fill={exportMode ? "#29251E" : FOREST}
                stroke={inside ? area.tint : "#FFFDF9"}
                strokeWidth="5"
                strokeLinejoin="round"
                paintOrder="stroke"
              >
                {score}
              </text>
            )}
            {labels && (
              <>
                {onSelect && <circle cx={n(lx)} cy={n(ly)} r="30" fill="transparent" />}
                <Icon
                  x={n(lx - 10)}
                  y={n(ly - 20)}
                  width={20}
                  height={20}
                  color={area.color}
                  strokeWidth={1.9}
                  aria-hidden
                />
                <text
                  x={n(lx)}
                  y={n(ly + 15)}
                  textAnchor="middle"
                  fontSize="14"
                  fontWeight={current ? 700 : 600}
                  fill={exportMode ? "#29251E" : FOREST}
                >
                  {AREA_SHORT[area.key]}
                </text>
              </>
            )}
          </g>
        )
      })}
      <circle cx={CX} cy={CY} r={HUB - 3} fill="#FFFDF9" stroke="#E4E1D6" />
      <text
        x={CX}
        y={CY + 5}
        textAnchor="middle"
        fontSize="25"
        fontWeight="500"
        fill={exportMode ? "#29251E" : FOREST}
        style={exportMode ? undefined : { fontFamily: "var(--font-display)" }}
      >
        {complete ? wheelAverage(scores).toFixed(1).replace(".", ",") : `${done}/8`}
      </text>
      <text x={CX} y={CY + 21} textAnchor="middle" fontSize="11.5" fill={muted}>
        {complete ? "de media" : "áreas"}
      </text>
    </svg>
  )
}
