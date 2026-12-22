import Link from "next/link"
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  LockKeyhole,
  CalendarRange,
  ChartSpline,
  Footprints,
  NotebookPen,
  Fingerprint,
  ChartPie,
  Signpost,
} from "lucide-react"
import { PracticeShortcuts } from "@/components/practice/shortcuts"
import { requireUser } from "@/lib/guards"
import { WheelWeek } from "@/components/companion/wheel-week"
import { weekWheels } from "@/lib/emotional/goal-data"
import { readWeeks } from "@/lib/emotional/weekly-data"
import { activityDays, lastWeek, weekRange, weekPath } from "@/lib/emotional/weeks"
import { moods } from "@/lib/emotional/moments"
import { skills } from "@/lib/practice"
import { WeekCalendar } from "@/components/profile/week-calendar"
import { TraitComparison } from "@/components/profile/trait-comparison"
import { WeeklyPractice } from "@/components/profile/weekly-practice"
import { EmotionalPatterns } from "@/components/profile/emotional-patterns"
import { WeekReflection } from "@/components/profile/week-reflection"

export const metadata = { title: "Mi evolución", robots: { index: false, follow: false } }
const move =
  "inline-flex min-h-11 items-center justify-center gap-1 rounded-full bg-[#fffdf9] px-3 text-sm font-semibold text-[#193f38] hover:bg-[#ffdc68]"
export default async function Evolution({
  searchParams,
}: {
  searchParams: Promise<{ semana?: string }>
}) {
  const [user, query] = await Promise.all([requireUser(weekPath(0)), searchParams])
  const range = weekRange(query.semana, Date.now())
  const { index, label } = range
  const [result, wheels] = await Promise.all([
    readWeeks(user.id, range),
    weekWheels(user.id, range),
  ])
  const days =
    result &&
    activityDays(range, result.current, {
      mood: moods,
      skills,
      sections: { personalidad: "Personalidad", temperamento: "Temperamento", cuerpo: "Cuerpo" },
    })
  return (
    <div className="mx-auto max-w-5xl space-y-3 sm:space-y-5 pb-10 text-[#193f38] [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold dark:text-foreground">
        <Link className="inline-flex min-h-11 items-center gap-1 hover:underline" href="/mi-mapa">
          <ArrowLeft size={17} aria-hidden />
          Mi mapa
        </Link>
        <span className="inline-flex items-center gap-2">
          <LockKeyhole size={15} aria-hidden />
          Solo tú
        </span>
      </div>
      <header className="space-y-3 rounded-3xl bg-[#dfeee0] p-4 sm:space-y-5 sm:p-7">
        <div className="grid items-center gap-2 sm:gap-4 md:grid-cols-[1fr_auto]">
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-[.15em]">
              {index ? "Historial" : "Últimos 7 días"} · UTC
            </p>
            <h1 className="font-display text-4xl sm:text-5xl">Mi evolución</h1>
            <p className="hidden max-w-md sm:block">
              ¿Qué reconoces en ti y qué te sorprende al mirar tu semana?
            </p>
          </div>
          <div className="space-y-2 md:text-right">
            <p className="font-display text-xl sm:text-2xl">{label}</p>
            <p className="text-sm">Semana anterior · {range.previousLabel}</p>
            <nav
              aria-label="Cambiar semana"
              className="flex flex-wrap items-center gap-2 md:justify-end"
            >
              {index < lastWeek && (
                <a className={move} href={weekPath(index + 1)}>
                  <ChevronLeft size={16} aria-hidden />
                  Anterior
                </a>
              )}
              {index > 0 && (
                <a className={move} href={weekPath(index - 1)}>
                  Siguiente
                  <ChevronRight size={16} aria-hidden />
                </a>
              )}
              {index > 1 && (
                <a className={move} href={weekPath(0)}>
                  Hoy
                </a>
              )}
            </nav>
          </div>
        </div>
      </header>
      {result && (
        <PracticeShortcuts
          name="Secciones de mi evolución"
          items={[
            { href: "#observaciones", label: "Mis respuestas", short: "Rasgos", icon: Fingerprint },
            {
              href: "#patrones",
              label: "Patrones emocionales",
              short: "Patrones",
              icon: ChartSpline,
            },
            { href: "#practica", label: "Práctica semanal", short: "Práctica", icon: Footprints },
            { href: "#revision", label: "Reflexión", icon: NotebookPen },
          ]}
        />
      )}
      {result && days ? (
        <div className="space-y-6 [&>section]:scroll-mt-24">
          <WeekCalendar key={user.id + range.start} days={days} />
          <details className="rounded-2xl border bg-[#fffdf9] px-4">
            <summary className="cursor-pointer py-3 text-sm font-semibold">
              Cómo se prepara tu resumen
            </summary>
            <p className="pb-4 text-sm">
              Cada semana abarca siete días en UTC. La más reciente incluye hoy hasta este momento.
              Puedes retroceder siete semanas. Se cuentan las observaciones guardadas, las emociones
              elegidas y los ensayos. Solo se comparan las respuestas marcadas. Tus textos libres y
              la carta natal quedan fuera. Las diferencias pueden depender de la situación o de
              cuánto registraste.
            </p>
          </details>
          <TraitComparison current={result.current.map} previous={result.previous.map} />
          <EmotionalPatterns current={result.current.moment} previous={result.previous.moment} />
          <WheelWeek wheels={wheels} />
          <PracticeShortcuts
            name="Continuar mi recorrido"
            items={[
              {
                href: "/rueda-de-la-vida",
                label: "Rueda de la Vida",
                short: "Mi rueda",
                icon: ChartPie,
              },
              {
                href: "/entrenador/mes",
                label: "Revisión mensual",
                short: "Mi mes",
                icon: CalendarRange,
              },
              { href: "/acompanamiento", label: "Mi guía", icon: Signpost },
            ]}
          />
          <WeeklyPractice current={result.current.practice} previous={result.previous.practice} />
          <WeekReflection key={user.id + ":" + range.start} owner={user.id} period={label} />
        </div>
      ) : (
        <section role="alert" className="space-y-3 rounded-3xl bg-[#fff0ce] p-5">
          <h2 className="font-display text-2xl">No pudimos comparar estas semanas</h2>
          <p>No se pudo leer el periodo completo. Tus registros siguen en sus secciones.</p>
          <a href={weekPath(index)} className="inline-block py-3 font-semibold underline">
            Volver a intentar
          </a>
        </section>
      )}
    </div>
  )
}
