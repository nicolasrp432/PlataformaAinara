import { ArrowRight } from "lucide-react"
import { WheelChart } from "@/components/life-wheel/wheel-chart"
import { AreaChanges } from "@/components/life-wheel/area-changes"
import { LIFE_AREAS } from "@/lib/life-wheel"
import type { weekWheels } from "@/lib/emotional/goal-data"
import { wheelGoalHref } from "@/lib/wheel-steps"

export function WheelWeek({ wheels, zone }: { wheels: Awaited<ReturnType<typeof weekWheels>>; zone: string }) {
  const [chosen, before] = wheels
  const show = chosen ?? before
  const focus = LIFE_AREAS.find((a) => a.key === show?.focus)
  const date = (value: string) =>
    new Date(value).toLocaleDateString("es-ES", { timeZone: zone, day: "numeric", month: "short" })
  return (
    <section
      id="rueda"
      className="ainara-panel space-y-4 text-forest"
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-2xl font-medium">
          Rueda de la Vida
        </h2>
        <a
          href="/rueda-de-la-vida"
          className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold underline-offset-4 hover:underline"
        >
          Abrir mi rueda <ArrowRight size={16} aria-hidden />
        </a>
      </header>
      {chosen === undefined || before === undefined ? (
        <p role="status">No se han podido leer las dos semanas.</p>
      ) : show && focus ? (
        <div className="grid items-center gap-3 md:grid-cols-2 md:gap-8">
          <div className="min-w-0">
            <WheelChart
              scores={show.scores}
              active={show.focus}
              previous={chosen && before ? before.scores : undefined}
            />
          </div>
          <div className="space-y-3">
            <p className="text-sm">
              {chosen ? "Semana elegida" : "Semana anterior"} · {date(show.created_at)}
            </p>
            <h3 className="font-display text-xl font-medium">Tu prioridad fue {focus.label.toLowerCase()}</h3>
            <p>
              {chosen && before
                ? "Comparada con la rueda del " + date(before.created_at) + ": el círculo vacío es dónde estabas."
                : "Hay una evaluación en uno de los dos periodos. Se muestra la última disponible. Puedes volver a valorar las áreas a tu ritmo."}
            </p>
            {chosen && before && <AreaChanges before={before.scores} now={chosen.scores} focus={chosen.focus} />}
            <a
              href={wheelGoalHref(focus.key)}
              className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-5 font-semibold"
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
