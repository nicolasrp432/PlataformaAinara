import {
  ArrowRight,
  Check,
  Footprints,
  Goal,
  Compass,
  ArrowUpRight,
  ChevronDown,
  ChartPie,
  ChevronRight,
  Clock3,
  LockKeyhole,
  Route,
  Sun,
} from "lucide-react"
import { PracticeShortcuts } from "@/components/practice/shortcuts"
import { requireUser } from "@/lib/guards"
import { getAccessTier } from "@/lib/data-access"
import { hasFullAccess } from "@/lib/access"
import { WeeklyGuidance } from "@/components/profile/weekly-guidance"
import { GoalCard } from "@/components/companion/goal-card"
import { WheelChart } from "@/components/life-wheel/wheel-chart"
import { activeGoal, closedGoals, latestWheel, observations } from "@/lib/emotional/goal-data"
import { asGuidanceGoal, readStart, startPath, isArea } from "@/lib/emotional/goals"
import { goalDays } from "@/lib/emotional/guidance"
import { readWeeks } from "@/lib/emotional/weekly-data"
import { readEmotionalRecords } from "@/lib/emotional/server"
import { getZone } from "@/lib/zone"
import { weekRange } from "@/lib/emotional/weeks"
import { LIFE_AREAS } from "@/lib/life-wheel"
import { planFrom } from "@/lib/itinerary"
import { wheelGoalHref, wheelSteps } from "@/lib/wheel-steps"

export const metadata = { title: "Mi guía", robots: { index: false, follow: false } }
const box = "space-y-4 rounded-xl bg-white ring-1 ring-forest/[.07] p-5 sm:p-6"
const link =
  "inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline-offset-4 hover:underline"
