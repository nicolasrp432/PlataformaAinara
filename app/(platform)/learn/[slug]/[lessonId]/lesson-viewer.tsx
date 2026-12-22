"use client";

import { useState, useRef, useCallback, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  List,
  Send,
  Paperclip,
  Bot,
  Lock,
  PanelRightClose,
  PanelRightOpen,
} from "lucide-react";
import type { ContentType } from "@/types";
import { Button } from "@/components/ui/button";
import { SkillLinks } from "@/components/practice/skill-links";
import { UpgradeButton } from "@/components/access/upgrade-button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { addLessonComment, markLessonCompleted } from "./actions";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { RichText } from "@/components/ui/rich-text";
import { CommentThread, type ThreadedComment } from "@/components/comments/comment-thread";
import { useUserStore } from "@/lib/store/user-store";
import dynamic from "next/dynamic";

import { ClassMaterial } from "@/components/exercises/class-material";

const ChatPanel = dynamic(() => import("@/components/ai/chat-panel").then((mod) => mod.ChatPanel), {
  ssr: false,
  loading: () => <div className="h-full w-full shimmer rounded-xl" />,
});

const ExerciseViewer = dynamic(
  () => import("@/components/exercises/exercise-viewer").then((mod) => mod.ExerciseViewer),
  {
    ssr: false,
    loading: () => <div className="h-[400px] w-full shimmer rounded-xl" />,
  },
);

const QuizPlayer = dynamic(
  () => import("@/components/exercises/quiz-player").then((mod) => mod.QuizPlayer),
  {
    ssr: false,
    loading: () => <div className="h-[400px] w-full shimmer rounded-xl" />,
  },
);

interface LessonViewerProps {
  data: {
    lesson: {
      id: string;
      title: string;
      description: string | null;
      videoUrl: string | null;
      durationSeconds: number | null;
      xpReward: number;
      isCompleted: boolean;
      watchedSeconds: number;
      contentType: ContentType;
      transcript: string | null;
      resources: { title: string; url: string }[];
    };
    module: {
      id: string;
      title: string;
      order: number;
    };
    formation: {
      id: string;
      title: string;
      slug: string;
    };
    curriculum: Array<{
      id: string;
      title: string;
      order: number;
      lessons: Array<{
        id: string;
        title: string;
        isCompleted: boolean;
        isCurrent: boolean;
        /** Requiere acceso completo: se pinta con candado y no navega. */
        isLocked: boolean;
      }>;
    }>;
    previousLesson: { id: string; title: string } | null;
    nextLesson: { id: string; title: string; isLocked: boolean } | null;
    completedCount: number;
    progressPercent: number;
    totalCount: number;
    hasFullAccess: boolean;
    comments?: ThreadedComment[];
  };
  currentUserId: string;
}

type Curriculum = LessonViewerProps["data"]["curriculum"];

/* ── Anillo de progreso ──────────────────────────────────────────────── */

function ProgressRing({ value, size = 28 }: { value: number; size?: number }) {
  const stroke = 3;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden className="-rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-hairline" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - Math.min(100, Math.max(0, value)) / 100)}
        className="stroke-primary transition-[stroke-dashoffset] duration-500 ease-out"
      />
    </svg>
  );
}

/* ── Panel de Curriculum ─────────────────────────────────────────────── */

