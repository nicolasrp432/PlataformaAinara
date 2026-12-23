import Image from "next/image"
import Link from "next/link"
import { ArrowRight, Check, Play } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { PracticeSummary } from "@/components/ui/practice-month"
import { UpgradeButton } from "@/components/access/upgrade-button"
import { lastMoodDays, MoodLine } from "@/components/emotional/mood-line"
import { WheelChart } from "@/components/life-wheel/wheel-chart"
import { getDailyReflectionData, getDashboardData, getLibraryFormations, getPracticeMonth } from "@/lib/data-access"
import type { WeeklyGoal } from "@/lib/emotional/goals"
import { latestWheel } from "@/lib/emotional/goal-data"
import { classDuration, playbackTime } from "@/lib/learning"
import { LIFE_AREAS } from "@/lib/life-wheel"
import { practiceURL, skills, type Skill } from "@/lib/practice"
import { cn } from "@/lib/utils"
import { OpenLesson } from "../formations/open-lesson"

const cta = buttonVariants({
  className: "h-auto min-h-12 w-full whitespace-normal rounded-full text-center leading-snug sm:w-auto",
})
const quiet =
  "inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-forest underline-offset-4 hover:underline"

/**
 * Una sola ruta para hoy: clase, ensayo y diario, en ese orden. Solo el primer
 * paso pendiente se abre con su botón; el resto son filas para adelantarse.
 */
