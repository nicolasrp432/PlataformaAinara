"use client"
import { useState } from "react"
import Link from "next/link"
import type { Day } from "@/lib/emotional/weeks"
import { cn } from "@/lib/utils"

/** Orden fijo de abajo arriba. Validado para daltonismo sobre blanco. */
const areas = [
  { key: "moments", label: "Emociones", color: "#E0A92E", anchor: "patrones" },
  { key: "observations", label: "Mi mapa", color: "#9B7FD1", anchor: "observaciones" },
  { key: "practices", label: "Ensayos", color: "#5FA777", anchor: "practica" },
] as const
const total = (d: Day) => d.moments.length + d.observations.length + d.practices.length

function counts(items: string[]) {
  const tally = new Map<string, number>()
  for (const item of items) tally.set(item, (tally.get(item) || 0) + 1)
  return Array.from(tally, ([item, n]) => (n === 1 ? item : item + " × " + n)).join(" · ")
}

export function WeekCalendar({ days }: { days: Day[] }) {
  const active = days.filter((d) => total(d) > 0)
  const [selected, select] = useState((active.at(-1) ?? days[6]).iso)
  const day = days.find((d) => d.iso === selected) ?? days[6]
  const max = Math.max(4, ...days.map(total))
  return (
    <section aria-label="Actividad diaria" className="ainara-panel">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-2xl font-medium">Día a día</h2>
        <span className="text-sm text-muted-foreground">
          {active.length === 1 ? "1 día" : active.length + " días"} con registros
        </span>
      </div>
      {active.length ? (
        <div className="mt-5 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <div className="min-w-0">
            <div className="grid grid-cols-7 gap-1 sm:gap-2" role="group" aria-label="Elige un día">
              {days.map((d) => (
                <button
                  key={d.iso}
                  type="button"
                  aria-label={d.label + ", " + areas.map((a) => a.label + " " + d[a.key].length).join(", ")}
                  aria-pressed={day.iso === d.iso}
                  onClick={() => select(d.iso)}
                  className="group flex min-w-0 flex-col items-center rounded-lg pb-2 pt-2 transition-colors hover:bg-secondary aria-pressed:bg-secondary"
                >
                  <span className="flex h-36 w-full flex-col-reverse items-center gap-0.5">
                    {total(d) ? (
                      <>
                        {areas.map(({ key, color }) =>
                          d[key].length ? (
                            <span
                              key={key}
                              className="w-5 rounded-[4px] sm:w-7"
                              style={{ height: `${(d[key].length / max) * 86}%`, backgroundColor: color }}
                            />
                          ) : null
                        )}
                        <span className="text-xs font-semibold tabular-nums">{total(d)}</span>
                      </>
                    ) : (
                      <span className="h-1 w-5 rounded-full bg-muted sm:w-7" />
                    )}
                  </span>
                  <span className="mt-2 text-xs capitalize text-muted-foreground">{d.weekday}</span>
                  <strong className="grid size-7 place-items-center rounded-full text-sm font-semibold group-aria-pressed:bg-forest group-aria-pressed:text-white">
                    {d.number}
                  </strong>
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-x-5 text-sm">
              {areas.map(({ key, label, color, anchor }) => (
                <a key={key} href={"#" + anchor} className="inline-flex min-h-11 items-center gap-2 underline-offset-4 hover:underline">
                  <span aria-hidden className="size-3 rounded-[4px]" style={{ backgroundColor: color }} />
                  {label}
                </a>
              ))}
            </div>
          </div>
          <div aria-live="polite" aria-atomic="true" className="min-w-0 space-y-3 self-start rounded-xl bg-secondary p-5">
            <h3 className="font-display text-xl font-medium first-letter:uppercase">{day.label}</h3>
            {total(day) ? (
              <dl className="space-y-3 text-sm">
                {areas.map((a) =>
                  day[a.key].length ? (
                    <div key={a.key} className="flex gap-2.5">
                      <span aria-hidden className="mt-1 size-3 shrink-0 rounded-[4px]" style={{ backgroundColor: a.color }} />
                      <div>
                        <dt className="font-semibold">{a.label}</dt>
                        <dd className="text-muted-foreground">{counts(day[a.key])}</dd>
                      </div>
                    </div>
                  ) : null
                )}
              </dl>
            ) : (
              <p className="text-sm text-muted-foreground">Sin registros. Puedes dejar días en blanco.</p>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-2 space-y-4">
          <p className="max-w-prose text-muted-foreground">
            Aquí crecerá una columna por cada día que anotes una emoción, respondas a tu mapa o hagas un ensayo.
          </p>
          <Link className={cn("inline-flex min-h-12 items-center rounded-full bg-primary px-5 font-semibold text-primary-foreground hover:bg-accent")} href="/momento">
            Registrar cómo me siento hoy
          </Link>
        </div>
      )}
    </section>
  )
}
