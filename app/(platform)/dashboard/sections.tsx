import Link from "next/link"
import {
  ArrowRight,
  CalendarDays,
  Bot,
  Compass,
  Lock,
  MessageSquare,
  NotebookPen,
  Play,
  Trophy,
} from "lucide-react"
import { MediaImage } from "@/components/media/media-image"
import { Button, buttonVariants } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { FreeTierBanner } from "@/components/access/free-tier-banner"
import { getAccessTier, getDashboardData, getLibraryFormations } from "@/lib/data-access"
import { hasFullAccess } from "@/lib/access"
import { classDuration, playbackTime } from "@/lib/learning"
import { createClient } from "@/lib/supabase/server"
import { LIFE_AREAS } from "@/lib/life-wheel"
import { phraseForDate } from "@/lib/daily-phrases"
import { OpenLesson } from "../formations/open-lesson"

export async function ContinueLearningSection({ userId }: { userId: string }) {
  const courses = await getLibraryFormations(userId)
  const course = courses
    .filter((item) => item.nextLesson)
    .sort((a, b) => b.lastActive - a.lastActive)[0]
  const lesson = course?.nextLesson
  if (!lesson) {
    const previewFinished = courses.some(
      (item) => !item.isCompleted && item.unlockedCount < item.lessonsCount
    )
    return (
      <section
        data-tour="dashboard-continue"
        className="mitra-surface flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5 sm:p-6"
      >
        {previewFinished ? (
          <FreeTierBanner
            headline="Has completado las clases gratuitas"
            description="Para seguir, elige entre pago único y acompañamiento mensual."
          />
        ) : (
          <h2 className="font-display text-2xl text-[#193f38]">
            {courses.some((c) => c.isCompleted)
              ? "Has terminado tus cursos. ¿Quieres repasar?"
              : "Aún no hay clases disponibles"}
          </h2>
        )}
        <Button asChild variant="outline" className="min-h-11 rounded-full">
          {courses.length ? (
            <Link href="/library">
              Ver cursos <ArrowRight aria-hidden size={16} />
            </Link>
          ) : (
            <Link href="/practicar">
              Explorar prácticas <ArrowRight aria-hidden size={16} />
            </Link>
          )}
        </Button>
      </section>
    )
  }
  const classesStarted = course.isEnrolled || course.completedCount > 0
  const duration = classDuration(Math.max(0, lesson.duration - lesson.position))
  return (
    <section
      data-tour="dashboard-continue"
      className="mitra-surface grid overflow-hidden rounded-3xl lg:grid-cols-[minmax(0,1.35fr)_1fr]"
    >
      <div className="space-y-4 p-5 sm:p-7">
        <div>
          <p className="mitra-eyebrow mb-2">{classesStarted ? "CONTINÚA TU CURSO" : "PARA EMPEZAR"}</p>
          <h2 className="font-display text-3xl font-medium leading-tight text-forest">{lesson.title}</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {course.title} · Clase {lesson.number} de {course.lessonsCount}
          </p>
        </div>
        {classesStarted && <Progress aria-label="Progreso del curso" value={course.progress} className="h-1" />}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <OpenLesson
            course={{ id: course.id, slug: course.slug, isEnrolled: course.isEnrolled }}
            lessonId={lesson.id}
            className={buttonVariants({
              className:
                "min-h-11 h-auto w-full whitespace-normal text-center leading-snug sm:w-auto",
            })}
          >
            <Play size={16} aria-hidden />
            {lesson.position > 0
              ? `Continuar en ${playbackTime(lesson.position)}`
              : classesStarted
                ? "Continuar"
                : "Empezar mi primera clase"}
            {lesson.duration > lesson.position && ` · ${duration}`}
          </OpenLesson>
          <Link
            href={`/formations/${course.slug}`}
            className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary-strong hover:underline"
          >
            Ver temario <ArrowRight size={16} aria-hidden />
          </Link>
        </div>
      </div>
      <div className="relative hidden min-h-60 lg:block">
        <MediaImage
          src={course.thumbnailUrl}
          seed={course.slug}
          alt=""
          fill
          sizes="460px"
          priority
          className="object-cover transition-transform duration-700 ease-out hover:scale-[1.03]"
        />
      </div>
    </section>
  )
}

