import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/guards";
import { createClient } from "@/lib/supabase/server";
import { RichText } from "@/components/ui/rich-text";
import { courseProgress, publishedModules, compareOrder, lessonTypes } from "@/lib/learning";
import { hasFullAccess, isLessonUnlocked } from "@/lib/access";
import { FormationDetail } from "@/app/(platform)/formations/[slug]/formation-detail";

const views = [
  ["editor", "Editorial"],
  ["free", "Gratis"],
  ["lifetime", "Pago único"],
  ["member", "Mensual"],
] as const;

export default async function FormationPreview({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const { view } = await searchParams;
  const tier = views.find((item) => item[0] === view)?.[0] ?? "editor";
  const db = await createClient();
  const { data, error } = await db
    .from("formations")
    .select(
      `id,slug,title,thumbnail_url,difficulty,duration_minutes,description,long_description,is_published,
      modules(id,title,sort_order,is_published,lessons(id,title,sort_order,duration_seconds,xp_reward,is_free,content_type,is_published))`,
    )
    .eq("id", id)
    .single();
  if (error || !data) notFound();
  const all = data.modules
    .sort(compareOrder)
    .map((module) => ({ ...module, lessons: module.lessons.sort(compareOrder) }));
  const modules = publishedModules(
    all.map((module) => ({
      ...module,
      lessons: module.lessons.filter((lesson) => lesson.is_published),
    })),
  );
  const lessons = modules.flatMap((module) => module.lessons);
  const access = tier === "editor" ? "staff" : tier;
  const summary = courseProgress(lessons, new Map(), (lesson, lessonIndex) =>
    isLessonUnlocked({ tier: access, lessonIndex, isFree: lesson.is_free }),
  );

  return (
    <div className="mx-auto max-w-5xl space-y-6 [overflow-wrap:anywhere]">
      <section className="space-y-3 rounded-xl bg-[#FFF6DF] p-5 text-sm text-forest">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="!text-xl">
            Vista previa privada · {data.is_published ? "Publicado" : "Borrador"}
          </h1>
          <Link
            className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
            href={`/admin/content/formations/${id}`}
          >
            Volver al editor
          </Link>
        </div>
        <nav className="flex flex-wrap items-center gap-2" aria-label="Ver como">
          <span>Ver como</span>
          {views.map(([key, label]) => (
            <Link
              key={key}
              href={`?view=${key}`}
              scroll={false}
              prefetch={false}
              aria-current={tier === key ? "page" : undefined}
              className="inline-flex min-h-11 items-center rounded-full border border-input bg-card px-4 font-medium hover:bg-secondary aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
            >
              {label}
            </Link>
          ))}
        </nav>
        <p>
          {tier === "editor"
            ? "Incluye módulos y clases en borrador."
            : "Simulación al publicar el curso. Solo aparecen los módulos y clases publicados. No genera inscripciones ni progreso."}
        </p>
      </section>
      {tier !== "editor" ? (
        <FormationDetail
          preview
          formation={{
            ...data,
            ...summary,
            modules,
            hasFullAccess: hasFullAccess(tier),
            lessonsCount: lessons.length,
            isEnrolled: false,
          }}
        />
      ) : (
        <>
          <h2 className="font-display text-4xl font-medium leading-tight text-forest">{data.title}</h2>
          <RichText text={data.long_description || data.description || ""} />
          {all.map((module, index) => (
            <section key={module.id} className="ainara-panel">
              <h3 className="font-display text-2xl font-medium text-forest">
                {index + 1}. {module.title}
                {!module.is_published && " · Borrador"}
              </h3>
              {module.lessons.map((lesson) => (
                <Link
                  key={lesson.id}
                  href={`/admin/content/lessons/${lesson.id}/preview`}
                  prefetch={false}
                  className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b border-hairline py-3 last:border-0 hover:underline"
                >
                  <span>{lesson.title}</span>
                  <span className="text-xs text-muted-foreground">
                    {lessonTypes[lesson.content_type] ?? "Clase"} ·{" "}
                    {lesson.is_published ? "Publicado" : "Borrador"} →
                  </span>
                </Link>
              ))}
              {!module.lessons.length && <p className="mt-2 text-sm">Sin contenido todavía.</p>}
            </section>
          ))}
          {!all.length && <p>Añade un módulo para comenzar.</p>}
        </>
      )}
    </div>
  );
}
