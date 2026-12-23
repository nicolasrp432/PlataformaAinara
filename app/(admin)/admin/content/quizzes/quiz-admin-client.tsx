"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { QuizData } from "@/components/exercises/quiz-player";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useUnsavedChanges } from "@/components/admin/use-unsaved-changes";
import { quizSchema } from "@/lib/validations/quiz";
const QuizPlayer = dynamic(() =>
  import("@/components/exercises/quiz-player").then((mod) => mod.QuizPlayer),
);
import { Plus, Trash2, ChevronDown, ChevronUp, Save, X, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AdminHeader } from "@/components/admin/page-header"
import { AdminEmpty } from "@/components/admin/empty"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";

export interface QuizLesson {
  id: string;
  title: string;
  content_type: string;
  modules: {
    id: string;
    title: string;
    formations: { id: string; title: string } | null;
  } | null;
}

export interface QuizListItem {
  id: string;
  title: string;
  description: string | null;
  passing_score: number;
  xp_reward: number;
  created_at: string;
  lessons: {
    id: string;
    title: string;
    modules: {
      id: string;
      title: string;
      formations: { id: string; title: string } | null;
    } | null;
  } | null;
}

interface QuizOption {
  id?: string;
  option_text: string;
  is_correct: boolean;
  sort_order: number;
}

interface QuizQuestion {
  id?: string;
  question: string;
  type: "multiple_choice" | "true_false";
  explanation: string;
  sort_order: number;
  options: QuizOption[];
}

interface QuizAdminClientProps {
  quizzes: QuizListItem[];
  quizLessons: QuizLesson[];
  selectedLessonId?: string;
}

const emptyQuestion = (order: number): QuizQuestion => ({
  question: "",
  type: "multiple_choice",
  explanation: "",
  sort_order: order,
  options: [
    { option_text: "", is_correct: true, sort_order: 0 },
    { option_text: "", is_correct: false, sort_order: 1 },
    { option_text: "", is_correct: false, sort_order: 2 },
    { option_text: "", is_correct: false, sort_order: 3 },
  ],
});