function CurriculumPanel({
  curriculum,
  formationSlug,
  progressPercent,
}: {
  curriculum: Curriculum;
  formationSlug: string;
  progressPercent: number;
}) {
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <ProgressRing value={progressPercent} size={36} />
        <div className="min-w-0">
          <p className="text-sm font-semibold leading-tight text-forest">{progressPercent}% completado</p>
          <p className="text-xs text-muted-foreground">Tu avance en el curso</p>
        </div>
      </div>

      <div className="space-y-1">
        {curriculum.map((mod) => {
          const hasCurrent = mod.lessons.some((l) => l.isCurrent);
          const done = mod.lessons.filter((l) => l.isCompleted).length;
          return (
            <details key={mod.id} open={hasCurrent || undefined} className="group">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-2 py-2 transition-colors hover:bg-secondary [&::-webkit-details-marker]:hidden">
                <ChevronRight
                  aria-hidden
                  className="size-3.5 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-90"
                />
                <span className="min-w-0 flex-1">
                  <span className="mitra-eyebrow block">Módulo {mod.order}</span>
                  <span className="block truncate text-sm font-semibold text-forest">{mod.title}</span>
                </span>
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                  {done}/{mod.lessons.length}
                </span>
              </summary>
              <ul className="mt-0.5 space-y-0.5 pb-2 pl-2">
                {mod.lessons.map((l, lessonIndex) => (
                  <li key={l.id}>
                    <Link
                      aria-current={l.isCurrent ? "page" : undefined}
                      prefetch={false}
                      // Una lección bloqueada sigue enlazando a su URL: la página
                      // responde con el muro de pago, que nombra la clase. Es más
                      // útil que un enlace muerto, y el servidor sigue siendo
                      // quien decide, así que no se puede colar nadie.
                      href={`/learn/${formationSlug}/${l.id}`}
                      className={cn(
                        "relative flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors",
                        l.isCurrent
                          ? "bg-secondary font-semibold text-forest before:absolute before:inset-y-2.5 before:left-0 before:w-0.5 before:rounded-full before:bg-primary"
                          : "text-foreground/80 hover:bg-secondary hover:text-forest",
                        l.isLocked && !l.isCurrent && "text-muted-foreground",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-5 shrink-0 items-center justify-center rounded-full text-3xs font-semibold tabular-nums",
                          l.isCompleted
                            ? "bg-success-soft text-success-strong"
                            : l.isCurrent
                              ? "bg-primary text-primary-foreground"
                              : "border border-hairline text-muted-foreground",
                        )}
                      >
                        {l.isCompleted ? <CheckCircle2 className="size-3.5" aria-hidden /> : lessonIndex + 1}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{l.title}</span>
                      {l.isLocked && !l.isCurrent && (
                        <Lock
                          className="size-3 shrink-0 text-muted-foreground"
                          aria-label="Requiere acceso completo"
                        />
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
      </div>
    </div>
  );
}

/* ── Panel de Comentarios ────────────────────────────────────────────── */

function CommentsPanel({
  comments,
  commentText,
  onCommentTextChange,
  onSubmit,
  isPending,
  currentUserId,
  lessonId,
  formationSlug,
}: {
  comments: ThreadedComment[];
  commentText: string;
  onCommentTextChange: (v: string) => void;
  onSubmit: (e: { preventDefault(): void }) => void;
  isPending: boolean;
  currentUserId: string;
  lessonId: string;
  formationSlug: string;
}) {
  return (
    <div className="space-y-4">
      <div className="mitra-surface p-4">
        <form onSubmit={onSubmit} className="space-y-2.5">
          <Textarea
            value={commentText}
            onChange={(e) => onCommentTextChange(e.target.value)}
            aria-label="Comentario público de la clase"
            placeholder="Comparte tu pregunta o reflexión con el grupo…"
            className="w-full resize-none rounded-xl border-hairline bg-background px-3.5 py-2.5 text-base sm:text-sm placeholder:text-muted-foreground/60 leading-relaxed"
            rows={3}
            disabled={isPending}
          />
          <div className="flex items-center justify-between border-t border-border/40 pt-2.5">
            <span className="text-xs text-muted-foreground">Visible para el grupo</span>
            <Button
              type="submit"
              size="sm"
              disabled={isPending || !commentText.trim()}
              className="ml-auto min-h-11 rounded-full px-5 text-xs"
            >
              <Send className="w-3.5 h-3.5 mr-1" />
              {isPending ? "Publicando..." : "Publicar"}
            </Button>
          </div>
        </form>
      </div>

      <div className="pt-1">
        <CommentThread
          comments={comments}
          currentUserId={currentUserId}
          lessonId={lessonId}
          slug={formationSlug}
        />
      </div>
    </div>
  );
}

/* ── Panel de Asistente IA ───────────────────────────────────────────── */

function AssistantPanel({
  lessonId,
  formationId,
  hasAccess,
  className,
}: {
  lessonId: string;
  hasAccess: boolean;
  formationId: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mitra-surface flex flex-col p-4",
        className,
      )}
    >
      {hasAccess ? (
        <ChatPanel lessonId={lessonId} formationId={formationId} className="flex-1" />
      ) : (
        <div className="space-y-4 p-4">
          <Bot className="h-7 w-7 text-primary" />
          <h3 className="text-xl">Acompaña tu aprendizaje.</h3>
          <p className="text-sm text-muted-foreground">
            El asistente contextual está incluido con el acceso completo a Mitra. Puedes seguir
            disfrutando de esta clase de muestra.
          </p>
          <UpgradeButton className="sm:w-fit" />
        </div>
      )}
    </div>
  );
}

/* ── Panel de Recursos ───────────────────────────────────────────────── */

function ResourcesPanel({
  resources,
  transcript,
}: {
  resources: { title: string; url: string }[];
  transcript: string | null;
}) {
  return (
    <div className="space-y-5">
      {resources.length > 0 ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {resources.map((resource) => (
            <li key={resource.url}>
              <a
                href={resource.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mitra-surface flex h-full items-start gap-3 p-4 text-sm font-medium transition-colors hover:bg-secondary"
              >
                <Paperclip className="h-4 w-4 shrink-0 text-primary" />
                <span className="break-words">
                  {resource.title}
                  <span className="mt-1 block text-xs font-normal text-muted-foreground">
                    Abrir material ↗
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mitra-surface p-5 text-sm text-muted-foreground">
          Esta lección no tiene materiales descargables añadidos.
        </p>
      )}
      {transcript && (
        <section className="mitra-surface space-y-3 p-5">
          <h3 className="font-semibold">Texto de la lección</h3>
          <RichText text={transcript} />
        </section>
      )}
    </div>
  );
}

/* ── Componente Principal LessonViewer ───────────────────────────────── */

export function LessonViewer({ data, currentUserId }: LessonViewerProps) {
  const router = useRouter();
  const { markLessonComplete, addXP } = useUserStore();
  const [lessonCompleted, setLessonCompleted] = useState(data.lesson.isCompleted);
  useEffect(() => {
    setLessonCompleted(data.lesson.isCompleted);
  }, [data.lesson.isCompleted]);
  const [isSaving, setIsSaving] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [comments, setComments] = useState(data.comments || []);
  const [isPending, startTransition] = useTransition();
  const latestPositionRef = useRef<number | null>(null);
  const lastPersistedRef = useRef(0);
  const completionPendingRef = useRef(false);
  const progressQueueRef = useRef(Promise.resolve());

  // Bottom-sheet state (mobile)
  const [openContenido, setOpenContenido] = useState(false);
  // Modo enfoque (escritorio): pliega el temario y el menú lateral, y deja el vídeo a todo el ancho.
  const [focusMode, setFocusMode] = useState(false);
  // El menú lateral vive en el layout: se oculta por CSS y se restaura al salir de la clase.
  useEffect(() => {
    document.documentElement.toggleAttribute("data-lesson-focus", focusMode);
    return () => document.documentElement.removeAttribute("data-lesson-focus");
  }, [focusMode]);
  useEffect(() => {
    setComments(data.comments || []);
  }, [data.comments]);

  const {
    lesson,
    module,
    formation,
    curriculum,
    previousLesson,
    nextLesson,
    completedCount,
    totalCount,
    progressPercent,
  } = data;

  const totalCommentCount = comments.reduce((acc, c) => acc + 1 + (c.replies?.length ?? 0), 0);

  const handleCommentSubmit = (e: { preventDefault(): void }) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed) return;

    const optimistic: ThreadedComment = {
      id: `temp-${Date.now()}`,
      content: trimmed,
      created_at: new Date().toISOString(),
      user_id: currentUserId,
      parent_id: null,
      profiles: null,
      reactions: {},
      replies: [],
    };
    setComments((prev) => [optimistic, ...prev]);
    setCommentText("");

    const formData = new FormData();
    formData.append("content", trimmed);

    startTransition(async () => {
      const result = await addLessonComment(formData, lesson.id, formation.slug).catch(() => ({
        error: "No se pudo publicar el comentario. Revisa la conexión.",
      }));
      if (result?.error) {
        toast.error(result.error);
        setComments((prev) => prev.filter((c) => c.id !== optimistic.id));
        setCommentText(trimmed);
        return;
      }
      router.refresh();
    });
  };

  const persistPosition = useCallback(
    (watchedSeconds: number) => {
      lastPersistedRef.current = Date.now();
      progressQueueRef.current = progressQueueRef.current
        .then(async () => {
          const res = await fetch("/api/progress", {
            method: "POST",
            keepalive: true,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ lessonId: lesson.id, watchedSeconds }),
          });
          if (!res.ok) throw new Error();
          if (latestPositionRef.current === watchedSeconds) latestPositionRef.current = null;
        })
        .catch(() => {
          toast.error("No se pudo guardar tu posición. Comprueba la conexión.", {
            id: "save-progress",
          });
        });
    },
    [lesson.id],
  );

  useEffect(() => {
    function flush() {
      if (latestPositionRef.current !== null) persistPosition(latestPositionRef.current);
    }
    function onVisibilityChange() {
      if (document.visibilityState === "hidden") flush();
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("online", flush);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("online", flush);
      flush();
    };
  }, [persistPosition]);

  const saveProgress = useCallback(
    (watchedSeconds: number, immediate = false) => {
      latestPositionRef.current = watchedSeconds;
      if (immediate || Date.now() - lastPersistedRef.current >= 9500)
        persistPosition(watchedSeconds);
    },
    [persistPosition],
  );

  const handleMarkComplete = useCallback(
    async (advance = true) => {
      if (completionPendingRef.current || lessonCompleted) return;
      completionPendingRef.current = true;
      setIsSaving(true);
      try {
        const result = await markLessonCompleted(lesson.id, formation.slug);
        if (!("success" in result)) {
          toast.error(result.error);
          return;
        }
        setLessonCompleted(true);
        markLessonComplete(lesson.id);
        if (!result.alreadyCompleted) {
          addXP(result.xpEarned ?? 0, result.leveledUp ?? false);
          toast.success(
            result.xpEarned ? `Clase completada · +${result.xpEarned} XP` : "Clase completada",
            {
              description: result.leveledUp
                ? "Has subido de nivel."
                : "Continúa integrando tu aprendizaje.",
            },
          );
          if (result.certificateIssued)
            toast.success("Tu certificado está disponible en el perfil.");
        }
        router.refresh();
        if (advance && nextLesson && !nextLesson.isLocked)
          router.push(`/learn/${formation.slug}/${nextLesson.id}`);
      } catch {
        toast.error("No se pudo completar la lección. Inténtalo de nuevo.");
      } finally {
        completionPendingRef.current = false;
        setIsSaving(false);
      }
    },
    [lesson.id, lessonCompleted, formation.slug, markLessonComplete, addXP, router, nextLesson],
  );

  const handleVideoProgress = useCallback(
    (currentTime: number, _duration: number, immediate?: boolean) =>
      saveProgress(Math.floor(currentTime), immediate),
    [saveProgress],
  );

  const handleVideoComplete = useCallback(() => {
    if (!lessonCompleted) void handleMarkComplete(false);
  }, [lessonCompleted, handleMarkComplete]);

  const canMarkComplete =
    !lessonCompleted &&
    lesson.contentType !== "exercise" &&
    lesson.contentType !== "quiz" &&
    (lesson.contentType === "text"
      ? Boolean(lesson.transcript || lesson.description)
      : Boolean(lesson.videoUrl));

  const showStage =
    (lesson.contentType === "video" || lesson.contentType === "audio") && Boolean(lesson.videoUrl);
  const showSummary =
    Boolean(lesson.description) &&
    !["text", "exercise"].includes(lesson.contentType) &&
    lesson.description?.trim() !== lesson.transcript?.trim();
  const tabTrigger =
    "relative shrink-0 rounded-none bg-transparent px-0 pb-3 pt-2 text-sm font-medium text-muted-foreground shadow-none after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:origin-left after:scale-x-0 after:rounded-full after:bg-primary after:transition-transform after:duration-200 hover:text-forest data-[state=active]:bg-transparent data-[state=active]:text-forest data-[state=active]:shadow-none data-[state=active]:after:scale-x-100";

  return (
    <div className="min-h-screen [overflow-wrap:anywhere]">
      {/* ── Barra superior ────────────────────────────────────── */}
      <header className="sticky top-0 z-30 border-b border-hairline bg-[var(--color-background)]/90 backdrop-blur-xl">
        <div className="flex h-14 items-center justify-between gap-3 px-3 sm:px-6">
          <nav aria-label="Ubicación" className="flex min-w-0 items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="size-11 shrink-0 rounded-full p-0 text-muted-foreground hover:text-forest"
              asChild
            >
              <Link href={`/formations/${formation.slug}`} aria-label="Volver al temario del curso">
                <ArrowLeft className="size-[18px]" />
              </Link>
            </Button>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-semibold text-forest">{formation.title}</p>
              <p className="hidden truncate text-xs text-muted-foreground sm:block">
                Módulo {module.order} · {module.title}
              </p>
            </div>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5">
            <div
              className="mr-1 hidden items-center gap-2 md:flex"
              role="img"
              aria-label={`${completedCount} de ${totalCount} clases completadas`}
            >
              <ProgressRing value={progressPercent} />
              <span className="text-xs font-medium tabular-nums text-muted-foreground">
                {completedCount}/{totalCount}
              </span>
            </div>
            {data.hasFullAccess && (
              <Button asChild variant="ghost" className="hidden min-h-11 rounded-full text-sm lg:inline-flex">
                <Link href="/taberna">Comunidad</Link>
              </Button>
            )}
            <Button
              variant="outline"
              className="hidden min-h-11 rounded-full px-4 text-sm lg:inline-flex"
              onClick={() => setFocusMode((v) => !v)}
              aria-pressed={focusMode}
            >
              {focusMode ? (
                <PanelRightOpen size={16} aria-hidden />
              ) : (
                <PanelRightClose size={16} aria-hidden />
              )}
              {focusMode ? "Temario" : "Enfoque"}
            </Button>
            <Button
              variant="outline"
              className="min-h-11 rounded-full px-4 text-sm lg:hidden"
              onClick={() => setOpenContenido(true)}
            >
              <List size={16} aria-hidden /> Temario
            </Button>
          </div>
        </div>
        <Progress
          aria-label="Progreso del curso"
          value={progressPercent}
          className="h-0.5 rounded-none bg-transparent md:hidden"
        />
      </header>

      <div className={cn("lg:grid", focusMode ? "lg:grid-cols-1" : "lg:grid-cols-[minmax(0,1fr)_21rem]")}>
        {/* ── Contenido ─────────────────────────────────────── */}
        <main className="min-w-0">
          {showStage ? (
            <div className="mitra-stage overflow-hidden">
              <div
                className={cn(
                  "mx-auto transition-[max-width] duration-300 ease-out",
                  lesson.contentType === "audio"
                    ? "max-w-3xl px-4 py-8 sm:px-6"
                    : "lg:px-6 lg:py-6 " +
                      // El reproductor nunca supera la altura visible: así el título queda a la vista.
                      (focusMode
                        ? "lg:max-w-[min(1400px,calc((100dvh-9rem)*1.7778+3rem))]"
                        : "lg:max-w-[min(1120px,calc((100dvh-9rem)*1.7778+3rem))]"),
                )}
              >
                <div
                  className={cn(
                    "overflow-hidden",
                    lesson.contentType === "video" && "lg:rounded-3xl lg:shadow-[0_24px_64px_#00000066] lg:ring-1 lg:ring-white/10",
                  )}
                >
                  <ClassMaterial
                    lesson={lesson}
                    onProgress={handleVideoProgress}
                    onComplete={handleVideoComplete}
                  />
                </div>
              </div>
            </div>
          ) : null}

          <div className="mx-auto max-w-3xl space-y-8 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-8 sm:px-6 lg:pb-16">
            <div className="space-y-3">
              <p className="mitra-eyebrow">
                Módulo {module.order} · {module.title}
              </p>
              <h1 className="font-display text-3xl font-medium leading-[1.1] tracking-tight text-forest sm:text-4xl">
                {lesson.title}
              </h1>
              {lessonCompleted ? (
                <p className="inline-flex items-center gap-2 text-sm font-medium text-success-strong">
                  <CheckCircle2 size={16} aria-hidden /> Clase completada
                </p>
              ) : lesson.contentType === "quiz" ? (
                <p className="text-sm text-muted-foreground">
                  Responde las preguntas y aprueba para completar la clase.
                </p>
              ) : (
                lesson.xpReward > 0 && (
                  <p className="text-sm text-muted-foreground">+{lesson.xpReward} XP al completar</p>
                )
              )}
            </div>

            {lesson.contentType === "exercise" ? (
              <ExerciseViewer
                userId={currentUserId}
                canShare={data.hasFullAccess}
                lesson={{
                  id: lesson.id,
                  title: lesson.title,
                  description: lesson.description,
                  transcript: lesson.transcript,
                  xpReward: lesson.xpReward,
                  isCompleted: lessonCompleted,
                }}
                isCompleted={lessonCompleted}
                onComplete={() => handleMarkComplete()}
                isSaving={isSaving}
              />
            ) : lesson.contentType === "quiz" ? (
              <QuizPlayer
                lessonId={lesson.id}
                formationSlug={formation.slug}
                formationId={formation.id}
                onPassed={(xp, leveledUp) => {
                  if (xp > 0) addXP(xp, leveledUp);
                  setLessonCompleted(true);
                  markLessonComplete(lesson.id);
                  router.refresh();
                }}
              />
            ) : !showStage ? (
              <div className="[&_article]:px-0">
                <ClassMaterial
                  lesson={lesson}
                  onProgress={handleVideoProgress}
                  onComplete={handleVideoComplete}
                />
              </div>
            ) : null}

            <nav
              aria-label="Avance de la clase"
              className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-2 border-t border-hairline bg-[var(--color-background)]/95 p-3 max-lg:!m-0 pb-[calc(.75rem+env(safe-area-inset-bottom))] backdrop-blur-xl lg:static lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none"
            >
              {previousLesson ? (
                <Button asChild variant="outline" className="min-h-11 rounded-full px-4">
                  <Link href={`/learn/${formation.slug}/${previousLesson.id}`}>
                    <ChevronLeft size={16} aria-hidden /> <span className="max-[370px]:sr-only">Anterior</span>
                  </Link>
                </Button>
              ) : (
                <span />
              )}
              {canMarkComplete ? (
                <Button
                  className="min-h-11 rounded-full px-6"
                  disabled={isSaving}
                  onClick={() => handleMarkComplete()}
                >
                  <CheckCircle2 size={16} aria-hidden />
                  {isSaving
                    ? "Guardando…"
                    : lesson.contentType === "text"
                      ? "Terminé de leer"
                      : lesson.contentType === "audio"
                        ? "Ya lo escuché"
                        : "Completar"}
                </Button>
              ) : nextLesson ? (
                <Button
                  asChild
                  // Con un ejercicio o cuestionario pendiente, la acción principal es completarlo.
                  variant={lessonCompleted ? "default" : "outline"}
                  className="min-h-11 rounded-full px-6"
                >
                  <Link href={`/learn/${formation.slug}/${nextLesson.id}`}>
                    {nextLesson.isLocked && <Lock size={16} aria-label="Requiere acceso completo" />}
                    Siguiente <ChevronRight size={16} aria-hidden />
                  </Link>
                </Button>
              ) : (
                <Button asChild variant="outline" className="min-h-11 rounded-full px-6">
                  <Link href={`/formations/${formation.slug}`}>Volver al curso</Link>
                </Button>
              )}
            </nav>

            {lessonCompleted && (
              <details className="rounded-2xl bg-forest-soft p-4 text-forest">
                <summary className="min-h-11 cursor-pointer py-2 font-semibold">
                  Llevarlo a mi día · Elegir una práctica
                </summary>
                <p className="mb-3 text-sm">
                  Prueba una habilidad en una situación real. La clase ya está completada.
                </p>
                <SkillLinks />
              </details>
            )}

            {/* Pestañas subrayadas */}
            <Tabs key={lesson.id} defaultValue={showSummary ? "summary" : "comments"} className="w-full">
              <TabsList className="flex h-auto w-full justify-start gap-6 overflow-x-auto rounded-none border-b border-hairline bg-transparent p-0">
                {showSummary && (
                  <TabsTrigger value="summary" className={tabTrigger}>
                    Resumen
                  </TabsTrigger>
                )}
                <TabsTrigger value="comments" className={tabTrigger}>
                  Comunidad
                  <span className="ml-1.5 text-xs tabular-nums text-muted-foreground">{totalCommentCount}</span>
                </TabsTrigger>
                <TabsTrigger value="assistant" className={tabTrigger}>
                  Asistente
                </TabsTrigger>
                <TabsTrigger value="resources" className={tabTrigger}>
                  Recursos
                </TabsTrigger>
              </TabsList>

              {showSummary && (
                <TabsContent value="summary" className="mt-6 outline-none">
                  <RichText
                    text={lesson.description ?? ""}
                    className="text-sm leading-relaxed text-foreground/80 sm:text-base"
                  />
                </TabsContent>
              )}

              <TabsContent value="comments" className="mt-6 outline-none">
                <CommentsPanel
                  comments={comments}
                  commentText={commentText}
                  onCommentTextChange={setCommentText}
                  onSubmit={handleCommentSubmit}
                  isPending={isPending}
                  currentUserId={currentUserId}
                  lessonId={lesson.id}
                  formationSlug={formation.slug}
                />
              </TabsContent>

              <TabsContent value="assistant" className="mt-6 outline-none">
                <AssistantPanel
                  hasAccess={data.hasFullAccess}
                  lessonId={lesson.id}
                  formationId={formation.id}
                  className="h-[440px]"
                />
              </TabsContent>

              <TabsContent value="resources" className="mt-6 outline-none">
                <ResourcesPanel
                  resources={lesson.resources}
                  transcript={
                    ["text", "exercise"].includes(lesson.contentType) ? null : lesson.transcript
                  }
                />
              </TabsContent>
            </Tabs>
          </div>
        </main>

        {/* ── Temario (escritorio) ──────────────────────────── */}
        {!focusMode && (
          <aside className="hidden border-l border-hairline bg-card/60 lg:block">
            <div className="sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto overscroll-contain p-5">
              <h2 className="mitra-eyebrow mb-4">Temario</h2>
              <CurriculumPanel
                curriculum={curriculum}
                formationSlug={formation.slug}
                progressPercent={progressPercent}
              />
            </div>
          </aside>
        )}
      </div>

      {/* ── Temario (móvil) ─────────────────────────────────── */}
      <Sheet open={openContenido} onOpenChange={setOpenContenido}>
        <SheetContent
          side="bottom"
          className="max-h-[85vh] rounded-t-3xl"
          contentClassName="px-4 pb-6"
        >
          <SheetHeader className="pb-2">
            <SheetTitle className="text-left font-display text-lg font-medium text-forest">
              Temario
            </SheetTitle>
            <SheetDescription className="sr-only">
              Navega por las lecciones y consulta tu progreso en el curso.
            </SheetDescription>
          </SheetHeader>
          <div
            className="max-h-[70vh] overflow-y-auto pb-4"
            onClick={(e) => {
              const target = e.target as HTMLElement;
              if (target.closest("a")) setOpenContenido(false);
            }}
          >
            <CurriculumPanel
              curriculum={curriculum}
              formationSlug={formation.slug}
              progressPercent={progressPercent}
            />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
