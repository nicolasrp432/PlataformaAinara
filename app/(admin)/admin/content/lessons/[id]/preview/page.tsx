import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/guards";
import { createClient } from "@/lib/supabase/server";
import { ContentPreview } from "@/components/admin/content-preview";

export default async function LessonPreview({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ size?: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const { size } = await searchParams;
  const db = await createClient();
  const { data: lesson, error } = await db
    .from("lessons")
    .select("*, modules(formation_id, title)")
    .eq("id", id)
    .single();
  if (error || !lesson) notFound();
  const { data: quiz } =
    lesson.content_type === "quiz"
      ? await db
          .from("quizzes")
          .select("*, questions:quiz_questions(*, options:quiz_options(*))")
          .eq("lesson_id", id)
          .maybeSingle()
      : { data: null };
  if (quiz) {
    quiz.questions.sort(
      (a: { sort_order: number }, b: { sort_order: number }) => a.sort_order - b.sort_order,
    );
    quiz.questions.forEach((q: { options: { sort_order: number }[] }) =>
      q.options.sort((a, b) => a.sort_order - b.sort_order),
    );
  }
  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">
        <p className="font-semibold">
          Vista previa privada · {lesson.is_published ? "Publicado" : "Borrador"}
        </p>
        <p className="mt-1 text-muted-foreground">
          Última versión guardada
          {lesson.updated_at &&
            ` · ${new Date(lesson.updated_at).toLocaleString("es-ES", { timeZone: "UTC" })} UTC`}
          . Las respuestas de prueba no generan progreso, XP ni certificados.
        </p>
        <div className="mt-3 flex flex-wrap gap-4">
          <Link
            className="inline-flex min-h-11 items-center text-primary-strong underline"
            href={`/admin/content/lessons/${id}`}
          >
            Editar contenido
          </Link>
          <Link
            className="inline-flex min-h-11 items-center text-primary-strong underline"
            href={`/admin/content/formations/${lesson.modules.formation_id}/preview`}
          >
            Ver recorrido completo
          </Link>
        </div>
      </div>
      <nav aria-label="Ancho de vista previa" className="flex flex-wrap gap-2">
        {["320", "390", "768", "auto"].map((width) => (
          <Link
            key={width}
            href={`?size=${width}`}
            scroll={false}
            prefetch={false}
            aria-current={(size || "auto") === width ? "page" : undefined}
            className="inline-flex min-h-11 items-center rounded-xl border px-3 text-sm hover:bg-secondary aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
          >
            {width === "auto" ? "Adaptable" : `${width} px`}
          </Link>
        ))}
      </nav>
      <section
        className="mx-auto rounded-2xl border bg-card p-3 [overflow-wrap:anywhere]"
        style={{
          maxWidth: size && ["320", "390", "768"].includes(size) ? Number(size) : undefined,
        }}
      >
        <p className="text-sm font-medium text-primary-strong">{lesson.modules.title}</p>
        <h1 className="mt-2 font-display text-3xl leading-tight">{lesson.title}</h1>
        <ContentPreview lesson={lesson} quiz={quiz} />
      </section>
    </div>
  );
}