const journey = [
  ["personalidad", "Personalidad", "¿Qué hago cuando algo cambia?"],
  ["temperamento", "Temperamento", "¿Cómo recupero la atención?"],
  ["cuerpo", "Señales del cuerpo", "¿Qué noto ahora mismo?"],
] as const
export default async function Companion({
  searchParams,
}: {
  searchParams: Promise<{ area?: string; inicio?: string; origen?: string }>
}) {
  const [user, query, zone] = await Promise.all([requireUser("/acompanamiento"), searchParams, getZone()])
  const now = Date.now(),
    range = weekRange("0", now, zone)
  const [weeks, active, history, wheel, observed, intentions, tier] = await Promise.all([
    readWeeks(user.id, range),
    activeGoal(user.id),
    closedGoals(user.id),
    latestWheel(user.id),
    observations(user.id),
    readEmotionalRecords("intention", 1),
    getAccessTier(user.id),
  ])
  const origin = readStart(query.inicio)
  const intro = origin && startPath(origin)
  const area = query.origen === "rueda" && isArea(query.area) ? query.area : undefined
  const prior = planFrom(intentions?.[0]?.payload).skill
  const goal = active ? asGuidanceGoal(active) : null
  const days = goal && weeks ? goalDays(weeks.current.practice, goal, now, zone) : null
  const focus = LIFE_AREAS.find((a) => a.key === wheel?.focus)
  const selected = goal?.skill ?? prior
  const tools = [
    ["Diario", "/reflexion#momentos"],
    ["Academia", "/library"],
    ["Revisión mensual", "/entrenador/mes"],
    ["Mi jardín", "/practicar"],
    ["Mi itinerario", selected ? "/itinerario?habilidad=" + selected : "/itinerario"],
    ["Carta natal · opcional", "/mi-mapa?vista=carta"],
    ...(hasFullAccess(tier)
      ? [
          ["Círculos", selected ? "/taberna?habilidad=" + selected : "/taberna"],
          ["Mentoría", "/mentorship"],
        ]
      : []),
    ["Ayuda", "/ayuda"],
  ]
  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-10 text-forest [overflow-wrap:anywhere]">
      <header className="space-y-3 dark:text-foreground">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
          <a href="/dashboard" className="inline-flex min-h-11 items-center gap-2 hover:underline">
            <Sun size={18} aria-hidden />
            Hoy
          </a>
          <span className="inline-flex items-center gap-2">
            <LockKeyhole size={15} aria-hidden />
            Solo tú
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-3xl tracking-tight sm:text-4xl">Mi guía</h1>
          <a href="/dashboard?bienvenida=1" className={link}>
            Elegir otro comienzo <ArrowUpRight size={15} aria-hidden />
          </a>
        </div>
        <PracticeShortcuts
          name="Mi guía"
          items={[
            { href: "/entrenador", label: "Entrenador", icon: Footprints },
            { href: "#objetivo", label: "Mi objetivo", short: "Objetivo", icon: Goal },
            { href: "#recorrido", label: "Conocerme", icon: Compass },
            { href: "#rueda", label: "Mi rueda", icon: ChartPie },
          ]}
        />
      </header>
      {intro && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#fff0ce] p-5 sm:p-7">
          <div className="max-w-xl space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl">{intro.title}</h2>
            <p>{intro.detail}</p>
          </div>
          <a
            href={intro.href}
            className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#f6d25c] px-5 font-semibold"
          >
            {intro.label}
            <ArrowRight size={18} aria-hidden />
          </a>
        </section>
      )}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className="min-w-0 space-y-5">
          {weeks && active !== undefined && wheel !== undefined ? (
            <WeeklyGuidance
              current={weeks.current}
              previous={weeks.previous}
              goal={goal}
              wheel={wheel ? { focus: wheel.focus, created_at: wheel.created_at } : null}
              now={now}
              zone={zone}
            />
          ) : (
            <p role="status" className={box}>
              Faltan datos para recomendarte una práctica.{" "}
              <a className="underline" href="/acompanamiento">
                Reintentar
              </a>
            </p>
          )}
          <section
            id="recorrido"
            className="scroll-mt-24 space-y-4 rounded-xl bg-[#eee9f9] p-5 sm:p-6"
          >
            <h2 className="flex items-center gap-2 font-display text-2xl sm:text-3xl">
              <Route size={22} aria-hidden />
              Mi recorrido
            </h2>
            <p>Elige por dónde empezar. Puedes volver a responder cuando quieras.</p>
            <ol className="space-y-2">
              {journey.map(([key, title, question], i) => {
                const date = observed[key]
                return (
                  <li key={key}>
                    <a
                      className="flex items-center gap-3 rounded-2xl bg-[#fffdf9] p-3 hover:underline"
                      href={"/mi-mapa?vista=" + key}
                    >
                      <span
                        className={
                          "inline-flex size-9 shrink-0 items-center justify-center rounded-full font-semibold " +
                          (date ? "bg-[#194d42] text-white" : "bg-[#f6d25c]")
                        }
                      >
                        {date ? <Check size={17} aria-hidden /> : i + 1}
                      </span>
                      <span className="grow">
                        <strong className="block">{title}</strong>
                        <span className="block text-sm">{question}</span>
                        <span className="text-xs">
                          {date === undefined
                            ? "Estado no disponible"
                            : date
                              ? "Guardado · " +
                                new Date(date).toLocaleDateString("es-ES", { timeZone: zone })
                              : "Por explorar"}
                        </span>
                      </span>
                      <ChevronRight size={18} aria-hidden className="shrink-0" />
                    </a>
                  </li>
                )
              })}
            </ol>
            <div className="flex flex-wrap justify-between gap-x-3">
              <a className={link} href="/mi-mapa/evolucion#observaciones">
                Comparar mis respuestas <ArrowRight size={17} aria-hidden />
              </a>
              <a className={link} href="/mi-mapa/evolucion">
                Mi evolución <ArrowUpRight size={16} aria-hidden />
              </a>
            </div>
          </section>
        </div>
        <div className="min-w-0 space-y-5">
          {active !== undefined ? (
            <GoalCard
              key={user.id + ":" + active?.updated_at + ":" + area}
              owner={user.id}
              active={active}
              area={area}
              days={days}
              history={history}
              focus={focus?.key}
              intention={wheel?.intention}
              initialSkill={prior}
            />
          ) : (
            <p role="alert" className={box}>
              No pudimos consultar tu objetivo.{" "}
              <a className="underline" href="/acompanamiento">
                Reintentar
              </a>
            </p>
          )}
          <section id="rueda" className={box + " scroll-mt-24"}>
            <h2 className="flex items-center gap-2 font-display text-2xl sm:text-3xl">
              <ChartPie size={22} aria-hidden />
              Rueda de la Vida
            </h2>
            {wheel && focus ? (
              <>
                <div className="grid items-center gap-2 sm:grid-cols-2">
                  <div>
                    <WheelChart scores={wheel.scores} active={wheel.focus} />
                  </div>
                  <div className="space-y-2">
                    <p className="text-sm">
                      Tu prioridad ·{" "}
                      {new Date(wheel.created_at).toLocaleDateString("es-ES", { timeZone: zone })}
                    </p>
                    <h3 className="font-display text-2xl">{focus.label}</h3>
                    <p>{wheelSteps[focus.key].question}</p>
                    <a className={link} href={wheelSteps[focus.key].href}>
                      {wheelSteps[focus.key].tool}
                    </a>
                  </div>
                </div>
                <a className={link} href={wheelGoalHref(wheel.focus)}>
                  Llevar el foco a mi objetivo <ArrowRight size={17} aria-hidden />
                </a>
              </>
            ) : (
              <p>
                {wheel === undefined
                  ? "No se pudo consultar la última rueda."
                  : "Compara ocho áreas de tu vida y decide cuál quieres cuidar esta semana."}
              </p>
            )}
            <a
              href="/rueda-de-la-vida"
              className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#f6d25c] px-4 font-semibold"
            >
              Abrir la Rueda de la Vida <ArrowRight size={17} aria-hidden />
            </a>
          </section>
        </div>
      </div>
      <section className={box}>
        <h2 className="flex items-center gap-2 font-display text-2xl">
          <Clock3 size={20} aria-hidden />
          Revisar la semana
        </h2>
        <p>
          {range.label}. La sugerencia se actualiza al guardar cambios. Usa las respuestas
          marcadas, las prácticas y las prioridades que eliges. Los textos del diario y tu carta
          quedan fuera.
        </p>
        <a className={link} href="/mi-mapa/evolucion#revision">
          Hacer mi reflexión semanal <ArrowRight size={17} aria-hidden />
        </a>
        <details className="group border-t border-forest/15 pt-2">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold">
            Más herramientas
            <ChevronDown
              size={18}
              aria-hidden
              className="transition-transform group-open:rotate-180"
            />
          </summary>
          <nav aria-label="Herramientas" className="grid gap-2 pt-2 sm:grid-cols-2 lg:grid-cols-3">
            {tools.map(([title, href]) => (
              <a
                key={href}
                href={href}
                className="inline-flex min-h-11 items-center justify-between gap-2 rounded-[16px] bg-[#f5f3ed] px-4 py-2 text-sm font-semibold hover:bg-[#dfeee0]"
              >
                {title}
                <ChevronRight size={15} aria-hidden />
              </a>
            ))}
          </nav>
        </details>
      </section>
    </div>
  )
}