export async function TodayPath({
  userId,
  practice,
  review,
  practicedToday,
}: {
  userId: string
  practice?: Skill
  review: boolean
  practicedToday: boolean
}) {
  const [courses, journal, { sourcesToday }] = await Promise.all([
    getLibraryFormations(userId),
    getDailyReflectionData(userId),
    getDashboardData(userId),
  ])
  const course = courses
    .filter((item) => item.nextLesson)
    .sort((a, b) => b.lastActive - a.lastActive)[0]
  const lesson = course?.nextLesson
  const locked = !lesson && courses.some((c) => !c.isCompleted && c.unlockedCount < c.lessonsCount)

  const steps = [
    {
      key: "clase",
      tour: "dashboard-continue",
      art: 6,
      done: sourcesToday.some((source) => source.startsWith("lesson")),
      label: "Aprende",
      title: lesson?.title ?? (locked ? "Has visto las clases gratuitas" : courses.length ? "Repasa un curso" : "La Academia"),
      detail: lesson
        ? `${course.title} · Clase ${lesson.number} de ${course.lessonsCount}`
        : locked
          ? "Elige cómo quieres seguir para abrir el resto."
          : courses.length ? "Has terminado todo lo disponible." : "Aún no hay clases disponibles.",
      href: course ? `/formations/${course.slug}` : "/library",
      action: lesson ? (
        <OpenLesson
          course={{ id: course.id, slug: course.slug, isEnrolled: course.isEnrolled }}
          lessonId={lesson.id}
          className={cta}
        >
          <Play size={16} aria-hidden />
          {lesson.position > 0
            ? `Continuar en ${playbackTime(lesson.position)}`
            : course.isEnrolled || course.completedCount
              ? "Continuar"
              : "Empezar mi primera clase"}
          {lesson.duration > lesson.position && ` · ${classDuration(lesson.duration - lesson.position)}`}
        </OpenLesson>
      ) : locked ? (
        <UpgradeButton size="lg" className="rounded-full sm:w-auto" />
      ) : (
        <Link href="/library" className={cta}>Ver la Academia</Link>
      ),
    },
    {
      key: "ensayo",
      art: practice ? skills[practice].art : 9,
      done: practicedToday && !review,
      label: "Ensaya",
      title: review ? "¿Cómo te fue?" : practice ? skills[practice].title : "Un ensayo breve",
      detail: review && practice
        ? `Retoma «${skills[practice].title}».`
        : practice
          ? `${skills[practice].minutes} min · según tu intención`
          : "Pide tiempo, busca apoyo o celebra algo.",
      href: practiceURL(review ? "seguimiento" : practice || "jardin") + (review ? "&habilidad=" + practice : ""),
      action: null,
    },
    {
      key: "diario",
      tour: "dashboard-reflexion",
      art: 7,
      done: Boolean(journal.todayEntry),
      label: "Escribe",
      title: journal.todayEntry ? "Ya escribiste hoy" : "Dos líneas en tu diario",
      detail: journal.todayEntry ? "Puedes volver a tu entrada cuando quieras." : "¿Qué quieres recordar de hoy?",
      href: "/reflexion",
      action: null,
    },
  ]
  const next = steps.find((step) => !step.done)
  const done = steps.filter((step) => step.done).length
  return (
    <section aria-labelledby="today-path" className="ainara-panel !p-3 sm:!p-4">
      <div className="flex items-center justify-between gap-3 px-2 pb-2 pt-1">
        <h2 id="today-path" className="font-display text-2xl font-medium text-forest">
          {next ? "Tu camino de hoy" : "Camino completo por hoy"}
        </h2>
        <span className="flex items-center gap-1.5 whitespace-nowrap text-sm text-muted-foreground">
          <span aria-hidden className="hidden gap-1 sm:flex">
            {steps.map((step, i) => (
              <span key={step.key} className={cn("h-1.5 w-5 rounded-full", i < done ? "bg-[#7DB58A]" : "bg-muted")} />
            ))}
          </span>
          {done} de {steps.length}
        </span>
      </div>
      <ol className="space-y-1">
        {steps.map((step) => {
          const active = step === next
          const art = (
            <span className={cn("grid shrink-0 place-items-center rounded-full", active ? "size-14 bg-card" : "size-11", !active && step.done && "bg-[#DDEFE0]")}>
              {step.done ? (
                <Check size={20} strokeWidth={2.4} className="text-success-strong" aria-label="Hecho" />
              ) : (
                <Image unoptimized src={`/mitra/${step.art}.webp`} width={56} height={56} alt="" className={cn("object-contain mix-blend-multiply", active ? "size-12" : "size-10")} />
              )}
            </span>
          )
          const text = (
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-muted-foreground">{step.label}</span>
              <span className={cn("block text-balance leading-snug text-forest", active ? "font-display text-xl font-medium" : "font-semibold")}>{step.title}</span>
              {(active || !step.done) && <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">{step.detail}</span>}
            </span>
          )
          return (
            <li key={step.key} data-tour={step.tour}>
              {active ? (
                <div className="rounded-xl bg-[#FFF6DF] p-4">
                  <div className="flex items-start gap-3.5">{art}{text}</div>
                  <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1">
                    {step.action ?? (
                      <Link href={step.href} className={cta}>
                        {step.key === "diario" ? "Escribir en mi diario" : review ? "Contar cómo me fue" : practice ? "Empezar práctica" : "Elegir una práctica"}
                        <ArrowRight size={17} aria-hidden />
                      </Link>
                    )}
                    {step.key === "clase" && lesson && <Link href={step.href} className={quiet}>Ver temario</Link>}
                  </div>
                </div>
              ) : (
                <Link href={step.href} className="group flex min-h-16 items-center gap-3.5 rounded-xl px-4 py-2.5 transition-colors hover:bg-secondary">
                  {art}
                  {text}
                  <ArrowRight size={17} aria-hidden className="shrink-0 text-muted-foreground motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
                </Link>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

/** Lo que ha pasado estos días y lo que has decidido cuidar. */
export async function WeekOverview({ userId, goal }: { userId: string; goal?: WeeklyGoal | null }) {
  const [journal, wheel, monthly] = await Promise.all([
    getDailyReflectionData(userId),
    latestWheel(userId),
    getPracticeMonth(userId),
  ])
  const days = lastMoodDays(journal.recent, journal.today, 7)
  const written = days.filter((day) => day.mood).length
  const area = LIFE_AREAS.find((item) => item.key === wheel?.focus)
  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
      <section data-tour="dashboard-stats" className="ainara-panel flex flex-col" aria-labelledby="week-mood">
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <h2 id="week-mood" className="font-display text-2xl font-medium text-forest">Tu semana</h2>
          <Link href="/mi-mapa/evolucion" className={quiet}>Ver evolución <ArrowRight size={15} aria-hidden /></Link>
        </div>
        {written ? (
          <MoodLine days={days} />
        ) : (
          <p className="text-muted-foreground">Cada día que escribas dejará aquí una carita. En una semana verás cómo te han ido los días.</p>
        )}
        <span className="min-h-5 flex-1" />
        <PracticeSummary practice={monthly} className="border-t border-hairline pt-4" />
      </section>

      <section data-tour="dashboard-wheel" className="ainara-panel flex flex-col" aria-labelledby="week-focus">
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <h2 id="week-focus" className="font-display text-2xl font-medium text-forest">Lo que estás cuidando</h2>
          {area && <Link href="/rueda-de-la-vida" className={quiet}>Abrir rueda <ArrowRight size={15} aria-hidden /></Link>}
        </div>
        {wheel && area ? (
          <div className="flex items-center gap-4 sm:gap-6">
            <WheelChart scores={wheel.scores} active={area.key} labels={false} className="w-32 shrink-0 !mx-0 sm:w-44" />
            <div className="min-w-0">
              <p className="font-display text-xl font-medium leading-tight text-forest">{area.label}</p>
              <p className="mt-1.5 line-clamp-4 text-sm text-muted-foreground">{wheel.intention}</p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-muted-foreground">
              {wheel === undefined
                ? "No hemos podido leer tu rueda. Sigue guardada; prueba de nuevo en un momento."
                : "Puntúa ocho áreas de tu vida y elige una para esta semana. Se tarda dos minutos."}
            </p>
            {wheel === null && (
              <Link href="/rueda-de-la-vida" className={buttonVariants({ variant: "outline", className: "min-h-11 rounded-full" })}>Crear mi rueda</Link>
            )}
          </div>
        )}
        <span className="min-h-5 flex-1" />
        <div className="flex flex-wrap items-center justify-between gap-x-4 border-t border-hairline pt-3">
          <p className="text-sm text-muted-foreground">
            {goal ? (
              <><strong className="font-semibold text-forest">{skills[goal.skill].theme}</strong> · {goal.target} {goal.target === 1 ? "día" : "días"} por semana</>
            ) : (
              "Todavía no tienes un objetivo semanal."
            )}
          </p>
          <Link href="/acompanamiento" className={quiet}>{goal ? "Ver mi guía" : "Elegir objetivo"} <ArrowRight size={15} aria-hidden /></Link>
        </div>
      </section>
    </div>
  )
}
