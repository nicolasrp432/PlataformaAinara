import Link from "next/link"
import Image from "next/image"
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  FileText,
  Headphones,
  ListChecks,
  Lock,
  NotebookPen,
  Play,
  Video,
} from "lucide-react"
import { MediaImage } from "@/components/media/media-image"
import { buttonVariants } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { UpgradeButton } from "@/components/access/upgrade-button"
import { MENTOR_PROFILE } from "@/lib/mentor"
import { classDuration, difficultyLabels, playbackTime } from "@/lib/learning"
import type { getFormationBySlug } from "@/lib/data-access"
import { OpenLesson } from "../open-lesson"

type Formation = NonNullable<Awaited<ReturnType<typeof getFormationBySlug>>>
const formats: Record<string, [string, typeof Video]> = {
  video: ["Vídeo", Video],
  audio: ["Audio", Headphones],
  text: ["Lectura", FileText],
  exercise: ["Ejercicio", NotebookPen],
  quiz: ["Cuestionario", ListChecks],
}

function countClasses(n: number) {
  return `${n} ${n === 1 ? "clase" : "clases"}`
}

export function FormationDetail({ formation, preview = false }: { formation: Formation; preview?: boolean }) {
  const { lessonsCount, nextLesson, isCompleted, progress } = formation
  const completed = new Set(formation.completedLessons)
  const unlocked = new Set(formation.unlockedLessons)
  const first = formation.unlockedLessons[0]
  const lockedCount = lessonsCount - unlocked.size
  const course = { id: formation.id, slug: formation.slug, isEnrolled: formation.isEnrolled }
  const actionClass = buttonVariants({
    className: "w-full sm:w-fit min-h-12 h-auto rounded-full whitespace-normal text-center",
  })

  return (
    <div className="mx-auto max-w-5xl space-y-4 sm:space-y-6 [overflow-wrap:anywhere]">
      {!preview && (
        <Link
          href="/library"
          className="inline-flex min-h-11 items-center gap-2 text-sm text-primary-strong hover:underline"
        >
          <ArrowLeft aria-hidden size={16} /> Todos los cursos
        </Link>
      )}
      <header className="grid items-start gap-5 rounded-2xl bg-card p-4 shadow-sm sm:rounded-3xl sm:p-6 lg:grid-cols-[1fr_34%]">
        <div className="min-w-0 space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#416857]">
              {[
                difficultyLabels[formation.difficulty],
                countClasses(lessonsCount),
                formation.duration_minutes > 0 && classDuration(formation.duration_minutes * 60),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <h1 className="font-display text-3xl leading-tight tracking-tight text-[#193f38] sm:text-4xl">{formation.title}</h1>
          </div>
          {nextLesson ? (
            <div className="space-y-3 rounded-xl bg-[#edf5eb] p-4 text-[#193f38]">
              <p className="font-medium">
                <span className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#416857]">
                  {nextLesson.position > 0 ? "En curso" : "Siguiente clase"}
                </span>
                {nextLesson.title}
                {nextLesson.duration > 0 && (
                  <span className="text-sm text-muted-foreground">
                    {" "}
                    · {classDuration(nextLesson.duration)}
                  </span>
                )}
              </p>
              {preview ? (
                <Link href={`/admin/content/lessons/${nextLesson.id}/preview`} className={actionClass}>
                  <Play aria-hidden size={16} /> Previsualizar clase
                </Link>
              ) : (
                <OpenLesson course={course} lessonId={nextLesson.id} className={actionClass}>
                  <Play aria-hidden />
                  {nextLesson.position > 0
                    ? `Retomar en ${playbackTime(nextLesson.position)}`
                    : completed.size
                      ? "Continuar curso"
                      : "Ver la primera clase"}
                </OpenLesson>
              )}
            </div>
          ) : isCompleted && first ? (
            <OpenLesson course={course} lessonId={first} className={actionClass}>
              Repasar curso
            </OpenLesson>
          ) : lessonsCount ? (
            <div className="space-y-2">
              <p className="text-sm">{unlocked.size ? "Has completado las clases disponibles con tu acceso." : "Este curso requiere acceso completo."}</p>
              <UpgradeButton className="sm:w-fit" />
            </div>
          ) : (
            <p>Aún no hay clases publicadas. Puedes explorar otros cursos.</p>
          )}
          {lockedCount > 0 && (
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <Lock aria-hidden className="size-4 shrink-0" />
              {countClasses(unlocked.size)} gratis. {countClasses(lockedCount)}{" "}
              {lockedCount === 1 ? "requiere" : "requieren"} acceso completo.
            </p>
          )}
          {formation.isEnrolled && lessonsCount > 0 && (
            <div className="space-y-2 text-sm">
              <div className="flex justify-between gap-2">
                <span>
                  {isCompleted ? "Curso completado" : `${completed.size} de ${lessonsCount} completadas`}
                </span>
                <span>{progress}%</span>
              </div>
              <Progress aria-label="Progreso del curso" value={progress} />
            </div>
          )}
          {formation.description && (
            <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
              {formation.description}
            </p>
          )}
        </div>
        <div className="flex items-center gap-3 lg:block lg:space-y-4">
          <div className="relative size-14 shrink-0 overflow-hidden rounded-lg lg:aspect-video lg:size-auto lg:rounded-2xl">
            <MediaImage
              src={formation.thumbnail_url}
              seed={formation.slug}
              alt=""
              fill
              sizes="(min-width: 1024px) 340px, 56px"
              priority
              className="object-cover"
            />
          </div>
          <div className="flex items-center gap-3 text-sm">
            <Image
              src={MENTOR_PROFILE.portrait}
              width={44}
              height={44}
              alt=""
              className="size-11 rounded-full object-cover"
            />
            <div>
              <p className="font-semibold">{MENTOR_PROFILE.name}</p>
              <p className="text-muted-foreground">{MENTOR_PROFILE.title}</p>
            </div>
          </div>
        </div>
      </header>
      {lessonsCount > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-2xl">Temario</h2>
          {formation.modules.map((module, index) => {
            const active = module.lessons.some((lesson) => lesson.id === nextLesson?.id)
            return (
              <details
                key={module.id}
                open={active || (!nextLesson && index === 0)}
                className="group overflow-hidden rounded-2xl border border-[#dee5da] bg-card"
              >
                <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 p-4 text-[#193f38] hover:bg-[#edf5eb]">
                  <span className="flex-1">
                    <span className="block text-xs text-muted-foreground">
                      Módulo {index + 1} · {countClasses(module.lessons.length)}
                    </span>
                    <span className="font-semibold">{module.title}</span>
                  </span>
                  <ChevronDown aria-hidden className="size-5 shrink-0 group-open:rotate-180" />
                </summary>
                <ul>
                  {module.lessons.map((lesson) => {
                    const open = unlocked.has(lesson.id)
                    const done = completed.has(lesson.id)
                    const [label, Icon] = formats[lesson.content_type ?? "video"] ?? formats.video
                    const rowClass =
                      "flex w-full min-h-14 items-center gap-3 border-t border-[#e7ece4] px-4 py-3 text-left hover:bg-[#edf5eb]"
                    const row = (
                      <>
                        {open ? (
                          done ? (
                            <CircleCheck aria-hidden className="size-5 shrink-0 text-success-strong" />
                          ) : (
                            <Icon aria-hidden className="size-5 shrink-0 text-primary-strong" />
                          )
                        ) : (
                          <Lock aria-hidden className="size-5 shrink-0" />
                        )}
                        <span className="min-w-0 flex-1 text-sm font-medium">
                          {lesson.title}
                          <span className="mt-1 block text-xs font-normal text-muted-foreground">
                            {[
                              label,
                              !!lesson.duration_seconds && classDuration(lesson.duration_seconds),
                              done && "Completada",
                              !open ? "Requiere acceso completo" : !formation.hasFullAccess && "Gratis",
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </span>
                        <ChevronRight className="size-4 shrink-0" aria-hidden />
                      </>
                    )
                    return (
                      <li key={lesson.id} className={lesson.id === nextLesson?.id ? "bg-[#fff8de]" : undefined}>
                        {preview ? (
                          open ? (
                            <Link
                              href={`/admin/content/lessons/${lesson.id}/preview`}
                              prefetch={false}
                              className={rowClass}
                            >
                              {row}
                            </Link>
                          ) : (
                            <div className={rowClass}>{row}</div>
                          )
                        ) : open ? (
                          <OpenLesson course={course} lessonId={lesson.id} className={rowClass}>
                            {row}
                          </OpenLesson>
                        ) : (
                          <Link
                            href={`/learn/${formation.slug}/${lesson.id}`}
                            className={rowClass}
                            prefetch={false}
                          >
                            {row}
                          </Link>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </details>
            )
          })}
        </section>
      )}
      {!preview && nextLesson && lockedCount > 0 && <UpgradeButton className="sm:w-fit" />}
    </div>
  )
}
