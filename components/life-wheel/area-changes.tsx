import { AREA_SHORT, LIFE_AREAS, scoreChange, type LifeAreaKey, type LifeWheelInput } from "@/lib/life-wheel"
import { cn } from "@/lib/utils"
import { AreaIcon } from "./area-icon"

/** De dónde vienes y dónde estás en cada área, ordenado por lo que más se ha movido. */
export function AreaChanges({
  before,
  now,
  focus,
}: {
  before: LifeWheelInput["scores"]
  now: LifeWheelInput["scores"]
  focus?: LifeAreaKey
}) {
  const areas = [...LIFE_AREAS].sort(
    (a, b) => Math.abs(now[b.key] - before[b.key]) - Math.abs(now[a.key] - before[a.key]),
  )
  const left = (score: number) => `${((score - 1) / 9) * 100}%`
  return (
    <ul className="space-y-1">
      {areas.map((area) => {
        const from = before[area.key]
        const to = now[area.key]
        const change = to - from
        return (
          <li
            key={area.key}
            className={cn("grid min-h-11 grid-cols-[1.25rem_5.4rem_1fr_2.5rem] items-center gap-2.5 rounded-sm px-2 text-sm", focus === area.key && "bg-secondary")}
          >
            <span style={{ color: area.color }}><AreaIcon area={area.key} size={18} /></span>
            <span className="truncate font-medium text-forest">{AREA_SHORT[area.key]}</span>
            <span aria-hidden className="relative mx-2 h-1.5 rounded-full bg-muted">
              <span
                className="absolute inset-y-0 rounded-full"
                style={{
                  left: left(Math.min(from, to)),
                  width: `${(Math.abs(change) / 9) * 100}%`,
                  backgroundColor: area.tint,
                }}
              />
              {change !== 0 && (
                <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#8A8272] bg-card" style={{ left: left(from) }} />
              )}
              <span className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card" style={{ left: left(to), backgroundColor: area.color }} />
            </span>
            <span className={cn("text-right font-semibold tabular-nums", change > 0 ? "text-success-strong" : "text-muted-foreground")} aria-hidden>
              {change > 0 ? `+${change}` : change < 0 ? `−${-change}` : "="}
            </span>
            <span className="sr-only">
              {area.label}: de {from} a {to}. {scoreChange(to, from)}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
