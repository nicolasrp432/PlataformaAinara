"use client";

import { toast } from "sonner";
import { removeCurriculumLesson } from "../../curriculum-actions";
import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Save,
  Eye,
  Trash2,
  Video,
  FileText,
  Clock,
  Play,
  Pencil,
  HelpCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { LessonResourcesEditor } from "@/components/admin/lesson-resources-editor";
import { lessonResources } from "@/lib/lesson-resources";
import { useUnsavedChanges } from "@/components/admin/use-unsaved-changes";
import dynamic from "next/dynamic";
const VideoUploader = dynamic(() => import("@/components/admin/video-uploader").then(m => m.VideoUploader), {
  loading: () => <p role="status">Preparando la subida…</p>,
});
import type { Lesson as BaseLesson } from "@/types";

type LessonWithContext = BaseLesson & {
  xp_reward?: number;
  sort_order?: number;
  module_title: string;
  formation_title: string;
  formation_id: string;
};

export default function LessonEditorPage() {
  const params = useParams();
  const router = useRouter();
  const lessonId = params?.id as string;
  const isNew = lessonId === "new";

  const [lesson, setLesson] = useState<LessonWithContext | null>(null);
  const [saved, setSaved] = useState<LessonWithContext | null>(null);
  const dirty = Boolean(lesson && saved && JSON.stringify(lesson) !== JSON.stringify(saved));
  useUnsavedChanges(dirty);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("details");

  useEffect(() => {
    if (isNew) {
      setLesson({
        id: "",
        module_id: "",
        title: "",
        description: "",
        video_url: null,
        duration_seconds: 0,
        content_type: "video",
        sort_order: 0,
        xp_reward: 25,
        is_free: false,
        is_published: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        module_title: "",
        formation_title: "",
        formation_id: "",
      } as LessonWithContext);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    fetch(`/api/admin/lessons/${lessonId}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error("Lección no encontrada");
        return res.json();
      })
      .then((data) => {
        if (controller.signal.aborted) return;
        const initial = {
          ...data,
          resources: lessonResources(data.resources).map((resource) => ({
            ...resource,
            type: resource.type ?? "link",
          })),
        };
        setLesson(initial);
        setSaved(initial);
        setLoading(false);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setLesson(null);
        setLoading(false);
      });
    return () => controller.abort();
  }, [lessonId, isNew]);

  const handleSave = async () => {
    if (!lesson || saving) return;
    if (isNew) {
      setSaveError(
        "Las lecciones se crean desde el árbol de la formación, no desde aquí.",
      );
      return;
    }
    setSaving(true);
    setSaveError(null);

    try {
      const res = await fetch(`/api/admin/lessons/${lessonId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: lesson.title,
          description: lesson.description,
          video_url: lesson.video_url,
          duration_seconds: lesson.duration_seconds,
          xp_reward: lesson.xp_reward,
          is_free: lesson.is_free,
          is_published: lesson.is_published,
          content_type: lesson.content_type,
          sort_order: lesson.sort_order,
          transcript: lesson.transcript ?? null,
          resources: saved?.resources === lesson.resources ? undefined : lesson.resources ?? [],
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        setSaveError(data.error || "Error al guardar");
        toast.error(data.error || "No se pudo guardar");
      } else {
        setSaved(lesson);
        toast.success("Lección guardada");
        router.refresh();
      }
    } catch {
      setSaveError("Error de conexión al guardar");
      toast.error("Sin conexión. Tus cambios siguen aquí.");
    } finally {
      setSaving(false);
    }
  };

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
    }
    return `${minutes}:${secs.toString().padStart(2, "0")}`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (!lesson) {
    return (
      <div role="alert" className="space-y-4 p-6"><h1>No pudimos abrir la lección.</h1><a href={`/admin/content/lessons/${lessonId}`} className="underline">Reintentar</a></div>
    );
  }

  // No existe endpoint de creación de lecciones: se crean desde el árbol de la
  // formación. Antes esta pantalla mostraba un formulario en blanco cuyo botón
  // de guardar no hacía absolutamente nada.
  if (isNew) {
    return (
      <div className="mx-auto max-w-lg space-y-4 py-16 text-center">
        <h1 className="text-xl font-semibold text-foreground">
          Crea la lección desde su formación
        </h1>
        <p className="text-sm text-muted-foreground">
          Las lecciones nacen dentro de un módulo. Abre la formación, añade la
          lección en el módulo que quieras y vuelve aquí para configurar su
          vídeo, recursos y ajustes.
        </p>
        <Button asChild>
          <Link href="/admin/content/formations">Ir a Formaciones</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-24 md:pb-0">
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-start gap-2 [overflow-wrap:anywhere]">
          <Button variant="ghost" size="icon" className="size-11 shrink-0" aria-label="Volver" onClick={() => { if (!dirty || window.confirm("¿Salir sin guardar los cambios?")) router.back() }}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground mb-1">
              <span>{lesson.formation_title}</span>
              {lesson.formation_title && <span>/</span>}
              <span>{lesson.module_title}</span>
            </div>
            <h1 className="text-2xl font-bold text-foreground">
              {isNew ? "Nueva Lección" : lesson.title || "Sin título"}
            </h1>
          </div>
        </div>
        <div className="fixed inset-x-0 bottom-0 z-30 flex flex-wrap items-center justify-center gap-2 border-t bg-background px-2 pt-2 pb-[max(.5rem,env(safe-area-inset-bottom))] md:static md:justify-start md:border-0 md:p-0 [&_a]:min-h-11 [&_button]:min-h-11">
          {dirty && <span className="hidden text-sm text-muted-foreground sm:inline">Sin guardar</span>}
          {!isNew && (
            <Button variant="outline" size="sm" asChild className="px-3">
              <a
                href={`/admin/content/lessons/${lessonId}/preview`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Eye className="hidden size-4 sm:block" />
                Vista previa
              </a>
            </Button>
          )}
          <Button onClick={handleSave} disabled={saving || isNew}>
            <Save className="hidden size-4 sm:block" />
            {saving ? "Guardando..." : "Guardar"}
          </Button>
        </div>
      </div>

      {saveError && (
        <div role="alert" className="px-4 py-3 bg-destructive/10 border border-destructive/20 rounded-lg text-sm text-destructive">
          {saveError}
        </div>
      )}

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid h-auto w-full grid-cols-2 sm:grid-cols-4 [&_button]:min-h-11">
          <TabsTrigger value="details">Detalles</TabsTrigger>
          <TabsTrigger value="video">Multimedia</TabsTrigger>
          <TabsTrigger value="resources">Recursos</TabsTrigger>
          <TabsTrigger value="settings">Configuración</TabsTrigger>
        </TabsList>

        {/* Details Tab */}
        <TabsContent value="details" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Información de la Lección</CardTitle>
              <CardDescription>
                Configura el título y descripción de esta lección
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title">Título</Label>
                <Input
                  id="title"
                  value={lesson.title}
                  onChange={(e) =>
                    setLesson({ ...lesson, title: e.target.value })
                  }
                  placeholder="Ej: Introducción a la meditación"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Descripción</Label>
                <Textarea
                  id="description"
                  value={lesson.description || ""}
                  onChange={(e) =>
                    setLesson({ ...lesson, description: e.target.value })
                  }
                  placeholder={
                    "Escribe la descripción en Markdown. Ej.: ## Título\n**Idea clave**\n- Punto uno"
                  }
                  rows={7}
                />
                <p className="text-xs text-muted-foreground">
                  Admite Markdown: # títulos, ## subtítulos, **negrita**,
                  *cursiva*, listas y código. Los usuarios verán el formato ya
                  interpretado.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="content-type">Tipo de Contenido</Label>
                  <Select
                    value={lesson.content_type}
                    onValueChange={(value) =>
                      setLesson({
                        ...lesson,
                        content_type: value as BaseLesson["content_type"],
                      })
                    }
                  >
                    <SelectTrigger id="content-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="video">
                        <div className="flex items-center gap-2">
                          <Video className="h-4 w-4" />
                          Video
                        </div>
                      </SelectItem>
                      <SelectItem value="text">
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4" />
                          Texto/Artículo
                        </div>
                      </SelectItem>
                      <SelectItem value="audio">
                        <div className="flex items-center gap-2">
                          <Play className="h-4 w-4" />
                          Audio
                        </div>
                      </SelectItem>
                      <SelectItem value="exercise">
                        <div className="flex items-center gap-2">
                          <Pencil className="h-4 w-4" />
                          Ejercicio Práctico
                        </div>
                      </SelectItem>
                      <SelectItem value="quiz">
                        <div className="flex items-center gap-2">
                          <HelpCircle className="h-4 w-4" />
                          Cuestionario
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="xp">XP Recompensa</Label>
                  <Input
                    id="xp" min={0} max={10000}
                    type="number"
                    value={lesson.xp_reward ?? 25}
                    onChange={(e) =>
                      setLesson({
                        ...lesson,
                        xp_reward: parseInt(e.target.value) || 0,
                      })
                    }
                  />
                </div>
              </div>

              {/* Exercise instructions — visible only when content_type is exercise */}
              {["exercise", "text"].includes(lesson.content_type) && (
                <div className="space-y-2 border-t border-border/50 pt-4">
                  <Label htmlFor="transcript">
                    <Pencil className="h-4 w-4 inline mr-1" />
                    {lesson.content_type === "text"
                      ? "Contenido del artículo (Markdown)"
                      : "Instrucciones del ejercicio"}
                  </Label>
                  <Textarea
                    id="transcript"
                    value={lesson.transcript || ""}
                    onChange={(e) =>
                      setLesson({ ...lesson, transcript: e.target.value })
                    }
                    placeholder="Describe paso a paso qué debe hacer el alumno en este ejercicio..."
                    rows={8}
                    className="font-mono text-sm"
                  />
                  <p className="text-xs text-muted-foreground">
                    Las instrucciones se mostrarán en la vista del ejercicio.
                    Puedes usar saltos de línea para mejor legibilidad.
                  </p>
                </div>
              )}
              {lesson.content_type === "quiz" && (
                <div className="rounded-xl border p-4">
                  <p className="mb-3 text-sm text-muted-foreground">
                    Guarda el tipo de contenido antes de configurar las
                    preguntas.
                  </p>
                  <Button asChild variant="outline">
                    <Link href={`/admin/content/quizzes?lessonId=${lesson.id}`}>
                      Editar preguntas
                    </Link>
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Video Tab */}
        <TabsContent value="video" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Multimedia de la lección</CardTitle>
              <CardDescription>
                Sube el video directamente a Cloudflare Stream. MP4, MOV o WebM
                hasta 5GB.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <VideoUploader
                lessonId={lesson.id || undefined}
                currentVideoUrl={lesson.video_url || null}
                currentDuration={lesson.duration_seconds || undefined}
                onUploadComplete={(data) => {
                  setLesson({
                    ...lesson,
                    video_url: data.videoUrl,
                    duration_seconds: Math.round(data.duration),
                  });
                }}
                onUploadError={(err) =>
                  setSaveError(`Error de video: ${err.message}`)
                }
              />
            </CardContent>
          </Card>

          {/* Video Settings */}
          <Card>
            <CardHeader>
              <CardTitle>Configuración del vídeo</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="duration">
                    <Clock className="h-4 w-4 inline mr-1" />
                    Duración (segundos)
                  </Label>
                  <Input
                    type="number"
                    id="duration" min={0} max={86400}
                    value={lesson.duration_seconds || 0}
                    onChange={(e) =>
                      setLesson({
                        ...lesson,
                        duration_seconds: parseInt(e.target.value) || 0,
                      })
                    }
                    placeholder="Se detecta automáticamente"
                  />
                  <p className="text-xs text-muted-foreground">
                    {lesson.duration_seconds
                      ? formatDuration(lesson.duration_seconds)
                      : "No configurada"}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="video-url">URL del vídeo (avanzado)</Label>
                  <Input
                    id="video-url" type="url"
                    value={lesson.video_url || ""}
                    onChange={(e) =>
                      setLesson({
                        ...lesson,
                        video_url: e.target.value || null,
                      })
                    }
                    placeholder="https://..."
                  />
                  <p className="text-xs text-muted-foreground">
                    Solo modificar si sabes lo que haces
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Resources Tab */}
        <TabsContent value="resources" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Materiales Complementarios</CardTitle>
              <CardDescription>
                Agrega archivos descargables, enlaces o recursos adicionales
              </CardDescription>
            </CardHeader>
            <CardContent>
              <LessonResourcesEditor
                value={lesson.resources ?? []}
                onChange={(resources) => setLesson({ ...lesson, resources })}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Settings Tab */}
        <TabsContent value="settings" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Configuración de Acceso</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="free">Lección Gratuita</Label>
                  <p className="text-sm text-muted-foreground">
                    Permite acceso sin inscripcion (preview del contenido)
                  </p>
                </div>
                <Switch
                  id="free"
                  checked={lesson.is_free}
                  onCheckedChange={(checked) =>
                    setLesson({ ...lesson, is_free: checked })
                  }
                />
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="published">Publicar Lección</Label>
                  <p className="text-sm text-muted-foreground">
                    Hacer visible esta lección a los estudiantes
                  </p>
                </div>
                <Switch
                  id="published"
                  checked={lesson.is_published}
                  onCheckedChange={(checked) =>
                    setLesson({ ...lesson, is_published: checked })
                  }
                />
              </div>
            </CardContent>
          </Card>

          {!isNew && (
            <Card className="border-destructive">
              <CardHeader>
                <CardTitle className="text-destructive">
                  Zona de Peligro
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Button
                  variant="destructive"
                  disabled={saving}
                  onClick={async () => {
                    if (
                      !confirm(
                        `¿Eliminar «${lesson.title}» y su progreso asociado?`,
                      )
                    )
                      return;
                    setSaving(true);
                    try {
                      const result = await removeCurriculumLesson(lesson.id);
                      if (result.error) toast.error(result.error);
                      else {
                        toast.success("Lección eliminada");
                        router.push(
                          `/admin/content/formations/${lesson.formation_id}`,
                        );
                      }
                    } catch {
                      toast.error("No se pudo eliminar la lección");
                    } finally {
                      setSaving(false);
                    }
                  }}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Eliminar Lección
                </Button>
                <p className="text-xs text-muted-foreground mt-2">
                  Esta acción elimina también las preguntas y el progreso
                  asociado a esta lección.
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
