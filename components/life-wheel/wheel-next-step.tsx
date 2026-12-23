"use client"

import { useState } from "react"
import { ArrowRight, LockKeyhole } from "lucide-react"
import Link from "next/link"
import { LIFE_AREAS, type LifeAreaKey, type LifeWheelEntry } from "@/lib/life-wheel"
import { wheelGoalHref, wheelSteps } from "@/lib/wheel-steps"
import { AreaIcon } from "./area-icon"

// Outside the printable report. Choosing another area never edits the saved assessment.
export function WheelNextStep({
  entry,
  baseline,
}: {
  entry: LifeWheelEntry
  baseline: LifeWheelEntry | null
}) {
  const [area, setArea] = useState<LifeAreaKey>(entry.focus)
  const selected = LIFE_AREAS.find((item) => item.key === area)!
  const plan = wheelSteps[area]
  return (
    <section
      aria-labelledby="wheel-next-step"
      className="space-y-4 rounded-3xl bg-[#dfeee0] p-4 text-forest [overflow-wrap:anywhere] sm:p-6 print:hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="wheel-next-step" className="font-display text-2xl sm:text-3xl">
          De mi rueda a mi semana
        </h2>
        <span className="inline-flex items-center gap-1 text-sm font-semibold">
          <LockKeyhole size={15} aria-hidden /> Solo tú
        </span>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <label className="block text-sm font-semibold">
            Área para mi objetivo
            <select
              value={area}
              onChange={(e) => setArea(e.target.value as LifeAreaKey)}
              className="mt-1 block min-h-12 w-full rounded-2xl border border-forest/25 bg-[#fffdf9] px-3 text-base"
            >
              {LIFE_AREAS.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.label}{item.key === entry.focus ? " · Foco" : ""}
                </option>
              ))}
            </select>
          </label>
          <div className="space-y-2" aria-live="polite">
            <p className="flex flex-wrap items-center gap-2 text-sm">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#fffdf9] px-3 py-1 font-semibold">
                <AreaIcon area={area} size={16} /> {entry.scores[area]}/10
              </span>
              {baseline && baseline.id !== entry.id && (
                <span>Al inicio marcaste {baseline.scores[area]}/10.</span>
              )}
            </p>
            <p className="font-medium">{plan.question}</p>
          </div>
          <Link href={plan.href} className="inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4">
            {plan.tool} <ArrowRight size={16} aria-hidden />
          </Link>
        </div>
        <div className="flex min-w-0 flex-col gap-3 rounded-2xl bg-[#fffdf9] p-4">
          <div className="grow space-y-2" aria-live="polite">
            <p className="text-sm font-semibold">
              {area === entry.focus ? "Mi paso guardado" : "Una idea"} · {selected.label}
            </p>
            <p className="whitespace-pre-wrap">{area === entry.focus ? entry.intention : plan.step}</p>
            <p className="text-sm"><strong>Versión breve</strong> · {plan.tiny}</p>
          </div>
          <a
            href={wheelGoalHref(area)}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#f6d25c] px-3 text-center font-semibold hover:bg-[#f6d25c]"
          >
            Preparar mi objetivo <ArrowRight className="shrink-0" size={17} aria-hidden />
          </a>
          <p className="text-sm">El enlace lleva solo el área elegida. Tu rueda se conserva intacta.</p>
        </div>
      </div>
    </section>
  )
}