export async function PracticeCards({ userId }: { userId: string }) {
  const client = await createClient()
  const today = new Date()
  const [wheel, journal] = await Promise.all([
    client
      .from("life_wheel_entries")
      .select("focus,created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    client
      .from("daily_reflections")
      .select("id")
      .eq("user_id", userId)
      .eq("entry_date", today.toISOString().slice(0, 10))
      .maybeSingle(),
  ])
  const area = LIFE_AREAS.find((item) => item.key === wheel.data?.focus)
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <section
        data-tour="dashboard-reflexion"
        className="flex flex-col items-start rounded-3xl bg-card p-5 sm:p-6"
      >
        <p className="ainara-eyebrow">
          <NotebookPen size={17} aria-hidden /> DIARIO PRIVADO
        </p>
        <h2 className="font-display text-2xl text-[#193f38]">
          {journal.data ? "Ya escribiste hoy" : "¿Qué quieres recordar de hoy?"}
        </h2>
        <p className="mb-4 mt-2 text-sm italic leading-relaxed text-muted-foreground">
          «{phraseForDate(today)}»
        </p>
        <Button
          className="mt-auto min-h-11 h-auto whitespace-normal rounded-full py-3"
          asChild
          variant="outline"
        >
          <Link href="/reflexion">{journal.data ? "Ver mi entrada" : "Escribir en mi diario"}</Link>
        </Button>
      </section>
      <section
        data-tour="dashboard-wheel"
        className="flex flex-col items-start rounded-3xl bg-[#fff3d4] p-5 sm:p-6"
      >
        <p className="ainara-eyebrow">
          <Compass size={17} aria-hidden /> RUEDA DE LA VIDA
        </p>
        <h2 className="font-display text-2xl text-[#193f38]">
          {area ? `Tu foco actual · ${area.label}` : "¿Dónde estás hoy?"}
        </h2>
        <p className="mb-4 mt-2 text-sm leading-relaxed text-muted-foreground">
          {area
            ? "Puedes convertir tu intención en una prioridad para hoy en el diario."
            : "Revisa ocho áreas de tu vida y elige una prioridad para esta semana."}
        </p>
        <Button
          className="mt-auto min-h-11 h-auto whitespace-normal rounded-full py-3"
          asChild
          variant="outline"
        >
          <Link href="/rueda-de-la-vida">{area ? "Revisar mi rueda" : "Explorar mi rueda"}</Link>
        </Button>
      </section>
    </div>
  )
}

export async function ActivityCard({ userId }: { userId: string }) {
  const { weeklyXp, currentStreak, totalXp, level, activity } = await getDashboardData(userId)
  return (
    <section data-tour="dashboard-stats" className="rounded-3xl bg-card p-5 sm:p-6">
      <h2 className="font-display text-2xl text-[#193f38]">Tu actividad</h2>
      {!totalXp && !activity.length ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Al completar tu primera actividad verás aquí tu progreso.
        </p>
      ) : (
        <>
          <div className="my-4 flex flex-wrap gap-x-6 gap-y-2 border-b pb-4 text-sm">
            <span>
              Nivel <strong>{level}</strong>
            </span>
            <strong>{totalXp} XP</strong>
            <span>
              Racha de actividad ·{" "}
              <strong>
                {currentStreak} {currentStreak === 1 ? "día" : "días"}
              </strong>
            </span>
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            {weeklyXp ? (
              <div>
                <h3 className="text-sm font-semibold">
                  Esta semana · {weeklyXp.reduce((a, b) => a + b, 0)} XP
                </h3>
                <ol className="mt-3 grid grid-cols-7 gap-1 text-center text-xs">
                  {weeklyXp.map((xp, i) => (
                    <li key={i}>
                      <div className="mx-auto flex h-14 w-3 items-end rounded-full bg-muted">
                        <div
                          className="w-full rounded-full bg-primary"
                          style={{ height: `${(100 * xp) / Math.max(1, ...weeklyXp)}%` }}
                        />
                      </div>
                      <span className="my-1 block text-muted-foreground">
                        {["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"][i]}
                      </span>
                      {xp}
                      <span className="sr-only"> XP</span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : (
              <p className="text-sm">No se pudo cargar el progreso semanal.</p>
            )}
            <ul className="space-y-3 text-sm">
              {activity.map((item, index) => (
                <li key={index} className="flex justify-between gap-2">
                  <div>
                    {item.title}
                    <span className="block text-xs text-muted-foreground">{item.time}</span>
                  </div>
                  <span className="shrink-0 text-success-strong">+{item.xp} XP</span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </section>
  )
}

export async function QuickActions({ userId }: { userId: string }) {
  const full = hasFullAccess(await getAccessTier(userId))
  return (
    <nav
      data-tour="dashboard-quick-actions"
      aria-label="Accesos rápidos"
      className="grid grid-cols-2 gap-3 xl:grid-cols-4"
    >
      {[
        { href: "/mentorship", label: "Mentoría", Icon: CalendarDays },
        { href: "/taberna", label: "Comunidad", Icon: MessageSquare },
        { href: "/assistant", label: "Asistente", Icon: Bot },
        { href: "/quest", label: "Rutina e insignias", Icon: Trophy },
      ].map(({ href, label, Icon }) => {
        return (
          <Link
            key={href}
            href={!full ? `/billing?reason=access&from=${encodeURIComponent(href)}` : href}
            className="flex min-h-14 flex-col items-start gap-2 rounded-2xl bg-card p-3.5 text-sm font-semibold text-[#193f38] hover:bg-[#eaf4e9] sm:flex-row sm:items-center sm:gap-3"
          >
            <Icon className="size-5 shrink-0 text-[#337765]" aria-hidden />
            <span>
              {label}
              {!full && (
                <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                  <Lock className="size-3 shrink-0" aria-hidden /> Requiere acceso completo
                </span>
              )}
            </span>
          </Link>
        )
      })}
    </nav>
  )
}
