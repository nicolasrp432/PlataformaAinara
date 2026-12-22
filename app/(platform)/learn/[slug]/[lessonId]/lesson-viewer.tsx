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
  MessageSquare,
  Send,
  Paperclip,
  Bot,
  Lightbulb,
  Lock,
} from "lucide-react";
import type { ContentType } from "@/types";
import { Button } from "@/components/ui/button";
import { SkillLinks } from "@/components/practice/skill-links";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { UpgradeButton } from "@/components/access/upgrade-button";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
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
    <div className="space-y-4">
      {/* Progress */}
      <div className="rounded-xl border border-primary/20 bg-primary/5 p-3">
        <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
          <span className="text-muted-foreground uppercase tracking-wider">Tu Progreso</span>
          <span className="text-primary-strong">{progressPercent}%</span>
        </div>
        <Progress aria-label="Progreso del curso" value={progressPercent} className="h-1.5" />
      </div>

      {/* Modules */}
      <div className="space-y-3.5">
        {curriculum.map((mod) => (
          <div key={mod.id} className="space-y-1.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground px-1">
              Módulo {mod.order}: {mod.title}
            </h4>
            <div className="space-y-1">
              {mod.lessons.map((l, lessonIndex) => (
                <Link
                  key={l.id}
                  aria-current={l.isCurrent ? "page" : undefined}
                  prefetch={false}
                  // Una lección bloqueada sigue enlazando a su URL: la página
                  // responde con el muro de pago, que nombra la clase. Es más
                  // útil que un enlace muerto, y el servidor sigue siendo
                  // quien decide, así que no se puede colar nadie.
                  href={`/learn/${formationSlug}/${l.id}`}
                  className={cn(
                    "flex min-h-11 items-center gap-2.5 p-2 rounded-lg text-sm font-medium transition-[transform,background-color,border-color,color,box-shadow,opacity]",
                    l.isCurrent
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : l.isLocked
                        ? "text-muted-foreground hover:bg-primary/5"
                        : "hover:bg-primary/5 text-foreground hover:text-primary",
                  )}
                >
                  <div
                    className={cn(
                      "w-5 h-5 rounded-full flex items-center justify-center text-3xs font-semibold shrink-0 transition-colors",
                      l.isCompleted
                        ? "bg-success-soft text-success-strong dark:text-success"
                        : l.isCurrent
                          ? "bg-white/20 text-primary-foreground"
                          : "bg-muted text-muted-foreground",
                    )}
                  >
                    {l.isCompleted ? <CheckCircle2 className="h-3.5 w-3.5" /> : lessonIndex + 1}
                  </div>
                  <span
                    className={cn(
                      "truncate flex-1 text-xs",
                      l.isCurrent ? "text-primary-foreground font-semibold" : "text-foreground",
                      l.isLocked && !l.isCurrent && "text-muted-foreground",
                    )}
                  >
                    {l.title}
                  </span>
                  {l.isLocked && !l.isCurrent && (
                    <Lock
                      className="h-3 w-3 shrink-0 text-muted-foreground"
                      aria-label="Requiere acceso completo"
                    />
                  )}
                </Link>
              ))}
            </div>
          </div>
        ))}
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
      <div className="bg-card/70 border border-border rounded-xl p-3.5 shadow-sm">
        <form onSubmit={onSubmit} className="space-y-2.5">
          <Textarea
            value={commentText}
            onChange={(e) => onCommentTextChange(e.target.value)}
            aria-label="Comentario público de la clase"
            placeholder="Comparte tu pregunta o reflexión con el grupo…"
            className="w-full resize-none rounded-lg border-border bg-background px-3.5 py-2.5 text-base sm:text-sm placeholder:text-muted-foreground/60 leading-relaxed"
            rows={3}
            disabled={isPending}
          />
          <div className="flex items-center justify-between border-t border-border/40 pt-2.5">
            <span className="text-xs text-muted-foreground">Visible para el grupo</span>
            <Button
              type="submit"
              size="sm"
              disabled={isPending || !commentText.trim()}
              className="rounded-lg px-4 min-h-11 text-xs bg-primary hover:bg-primary/90 text-primary-foreground ml-auto"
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
        "flex flex-col border border-border rounded-xl p-3.5 bg-card/60 shadow-sm",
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
                className="flex h-full items-start gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm font-medium hover:bg-primary/10"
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
        <p className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">
          Esta lección no tiene materiales descargables añadidos.
        </p>
      )}
      {transcript && (
        <section className="space-y-3 rounded-xl border border-border bg-card p-5">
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

  return (
    <div className="min-h-screen bg-background [overflow-wrap:anywhere]">
      {/* ── Top Header ────────────────────────────────────────── */}
      <header className="sticky top-0 z-30 bg-card/95 backdrop-blur-xl border-b border-[#dee5da]">
        <div className="flex items-center justify-between h-14 px-3 sm:px-6 gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Button
              variant="ghost"
              size="sm"
              className="shrink-0 text-muted-foreground hover:text-foreground px-2 sm:px-2.5 rounded-lg h-11 min-w-11"
              asChild
            >
              <Link href={`/formations/${formation.slug}`} aria-label="Volver al temario del curso">
                <ArrowLeft className="h-4 w-4" />
                <span className="hidden sm:inline ml-1 text-xs font-semibold">Formación</span>
              </Link>
            </Button>
            <Separator orientation="vertical" className="h-4 bg-border shrink-0 hidden sm:block" />
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-semibold truncate max-w-[170px] sm:max-w-[260px] md:max-w-[360px] text-foreground">
                {formation.title}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden md:flex items-center gap-2">
              <span className="text-2xs font-medium text-muted-foreground">
                {completedCount}/{totalCount}
              </span>
              <Progress
                aria-label="Progreso del curso"
                value={progressPercent}
                className="w-24 h-1.5"
              />
            </div>

            <Button
              variant="outline"
              className="min-h-11 rounded-full border-[#b8c5bd] px-3 text-[#193f38] lg:hidden"
              onClick={() => setOpenContenido(true)}
            >
              <List size={16} aria-hidden /> Temario
            </Button>
            {data.hasFullAccess && (
              <Button asChild variant="outline" className="hidden min-h-11 lg:inline-flex">
                <Link href="/taberna">Comunidad</Link>
              </Button>
            )}
          </div>
        </div>
        <Progress aria-label="Progreso del curso" value={progressPercent} className="h-1 rounded-none md:hidden" />
      </header>

      <div className="flex">
        {/* ── Main Content Area ──────────────────────────────── */}
        <main className="min-w-0 flex-1">
          <div className="mx-auto max-w-4xl space-y-2 px-4 py-6">
            <p className="text-xs font-semibold text-[#416857] sm:text-sm">
              Módulo {module.order} · {module.title}
            </p>
            <h1 className="font-display text-3xl leading-tight tracking-tight text-[#193f38] sm:text-4xl">{lesson.title}</h1>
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
          ) : (
            <ClassMaterial
              lesson={lesson}
              onProgress={handleVideoProgress}
              onComplete={handleVideoComplete}
            />
          )}

          <div className="mx-auto max-w-4xl space-y-5 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-5 lg:pb-10">
            {lesson.description &&
              !["text", "exercise"].includes(lesson.contentType) &&
              lesson.description.trim() !== lesson.transcript?.trim() && (
                <Card className="border border-border bg-card/70 rounded-xl shadow-sm">
                  <CardHeader className="pb-2 pt-3.5 px-4 sm:px-5 border-b border-border/40">
                    <CardTitle className="text-xs sm:text-sm font-semibold text-foreground flex items-center gap-1.5">
                      <Lightbulb className="h-4 w-4 text-primary" />
                      Sobre esta clase
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 sm:p-5">
                    <RichText
                      text={lesson.description}
                      className="text-xs leading-relaxed text-muted-foreground sm:text-sm"
                    />
                  </CardContent>
                </Card>
              )}

            <nav
              aria-label="Avance de la clase"
              className="fixed inset-x-0 bottom-0 z-30 flex flex-wrap items-center justify-between gap-2 border-t border-[#dee5da] bg-card p-3 pb-[calc(.75rem+env(safe-area-inset-bottom))] lg:static lg:bg-transparent lg:px-0"
            >
              {previousLesson && (
                <Button asChild variant="outline" className="min-h-11 px-3">
                  <Link href={`/learn/${formation.slug}/${previousLesson.id}`}>
                    <ChevronLeft size={16} aria-hidden /> <span className="max-[370px]:sr-only">Anterior</span>
                  </Link>
                </Button>
              )}
              {canMarkComplete ? (
                <Button
                  className="ml-auto min-h-11 px-3"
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
                <Button asChild className="ml-auto min-h-11 px-3">
                  <Link href={`/learn/${formation.slug}/${nextLesson.id}`}>
                    {nextLesson.isLocked && (
                      <Lock size={16} aria-label="Requiere acceso completo" />
                    )}
                    Siguiente <ChevronRight size={16} aria-hidden />
                  </Link>
                </Button>
              ) : (
                <Button asChild variant="outline" className="ml-auto min-h-11 px-3">
                  <Link href={`/formations/${formation.slug}`}>Volver al curso</Link>
                </Button>
              )}
            </nav>
            {lessonCompleted && (
              <details className="rounded-2xl bg-[#dfeee0] p-4 text-[#193f38]">
                <summary className="min-h-11 cursor-pointer py-2 font-semibold">
                  Llevarlo a mi día · Elegir una práctica
                </summary>
                <p className="mb-3 text-sm">Prueba una habilidad en una situación real. La clase ya está completada.</p>
                <SkillLinks />
              </details>
            )}

            {/* Interactive Tabs */}
            <Tabs defaultValue="comments" className="w-full">
              <TabsList className="grid h-auto w-full grid-cols-3 gap-1 rounded-2xl bg-card p-1">
                <TabsTrigger
                  value="comments"
                  className="min-h-12 min-w-0 flex-col gap-1 whitespace-normal rounded-xl px-1 py-2 text-xs data-[state=active]:bg-[#193f38] data-[state=active]:text-white sm:flex-row sm:gap-2 sm:text-sm"
                >
                  <MessageSquare className="size-4 shrink-0" />
                  Comunidad ({totalCommentCount})
                </TabsTrigger>
                <TabsTrigger
                  value="assistant"
                  className="min-h-12 min-w-0 flex-col gap-1 whitespace-normal rounded-xl px-1 py-2 text-xs data-[state=active]:bg-[#193f38] data-[state=active]:text-white sm:flex-row sm:gap-2 sm:text-sm"
                >
                  <Bot className="size-4 shrink-0" />
                  Asistente IA
                </TabsTrigger>
                <TabsTrigger
                  value="resources"
                  className="min-h-12 min-w-0 flex-col gap-1 whitespace-normal rounded-xl px-1 py-2 text-xs data-[state=active]:bg-[#193f38] data-[state=active]:text-white sm:flex-row sm:gap-2 sm:text-sm"
                >
                  <Paperclip className="size-4 shrink-0" />
                  Recursos
                </TabsTrigger>
              </TabsList>

              <TabsContent value="comments" className="mt-3.5 outline-none">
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

              <TabsContent value="assistant" className="mt-3.5 outline-none">
                <AssistantPanel
                  hasAccess={data.hasFullAccess}
                  lessonId={lesson.id}
                  formationId={formation.id}
                  className="h-[440px]"
                />
              </TabsContent>

              <TabsContent value="resources" className="mt-3.5 outline-none">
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

        {/* ── Curriculum Sidebar (Desktop) ───────────────────── */}
        <aside className="hidden lg:block lg:w-80 bg-card/80 border-l border-[#dee5da]">
          <div className="sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto p-4 space-y-3.5">
            <h3 className="font-semibold text-foreground text-xs uppercase tracking-wider">
              Contenido del Curso
            </h3>
            <CurriculumPanel
              curriculum={curriculum}
              formationSlug={formation.slug}
              progressPercent={progressPercent}
            />
          </div>
        </aside>
      </div>

      {/* ── Mobile Sheets ─────────────────────────────────── */}
      <Sheet open={openContenido} onOpenChange={setOpenContenido}>
        <SheetContent
          side="bottom"
          className="max-h-[85vh] rounded-t-2xl"
          contentClassName="px-4 pb-6"
        >
          <SheetHeader className="pb-2">
            <SheetTitle className="text-left text-sm font-semibold">Temario del Curso</SheetTitle>
            <SheetDescription className="sr-only">
              Navega por las lecciones y consulta tu progreso en el curso.
            </SheetDescription>
          </SheetHeader>
          <div
            className="overflow-y-auto max-h-[70vh] pb-4"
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
