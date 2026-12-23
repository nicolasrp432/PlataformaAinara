"use client"

import { useState } from "react"
import { ArrowRight } from "lucide-react"
import Link from "next/link"
import { LIFE_AREAS, scoreChange, type LifeAreaKey, type LifeWheelEntry } from "@/lib/life-wheel"
import { wheelGoalHref, wheelSteps } from "@/lib/wheel-steps"
import { AreaIcon } from "./area-icon"

// Outside the printable report. Choosing another area never edits the saved assessment.
export function WheelNextStep({
  entry,
  baseline,
  area: controlled,
  onArea,
}: {
  entry: LifeWheelEntry
  baseline: LifeWheelEntry | null
  /** Con estos dos, los pétalos de la rueda y este selector van a la vez. */
  area?: LifeAreaKey
  onArea?: (area: LifeAreaKey) => void
}) {
  const [own, setOwn] = useState<LifeAreaKey>(entry.focus)
  const area = controlled ?? own
  const selected = LIFE_AREAS.find((item) => item.key === area)!
  const plan = wheelSteps[area]
  const isFocus = area === entry.focus
  return (
    <section
      aria-labelledby="wheel-next-step"
      className="ainara-panel space-y-5 text-forest [overflow-wrap:anywhere] print:hidden"
    >
      <div className="flex items-center gap-3.5" aria-live="polite">
        <span
          className="grid size-14 shrink-0 place-items-center rounded-full"
          style={{ backgroundColor: selected.tint + "59", color: selected.color }}
        >
          <AreaIcon area={area} size={26} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="wheel-next-step" className="font-display text-2xl font-medium leading-tight">
            {selected.label}
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {isFocus ? "Tu foco de esta semana" : "Fuera de tu foco actual"}
            {baseline && baseline.id !== entry.id && ` · ${scoreChange(entry.scores[area], baseline.scores[area])} desde el inicio`}
          </p>
        </div>
        <p className="shrink-0 font-display text-4xl font-medium tabular-nums">
          {entry.scores[area]}
          <span className="font-sans text-sm text-muted-foreground">/10</span>
        </p>
      </div>
      <div className="space-y-2 rounded-lg bg-forest-soft p-4" aria-live="polite">
        <p className="text-sm font-semibold">{isFocus ? "Mi paso guardado" : "Una idea para empezar"}</p>
        <p className="whitespace-pre-wrap text-lg leading-snug">{isFocus ? entry.intention : plan.step}</p>
        <p className="text-sm text-muted-foreground">Si hoy no puedes: {plan.tiny.charAt(0).toLowerCase() + plan.tiny.slice(1)}</p>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <a
          href={wheelGoalHref(area)}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-center font-semibold text-primary-foreground transition-colors hover:bg-accent sm:w-auto"
        >
          Convertirlo en objetivo <ArrowRight className="shrink-0" size={17} aria-hidden />
        </a>
        <Link href={plan.href} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline-offset-4 hover:underline">
          {plan.tool} <ArrowRight size={16} aria-hidden />
        </Link>
      </div>
      <label className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-hairline pt-4 text-sm text-muted-foreground">
        Ver otra área
        <select
          value={area}
          onChange={(e) => (onArea ?? setOwn)(e.target.value as LifeAreaKey)}
          className="min-h-11 min-w-0 flex-1 rounded-full border border-hairline bg-card px-4 text-base text-forest"
        >
          {LIFE_AREAS.map((item) => (
            <option key={item.key} value={item.key}>
              {item.label}{item.key === entry.focus ? " · Foco" : ""}
            </option>
          ))}
        </select>
      </label>
    </section>
  )
}