export function QuizAdminClient({
  quizzes: initialQuizzes,
  quizLessons,
  selectedLessonId,
}: QuizAdminClientProps) {
  const [quizzes, setQuizzes] = useState(initialQuizzes);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<QuizData | null>(null);
  const available = quizLessons.filter(
    (lesson) => !quizzes.some((quiz) => quiz.lessons?.id === lesson.id),
  );
  const [initial, setInitial] = useState("");

  // New quiz form state
  const [form, setForm] = useState({
    lessonId: "",
    title: "",
    description: "",
    passing_score: 70,
    xp_reward: 100,
    questions: [emptyQuestion(0)],
  });

  const dirty = creating && JSON.stringify(form) !== initial;
  useUnsavedChanges(dirty);
  function closeEditor() {
    if (dirty && !confirm("¿Descartar los cambios del cuestionario?")) return;
    setCreating(false);
  }
  function showPreview() {
    if (!quizSchema.safeParse(form).success) {
      toast.error(
        "Selecciona una clase y completa las preguntas, opciones y puntuación antes de probar.",
      );
      return;
    }
    setPreview({
      ...form,
      id: "preview",
      questions: form.questions.map((question, index) => ({
        ...question,
        id: String(index),
        options: question.options.map((option, optionIndex) => ({
          ...option,
          id: String(optionIndex),
        })),
      })),
    });
  }
  async function editQuiz(id: string) {
    setSaving(true);
    try {
      const response = await fetch(`/api/admin/quizzes/${id}`);
      if (!response.ok) throw new Error();
      const { quiz } = await response.json();
      const current = {
        lessonId: quiz.lesson_id,
        title: quiz.title,
        description: quiz.description ?? "",
        passing_score: quiz.passing_score,
        xp_reward: quiz.xp_reward,
        questions: quiz.questions.map((q: QuizQuestion) => ({
          ...q,
          explanation: q.explanation ?? "",
        })),
      };
      setForm(current);
      setInitial(JSON.stringify(current));
      setEditingId(id);
      setCreating(true);
    } catch {
      toast.error("No se pudo cargar el cuestionario");
    } finally {
      setSaving(false);
    }
  }
  useEffect(() => {
    if (!selectedLessonId || !quizLessons.some((lesson) => lesson.id === selectedLessonId)) return;
    const existing = initialQuizzes.find((q) => q.lessons?.id === selectedLessonId);
    if (existing) void editQuiz(existing.id);
    else {
      const current = { ...form, lessonId: selectedLessonId };
      setForm(current);
      setInitial(JSON.stringify(current));
      setEditingId(null);
      setCreating(true);
    }
    // Only initialize when navigating to a different lesson.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedLessonId]);

  const addQuestion = () => {
    setForm((f) => ({
      ...f,
      questions: [...f.questions, emptyQuestion(f.questions.length)],
    }));
  };

  const removeQuestion = (idx: number) => {
    setForm((f) => ({
      ...f,
      questions: f.questions.filter((_, i) => i !== idx).map((q, i) => ({ ...q, sort_order: i })),
    }));
  };

  const updateQuestion = (idx: number, updates: Partial<QuizQuestion>) => {
    setForm((f) => ({
      ...f,
      questions: f.questions.map((q, i) => (i === idx ? { ...q, ...updates } : q)),
    }));
  };

  const updateOption = (qIdx: number, oIdx: number, updates: Partial<QuizOption>) => {
    setForm((f) => ({
      ...f,
      questions: f.questions.map((q, i) => {
        if (i !== qIdx) return q;
        const options = q.options.map((o, j) => {
          if (j !== oIdx) return o;
          return { ...o, ...updates };
        });
        // If setting is_correct = true, unset others (single correct answer)
        if (updates.is_correct) {
          return {
            ...q,
            options: options.map((o, j) => ({ ...o, is_correct: j === oIdx })),
          };
        }
        return { ...q, options };
      }),
    }));
  };

  const handleSaveQuiz = async () => {
    if (!form.lessonId || !form.title.trim()) {
      toast.error("Selecciona una lección y escribe un título.");
      return;
    }
    if (form.questions.some((q) => !q.question.trim())) {
      toast.error("Todas las preguntas deben tener texto.");
      return;
    }
    if (form.questions.some((q) => !q.options.some((o) => o.is_correct))) {
      toast.error("Cada pregunta debe tener al menos una respuesta correcta.");
      return;
    }

    if (!quizSchema.safeParse(form).success) {
      toast.error(
        "Completa cada opción. La nota mínima debe estar entre 1 y 100, y la recompensa entre 0 y 10.000 XP.",
      );
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(
        editingId ? `/api/admin/quizzes/${editingId}` : "/api/admin/quizzes",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        },
      );
      if (!res.ok) {
        const { error } = await res.json().catch(() => ({ error: "Error al guardar." }));
        toast.error(error ?? "Error al guardar el cuestionario.");
        return;
      }
      const { quiz } = await res.json();
      if (!quiz?.id) {
        toast.error(
          "No se pudo leer el resultado. Comprueba el listado antes de volver a guardar.",
        );
        return;
      }
      setQuizzes((prev) =>
        editingId ? prev.map((q) => (q.id === editingId ? quiz : q)) : [quiz, ...prev],
      );
      setEditingId(null);
      setCreating(false);
      setForm({
        lessonId: "",
        title: "",
        description: "",
        passing_score: 70,
        xp_reward: 100,
        questions: [emptyQuestion(0)],
      });
      toast.success("Cuestionario guardado correctamente.");
    } catch {
      toast.error("Error de conexión.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteQuiz = async (quizId: string) => {
    if (!confirm("¿Eliminar este cuestionario? Esta acción no se puede deshacer.")) return;
    try {
      const res = await fetch(`/api/admin/quizzes/${quizId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        toast.error("Error al eliminar.");
        return;
      }
      setQuizzes((prev) => prev.filter((q) => q.id !== quizId));
      toast.success("Cuestionario eliminado.");
    } catch {
      toast.error("Error de conexión.");
    }
  };

  return (
    <div className="space-y-6 [overflow-wrap:anywhere] [&_button]:min-h-11">
      <Dialog
        open={preview !== null}
        onOpenChange={(open) => {
          if (!open) setPreview(null);
        }}
      >
        <DialogContent className="sm:max-w-3xl">
          <DialogTitle>Vista previa</DialogTitle>
          <DialogDescription>
            Prueba el cuestionario sin guardar, registrar intentos ni sumar XP.
          </DialogDescription>
          {preview && (
            <QuizPlayer
              previewQuiz={preview}
              lessonId={form.lessonId}
              formationId=""
              formationSlug=""
            />
          )}
        </DialogContent>
      </Dialog>
      {/* Header */}
      <AdminHeader
        title="Cuestionarios"
        description="Cada uno va unido a una clase de tipo cuestionario."
        actions={!creating && available.length > 0 && (
          <Button
            className="rounded-full px-5"
            onClick={() => {
              setEditingId(null);
              const current = {
                lessonId: available.length === 1 ? available[0].id : "",
                title: "",
                description: "",
                passing_score: 70,
                xp_reward: 100,
                questions: [emptyQuestion(0)],
              };
              setForm(current);
              setInitial(JSON.stringify(current));
              setCreating(true);
            }}
          >
            <Plus className="h-4 w-4 mr-2" /> Nuevo cuestionario
          </Button>
        )}
      />

      {!creating && !available.length && (
        <section className="space-y-3 rounded-xl bg-[#FFF6DF] p-5 text-forest sm:p-6">
          <h2 className="font-display text-xl font-medium">¿Quieres crear otro?</h2>
          <p className="max-w-prose">
            Primero hace falta una clase libre: en Módulos elige el curso, pulsa «Añadir contenido» y
            selecciona «Cuestionario». Al guardar se abrirá el editor de preguntas.
          </p>
          <Button asChild className="min-h-11 rounded-full px-5">
            <Link href="/admin/content/modules">Ir a módulos</Link>
          </Button>
        </section>
      )}
      {/* Create form */}
      {creating && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-2xl">
                {editingId ? "Editar cuestionario" : "Nuevo cuestionario"}
              </CardTitle>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Cerrar editor"
                disabled={saving}
                onClick={closeEditor}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Basic info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="min-w-0 space-y-2">
                <Label htmlFor="quiz-lesson">Clase vinculada</Label>
                <Select
                  disabled={!!editingId}
                  value={form.lessonId}
                  onValueChange={(v) => setForm({ ...form, lessonId: v })}
                >
                  <SelectTrigger id="quiz-lesson" className="min-w-0 w-full">
                    <SelectValue placeholder="Seleccionar lección..." />
                  </SelectTrigger>
                  <SelectContent>
                    {quizLessons
                      .filter((l) => editingId || !quizzes.some((q) => q.lessons?.id === l.id))
                      .map((l) => (
                        <SelectItem key={l.id} value={l.id}>
                          {l.title} — {l.modules?.formations?.title ?? ""}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="quiz-title">Título del cuestionario</Label>
                <Input
                  id="quiz-title"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Ej: Evaluación Módulo 1"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Descripción (opcional)</Label>
              <Textarea
                aria-label="Descripción"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe el propósito de este cuestionario…"
                rows={2}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="quiz-score">Puntaje mínimo para aprobar (%)</Label>
                <Input
                  id="quiz-score"
                  type="number"
                  min={1}
                  max={100}
                  value={form.passing_score}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      passing_score: parseInt(e.target.value) || 70,
                    })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="quiz-xp">XP al aprobar</Label>
                <Input
                  id="quiz-xp"
                  type="number"
                  min={0}
                  value={form.xp_reward}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      xp_reward: parseInt(e.target.value) || 0,
                    })
                  }
                />
              </div>
            </div>

            <Separator />

            {/* Questions */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-xl font-medium text-forest">Preguntas ({form.questions.length})</h3>
                <Button variant="outline" size="sm" onClick={addQuestion}>
                  <Plus className="h-3.5 w-3.5 mr-1.5" /> Añadir pregunta
                </Button>
              </div>

              {form.questions.map((q, qIdx) => (
                <Card key={qIdx} className="bg-background shadow-none">
                  <CardHeader className="py-3 px-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Subir pregunta"
                        disabled={qIdx === 0}
                        onClick={() =>
                          setForm((f) => {
                            const questions = [...f.questions];
                            [questions[qIdx - 1], questions[qIdx]] = [
                              questions[qIdx],
                              questions[qIdx - 1],
                            ];
                            return {
                              ...f,
                              questions: questions.map((q, i) => ({
                                ...q,
                                sort_order: i,
                              })),
                            };
                          })
                        }
                      >
                        <ChevronUp size={14} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Bajar pregunta"
                        disabled={qIdx === form.questions.length - 1}
                        onClick={() =>
                          setForm((f) => {
                            const questions = [...f.questions];
                            [questions[qIdx + 1], questions[qIdx]] = [
                              questions[qIdx],
                              questions[qIdx + 1],
                            ];
                            return {
                              ...f,
                              questions: questions.map((q, i) => ({
                                ...q,
                                sort_order: i,
                              })),
                            };
                          })
                        }
                      >
                        <ChevronDown size={14} />
                      </Button>
                      <span className="font-semibold text-forest">
                        Pregunta {qIdx + 1}
                      </span>
                      <div className="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto">
                        <Select
                          value={q.type}
                          onValueChange={(v) =>
                            updateQuestion(qIdx, {
                              type: v as "multiple_choice" | "true_false",
                              options:
                                v === "true_false"
                                  ? [
                                      {
                                        option_text: "Verdadero",
                                        is_correct: true,
                                        sort_order: 0,
                                      },
                                      {
                                        option_text: "Falso",
                                        is_correct: false,
                                        sort_order: 1,
                                      },
                                    ]
                                  : emptyQuestion(qIdx).options,
                            })
                          }
                        >
                          <SelectTrigger
                            aria-label="Tipo de pregunta"
                            className="w-full text-xs sm:w-40"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="multiple_choice">Opción múltiple</SelectItem>
                            <SelectItem value="true_false">Verdadero/Falso</SelectItem>
                          </SelectContent>
                        </Select>
                        {form.questions.length > 1 && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-11 text-muted-foreground hover:text-danger-strong"
                            aria-label={`Eliminar pregunta ${qIdx + 1}`}
                            onClick={() => removeQuestion(qIdx)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="px-4 pb-4 space-y-3">
                    <Input
                      aria-label={`Pregunta ${qIdx + 1}`}
                      value={q.question}
                      onChange={(e) => updateQuestion(qIdx, { question: e.target.value })}
                      placeholder="Escribe la pregunta..."
                    />

                    <div className="space-y-2">
                      <p className="text-sm text-muted-foreground">Opciones (marca la correcta):</p>
                      {q.options.map((opt, oIdx) => (
                        <div key={oIdx} className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            aria-label={`Marcar opción ${oIdx + 1} como correcta`}
                            aria-pressed={opt.is_correct}
                            onClick={() => updateOption(qIdx, oIdx, { is_correct: true })}
                            className={`shrink-0 w-11 h-11 rounded-full border-2 flex items-center justify-center transition-colors ${
                              opt.is_correct
                                ? "border-[#7DB58A] bg-[#7DB58A]"
                                : "border-border hover:border-primary/50"
                            }`}
                          >
                            {opt.is_correct && <div className="w-2 h-2 rounded-full bg-white" />}
                          </button>
                          <Input
                            aria-label={`Opción ${oIdx + 1} de la pregunta ${qIdx + 1}`}
                            value={opt.option_text}
                            onChange={(e) =>
                              updateOption(qIdx, oIdx, {
                                option_text: e.target.value,
                              })
                            }
                            placeholder={`Opción ${oIdx + 1}`}
                            className="min-w-0 flex-1"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="space-y-1">
                      <Label className="text-sm">
                        Explicación (opcional)
                      </Label>
                      <Input
                        aria-label="Explicación"
                        value={q.explanation}
                        onChange={(e) => updateQuestion(qIdx, { explanation: e.target.value })}
                        placeholder="Se muestra al alumno después de responder..."
                      />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            <p className="text-sm text-muted-foreground" role="status">
              {form.questions.length} preguntas ·{" "}
              {
                form.questions.filter((q) =>
                  q.options.some((opt) => opt.is_correct && opt.option_text.trim()),
                ).length
              }{" "}
              con respuesta válida · Mínimo {form.passing_score}%
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" className="rounded-full px-5" onClick={showPreview}>
                Vista previa
              </Button>
              <Button variant="outline" className="rounded-full px-5" disabled={saving} onClick={closeEditor}>
                Cancelar
              </Button>
              <Button className="rounded-full px-5" onClick={handleSaveQuiz} disabled={saving}>
                <Save className="h-4 w-4 mr-2" />
                {saving ? "Guardando..." : "Guardar cuestionario"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {!creating && quizzes.length === 0 && available.length > 0 && (
        <AdminEmpty image={10} title="Crea tu primer cuestionario"><p>Ya hay una clase esperando sus preguntas.</p></AdminEmpty>
      )}
      {!creating &&
        quizzes.map((quiz) => (
          <Card key={quiz.id}>
            <CardContent className="space-y-3 p-5 sm:p-6">
              <h2 className="font-display text-2xl font-medium leading-tight text-forest">{quiz.title}</h2>
              <p className="!mt-1 text-sm text-muted-foreground">
                {quiz.lessons?.modules?.formations?.title} ·{" "}
                {quiz.lessons?.title ?? "Sin clase vinculada"}
              </p>
              {quiz.description && <p className="line-clamp-2 text-forest">{quiz.description}</p>}
              <p className="text-sm text-muted-foreground">Se aprueba con el {quiz.passing_score}% · {quiz.xp_reward} XP</p>
              <div className="flex flex-wrap gap-2">
                <Button
                  className="rounded-full px-5"
                  aria-label={`Editar ${quiz.title}`}
                  disabled={saving}
                  onClick={() => editQuiz(quiz.id)}
                >
                  <Pencil size={16} aria-hidden />
                  Editar
                </Button>
                {quiz.lessons && (
                  <Button asChild variant="outline" className="min-h-11 rounded-full px-5">
                    <Link href={`/admin/content/lessons/${quiz.lessons.id}/preview`}>
                      Vista previa
                    </Link>
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-11 rounded-full text-muted-foreground hover:bg-danger-soft hover:text-danger-strong"
                  aria-label={`Eliminar ${quiz.title}`}
                  disabled={saving}
                  onClick={() => handleDeleteQuiz(quiz.id)}
                >
                  <Trash2 size={16} aria-hidden />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
    </div>
  );
}
