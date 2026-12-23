"use client"
import { useState } from "react"
import { Check, BookOpen, Fingerprint, Sprout } from "lucide-react"
import Link from "next/link"
import type { Day } from "@/lib/emotional/weeks"

const areas = [
  { key: "moments", label: "Emociones", icon: BookOpen, fill: "bg-[#ffd253]", anchor: "patrones" },
  {
    key: "observations",
    label: "Mi mapa",
    icon: Fingerprint,
    fill: "bg-[#c1a8eb]",
    anchor: "observaciones",
  },
  { key: "practices", label: "Ensayos", icon: Sprout, fill: "bg-[#79c4a0]", anchor: "practica" },
] as const
function total(d: Day) {
  return d.moments.length + d.observations.length + d.practices.length
}
function counts(items: string[]) {
  const tally = new Map<string, number>()
  for (const item of items) tally.set(item, (tally.get(item) || 0) + 1)
  return Array.from(tally, ([item, n]) => (n === 1 ? item : item + " × " + n)).join(" · ")
}

export function WeekCalendar({ days }: { days: Day[] }) {
  const active = days.filter((d) => total(d) > 0)
  const [selected, select] = useState((active.at(-1) ?? days[6]).iso)
  const day = days.find((d) => d.iso === selected) ?? days[6]
  return (
    <section
      aria-label="Actividad diaria"
      className="space-y-4 rounded-3xl border border-[#d6dfd8] bg-[#fffdf9] p-4 sm:p-6"
    >
      <div className="flex flex-wrap justify-between gap-2">
        <h2 className="font-display text-2xl">Día a día</h2>
        <span className="self-center text-sm font-medium">
          {active.length === 1 ? "1 día" : active.length + " días"} con registros
        </span>
      </div>
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="flex min-w-0 items-center gap-1">
          <div className="shrink-0 space-y-1 pr-1 pt-12 text-xs sm:pr-3 sm:text-sm">
            {areas.map(({ key, label, icon: Icon, anchor }) => (
              <a
                key={key}
                href={"#" + anchor}
                className="flex h-9 items-center gap-1.5 font-semibold hover:underline"
              >
                <Icon aria-hidden size={16} className="hidden sm:block" />
                {label}
              </a>
            ))}
          </div>
          <div
            className="grid flex-1 grid-cols-7 gap-0.5 sm:gap-1"
            role="group"
            aria-label="Elige un día"
          >
            {days.map((d) => (
              <button
                key={d.iso}
                type="button"
                aria-label={
                  d.label + ", " + areas.map((a) => a.label + " " + d[a.key].length).join(", ")
                }
                aria-pressed={day.iso === d.iso}
                onClick={() => select(d.iso)}
                className="group min-w-0 space-y-1 rounded-full py-2 text-center hover:bg-[#f4f0e5] aria-pressed:bg-[#194d42] aria-pressed:text-white"
              >
                <span className="flex h-11 flex-col items-center text-xs capitalize">
                  <span>{d.weekday}</span>
                  <strong className="text-base">{d.number}</strong>
                </span>
                {areas.map(({ key, fill }) => (
                  <span className="flex h-9 items-center justify-center" key={key}>
                    {d[key].length ? (
                      <span
                        className={
                          "inline-flex size-5 items-center justify-center rounded-full text-xs font-semibold text-[#15372e] " +
                          fill
                        }
                      >
                        {d[key].length > 9 ? <Check size={14} aria-hidden /> : d[key].length}
                      </span>
                    ) : (
                      <span className="size-1.5 rounded-full bg-[#9eaba4] group-aria-pressed:bg-[#bfd1c8]" />
                    )}
                  </span>
                ))}
              </button>
            ))}
          </div>
        </div>
        <div
          aria-live="polite"
          aria-atomic="true"
          className="min-w-0 space-y-3 rounded-2xl bg-[#f3efe4] p-4"
        >
          <h3 className="font-display text-xl">{day.label}</h3>
          {total(day) ? (
            <dl className="space-y-2 text-sm">
              {areas.map((a) =>
                day[a.key].length ? (
                  <div key={a.key}>
                    <dt className="font-semibold">{a.label}</dt>
                    <dd>{counts(day[a.key])}</dd>
                  </div>
                ) : null
              )}
            </dl>
          ) : (
            <p className="text-sm">Sin registros para este día. Puedes dejar días en blanco.</p>
          )}
          <p className="text-xs">Selecciona otra fecha para ver sus registros.</p>
        </div>
      </div>
      {!active.length && (
        <Link
          className="inline-flex min-h-11 items-center rounded-full bg-[#f6d25c] px-5 font-semibold"
          href="/momento"
        >
          Registrar cómo me siento hoy
        </Link>
      )}
    </section>
  )
}
