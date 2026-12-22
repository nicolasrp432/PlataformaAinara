import Link from "next/link";
import Image from "next/image";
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
} from "lucide-react";
import { MediaImage } from "@/components/media/media-image";
import { buttonVariants } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { UpgradeButton } from "@/components/access/upgrade-button";
import { MENTOR_PROFILE } from "@/lib/mentor";
import { classDuration, difficultyLabels, playbackTime } from "@/lib/learning";
import type { getFormationBySlug } from "@/lib/data-access";
import { OpenLesson } from "../open-lesson";

type Formation = NonNullable<Awaited<ReturnType<typeof getFormationBySlug>>>;
const formats: Record<string, [string, typeof Video]> = {
  video: ["Vídeo", Video],
  audio: ["Audio", Headphones],
  text: ["Lectura", FileText],
  exercise: ["Ejercicio", NotebookPen],
  quiz: ["Cuestionario", ListChecks],
};

function countClasses(n: number) {
  return `${n} ${n === 1 ? "clase" : "clases"}`;
}

export function FormationDetail({
  formation,
  preview = false,
}: {
  formation: Formation;
  preview?: boolean;
}) {
  const { lessonsCount, nextLesson, isCompleted, progress } = formation;
  const completed = new Set(formation.completedLessons);
  const unlocked = new Set(formation.unlockedLessons);
  const first = formation.unlockedLessons[0];
  const lockedCount = lessonsCount - unlocked.size;
  const course = {
    id: formation.id,
    slug: formation.slug,
    isEnrolled: formation.isEnrolled,
  };
  const actionClass = buttonVariants({
    className:
      "w-full sm:w-fit min-h-12 h-auto rounded-full whitespace-normal text-center",
  });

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
      {/* Mismo escenario oscuro que el visor: entrar en la clase no cambia de mundo. */}
      <header className="relative overflow-hidden rounded-3xl bg-stage text-white shadow-[0_16px_48px_#0e1a2a33]">
        <div aria-hidden className="absolute inset-0 z-0 opacity-80">
          <MediaImage
            src={formation.thumbnail_url}
            seed={formation.slug}
            alt=""
            fill
            sizes="(min-width: 1024px) 1024px, 100vw"
            priority
            className="object-cover"
          />
        </div>
        <div
          aria-hidden
          className="absolute inset-0 z-10 bg-gradient-to-t from-stage via-stage/85 to-stage/70 sm:bg-gradient-to-r sm:to-transparent"
        />
        <div className="relative z-20 flex min-h-[24rem] flex-col justify-end gap-6 p-6 sm:max-w-2xl sm:p-10">
          <div className="space-y-3">
            <p className="text-sm font-medium text-white/75">
              {[
                difficultyLabels[formation.difficulty],
                countClasses(lessonsCount),
                formation.duration_minutes > 0 &&
                  classDuration(formation.duration_minutes * 60),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <h1 className="font-display text-4xl font-medium leading-[1.05] tracking-tight !text-white sm:text-6xl">
              {formation.title}
            </h1>
          </div>
          {nextLesson ? (
            <div className="space-y-4">
              <p className="font-medium">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-primary-soft">
                  {nextLesson.position > 0 ? "En curso" : "Siguiente clase"}
                </span>
                {nextLesson.title}
                {nextLesson.duration > 0 && (
                  <span className="text-sm text-white/70">
                    {" "}
                    · {classDuration(nextLesson.duration)}
                  </span>
                )}
              </p>
              {preview ? (
                <Link
                  href={`/admin/content/lessons/${nextLesson.id}/preview`}
                  className={actionClass}
                >
                  <Play aria-hidden size={16} /> Previsualizar clase
                </Link>
              ) : (
                <OpenLesson
                  course={course}
                  lessonId={nextLesson.id}
                  className={actionClass}
                >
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
            <OpenLesson
              course={course}
              lessonId={first}
              className={actionClass}
            >
              Repasar curso
            </OpenLesson>
          ) : lessonsCount ? (
            <div className="space-y-2">
              <p className="text-sm">
                {unlocked.size
                  ? "Has completado las clases disponibles con tu acceso."
                  : "Este curso requiere acceso completo."}
              </p>
              <UpgradeButton className="sm:w-fit" />
            </div>
          ) : (
            <p>Aún no hay clases publicadas. Puedes explorar otros cursos.</p>
          )}
          {lockedCount > 0 && (
            <p className="flex items-start gap-2 text-sm text-white/75">
              <Lock aria-hidden className="size-4 shrink-0" />
              {countClasses(unlocked.size)} gratis. {countClasses(lockedCount)}{" "}
              {lockedCount === 1 ? "requiere" : "requieren"} acceso completo.
            </p>
          )}
          {formation.isEnrolled && lessonsCount > 0 && (
            <div className="max-w-sm space-y-2 text-sm text-white/80">
              <div className="flex justify-between gap-2">
                <span>
                  {isCompleted
                    ? "Curso completado"
                    : `${completed.size} de ${lessonsCount} completadas`}
                </span>
                <span className="tabular-nums">{progress}%</span>
              </div>
              <Progress
                aria-label="Progreso del curso"
                value={progress}
                className="h-1 bg-white/20"
              />
            </div>
          )}
        </div>
      </header>
      <div className="grid items-start gap-8 pt-2 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-12">
        <aside className="space-y-5 lg:sticky lg:top-8 lg:order-last">
          {formation.description && (
            <p className="whitespace-pre-line leading-relaxed text-muted-foreground">
              {formation.description}
            </p>
          )}
          <div className="flex items-center gap-3 border-t border-hairline pt-5 text-sm">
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
        </aside>
        {lessonsCount > 0 && (
          <section className="space-y-3">
            <h2 className="font-display text-2xl font-medium text-forest">
              Temario
            </h2>
            {formation.modules.map((module, index) => {
              const active = module.lessons.some(
                (lesson) => lesson.id === nextLesson?.id,
              );
              return (
                <details
                  key={module.id}
                  open={active || (!nextLesson && index === 0)}
                  className="mitra-surface group overflow-hidden"
                >
                  <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 p-4 text-forest hover:bg-forest-soft">
                    <span className="flex-1">
                      <span className="block text-xs text-muted-foreground">
                        Módulo {index + 1} ·{" "}
                        {countClasses(module.lessons.length)}
                      </span>
                      <span className="font-semibold">{module.title}</span>
                    </span>
                    <ChevronDown
                      aria-hidden
                      className="size-5 shrink-0 group-open:rotate-180"
                    />
                  </summary>
                  <ul>
                    {module.lessons.map((lesson) => {
                      const open = unlocked.has(lesson.id);
                      const done = completed.has(lesson.id);
                      const [label, Icon] =
                        formats[lesson.content_type ?? "video"] ??
                        formats.video;
                      const rowClass =
                        "flex w-full min-h-14 items-center gap-3 border-t border-hairline px-4 py-3 text-left hover:bg-forest-soft";
                      const row = (
                        <>
                          {open ? (
                            done ? (
                              <CircleCheck
                                aria-hidden
                                className="size-5 shrink-0 text-success-strong"
                              />
                            ) : (
                              <Icon
                                aria-hidden
                                className="size-5 shrink-0 text-primary-strong"
                              />
                            )
                          ) : (
                            <Lock aria-hidden className="size-5 shrink-0" />
                          )}
                          <span className="min-w-0 flex-1 text-sm font-medium">
                            {lesson.title}
                            <span className="mt-1 block text-xs font-normal text-muted-foreground">
                              {[
                                label,
                                !!lesson.duration_seconds &&
                                  classDuration(lesson.duration_seconds),
                                done && "Completada",
                                !open
                                  ? "Requiere acceso completo"
                                  : !formation.hasFullAccess && "Gratis",
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          </span>
                          <ChevronRight
                            className="size-4 shrink-0"
                            aria-hidden
                          />
                        </>
                      );
                      return (
                        <li
                          key={lesson.id}
                          className={
                            lesson.id === nextLesson?.id
                              ? "bg-primary/10"
                              : undefined
                          }
                        >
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
                            <OpenLesson
                              course={course}
                              lessonId={lesson.id}
                              className={rowClass}
                            >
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
                      );
                    })}
                  </ul>
                </details>
              );
            })}
          </section>
        )}
      </div>
      {!preview && nextLesson && lockedCount > 0 && (
        <UpgradeButton className="sm:w-fit" />
      )}
    </div>
  );
}
