import { ChartPie, ArrowRight } from "lucide-react"
import { WheelChart } from "@/components/life-wheel/wheel-chart"
import { LIFE_AREAS, scoreChange } from "@/lib/life-wheel"
import type { weekWheels } from "@/lib/emotional/goal-data"
import { wheelGoalHref } from "@/lib/wheel-steps"

export function WheelWeek({ wheels }: { wheels: Awaited<ReturnType<typeof weekWheels>> }) {
  const [chosen, before] = wheels
  const show = chosen ?? before
  const focus = LIFE_AREAS.find((a) => a.key === show?.focus)
  const date = (value: string) =>
    new Date(value).toLocaleDateString("es-ES", { timeZone: "UTC", day: "numeric", month: "short" })
  return (
    <section
      id="rueda"
      className="space-y-4 rounded-3xl border border-forest/15 bg-[#fffdf9] p-5 text-forest sm:p-6"
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-3xl">
          <ChartPie size={23} aria-hidden />
          Rueda de la Vida
        </h2>
        <a
          href="/rueda-de-la-vida"
          className="inline-flex min-h-11 items-center gap-1 font-semibold underline"
        >
          Abrir mi rueda <ArrowRight size={16} aria-hidden />
        </a>
      </header>
      {chosen === undefined || before === undefined ? (
        <p role="status">No se han podido leer las dos semanas.</p>
      ) : show && focus ? (
        <div className="grid items-center gap-3 md:grid-cols-[.8fr_1.2fr]">
          <div className="min-w-0">
            <WheelChart
              scores={show.scores}
              active={show.focus}
              previous={chosen && before ? before.scores : undefined}
            />
          </div>
          <div className="space-y-3">
            <p className="text-sm">
              {chosen ? "Semana elegida" : "Semana anterior"} · {date(show.created_at)} · UTC
            </p>
            <h3 className="font-display text-2xl">Tu prioridad fue {focus.label.toLowerCase()}</h3>
            <p>
              {chosen && before
                ? "La línea discontinua muestra la última rueda de la semana anterior (" +
                  date(before.created_at) +
                  "). Se compara la última valoración de cada semana."
                : "Hay una evaluación en uno de los dos periodos. Se muestra la última disponible. Puedes volver a valorar las áreas a tu ritmo."}
            </p>
            <details>
              <summary className="cursor-pointer py-3 font-semibold">Ver las ocho áreas</summary>
              <ul className="divide-y">
                {LIFE_AREAS.map((a) => (
                  <li key={a.key} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
                    <span>{a.label}</span>
                    <strong>
                      {show.scores[a.key]}/10
                      {chosen && before
                        ? " · " + scoreChange(chosen.scores[a.key], before.scores[a.key])
                        : ""}
                    </strong>
                  </li>
                ))}
              </ul>
            </details>
            <a
              href={wheelGoalHref(focus.key)}
              className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#f6d25c] px-4 font-semibold"
            >
              Explorar este objetivo <ArrowRight size={16} aria-hidden />
            </a>
          </div>
        </div>
      ) : (
        <p>
          Sin ruedas en estos dos periodos. Cuando guardes una, podrás comparar las ocho áreas y
          retomar tu prioridad aquí.
        </p>
      )}
    </section>
  )
}
