import Link from "next/link"
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  LockKeyhole,
  CalendarRange,
  ChartSpline,
  Footprints,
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
import { getZone } from "@/lib/zone"
import { moods } from "@/lib/emotional/moments"
import { skills } from "@/lib/practice"
import { WeekCalendar } from "@/components/profile/week-calendar"
import { TraitComparison } from "@/components/profile/trait-comparison"
import { WeeklyPractice } from "@/components/profile/weekly-practice"
import { EmotionalPatterns } from "@/components/profile/emotional-patterns"
import { WeekReflection } from "@/components/profile/week-reflection"

export const metadata = { title: "Mi evolución", robots: { index: false, follow: false } }
const move =
  "inline-flex min-h-11 items-center justify-center gap-1 rounded-full border border-hairline bg-card px-4 text-sm font-semibold text-forest transition-colors hover:border-forest/25"
export default async function Evolution({
  searchParams,
}: {
  searchParams: Promise<{ semana?: string }>
}) {
  const [user, query, zone] = await Promise.all([requireUser(weekPath(0)), searchParams, getZone()])
  const range = weekRange(query.semana, Date.now(), zone)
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
    <div className="mx-auto max-w-5xl space-y-4 sm:space-y-5 pb-10 text-forest [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
        <Link className="inline-flex min-h-11 items-center gap-1 hover:underline" href="/mi-mapa">
          <ArrowLeft size={17} aria-hidden />
          Mi mapa
        </Link>
        <span className="inline-flex items-center gap-2">
          <LockKeyhole size={15} aria-hidden />
          Solo tú
        </span>
      </div>
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pb-2">
        <div>
          <h1 className="font-display text-4xl font-medium leading-[1.05] tracking-tight sm:text-5xl">Mi evolución</h1>
          <p className="mt-2 text-muted-foreground">
            {index ? "Semana" : "Últimos 7 días"} · {label}
          </p>
        </div>
        <nav aria-label="Cambiar semana" className="flex flex-wrap items-center gap-2">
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
      </header>
      {result && (
        <PracticeShortcuts
          name="Secciones de mi evolución"
          items={[
            { href: "#patrones", label: "Cómo me he sentido", short: "Emociones", icon: ChartSpline },
            { href: "#rueda", label: "Mi rueda", icon: ChartPie },
            { href: "#practica", label: "Lo que he practicado", short: "Práctica", icon: Footprints },
            { href: "#observaciones", label: "Lo que he observado", short: "Rasgos", icon: Fingerprint },
          ]}
        />
      )}
      {result && days ? (
        <div className="space-y-4 sm:space-y-5 [&>section]:scroll-mt-24">
          <WeekCalendar key={user.id + range.start} days={days} />
          <EmotionalPatterns current={result.current.moment} previous={result.previous.moment} />
          <WheelWeek wheels={wheels} zone={zone} />
          <WeeklyPractice current={result.current.practice} previous={result.previous.practice} zone={zone} />
          <TraitComparison current={result.current.map} previous={result.previous.map} zone={zone} />
          <WeekReflection key={user.id + ":" + range.start} owner={user.id} period={label} />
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
          <details className="rounded-lg px-4">
            <summary className="cursor-pointer py-3 text-sm font-semibold">
              Cómo se prepara tu resumen
            </summary>
            <p className="pb-4 text-sm text-muted-foreground">
              Cada semana abarca siete días. La más reciente incluye hoy hasta este momento.
              Puedes retroceder siete semanas. Se cuentan las observaciones guardadas, las emociones
              elegidas y los ensayos. Solo se comparan las respuestas marcadas. Tus textos libres y
              la carta natal quedan fuera. Las diferencias pueden depender de la situación o de
              cuánto registraste.
            </p>
          </details>
        </div>
      ) : (
        <section role="alert" className="space-y-3 rounded-xl bg-[#FFF6DF] p-5">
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
