"use client";

import { WhyVideo } from "@/components/video/why-video"
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Play,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { MediaImage } from "@/components/media/media-image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { FreeTierBanner } from "@/components/access/free-tier-banner";
import {
  GardenLink,
  PracticeArt,
  tones,
} from "@/components/practice/skill-links";
import { skills, skillKeys, practiceURL } from "@/lib/practice";
import { classDuration, difficultyLabels, lessonTypes } from "@/lib/learning";
import type { getLibraryFormations } from "@/lib/data-access";

type Courses = Awaited<ReturnType<typeof getLibraryFormations>>;
const views = [
  ["all", "Explorar"],
  ["enrolled", "En curso"],
  ["completed", "Completados"],
];
const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export function LibraryContent({
  formations,
  hasFullAccess,
}: {
  formations: Courses;
  hasFullAccess: boolean;
}) {
  const params = useSearchParams();
  const view = views.find(([key]) => key === params.get("vista"))?.[0] ?? "all";
  const level = params.get("nivel") || "";
  const difficulty = Object.hasOwn(difficultyLabels, level) ? level : "";
  const [query, setQuery] = useState(params.get("q") || "");
  const [expanded, setExpanded] = useState(false);
  // Con un catálogo corto, buscar cuesta más que mirar.
  const showSearch = formations.length > 6 || Boolean(query || difficulty);
  const term = normalize(query.trim());
  const resume = formations
    .filter(
      (course) => course.isEnrolled && course.nextLesson && !course.isCompleted,
    )
    .sort((a, b) => b.lastActive - a.lastActive)[0];
  const results = formations.filter(
    (item) =>
      (!term ||
        normalize(`${item.title} ${item.description ?? ""}`).includes(term)) &&
      (!difficulty || item.difficulty === difficulty) &&
      (view === "enrolled"
        ? item.isEnrolled && !item.isCompleted
        : view !== "completed" || item.isCompleted),
  );
  if (view === "enrolled") results.sort((a, b) => b.lastActive - a.lastActive);

  // Historial nativo de Next: volver desde el temario conserva filtros y scroll.
  function changeFilters(changes: Record<string, string>) {
    const url = new URL(window.location.href);
    for (const [key, value] of Object.entries(changes)) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    window.history.replaceState(null, "", url);
  }

  function clear() {
    setQuery("");
    setExpanded(false);
    changeFilters({ q: "", vista: "", nivel: "" });
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-3 text-forest">
        <div className="space-y-2">
          <h1 className="font-display text-4xl font-medium leading-[1.05] tracking-tight sm:text-5xl">
            Academia
          </h1>
          <p className="text-muted-foreground">
            Clases breves para verlas a tu ritmo.
          </p>
        </div>
        <WhyVideo id="academia" />
      </header>
      {resume?.nextLesson && (
        <Link
          href={`/learn/${resume.slug}/${resume.nextLesson.id}`}
          className="group relative block overflow-hidden rounded-3xl bg-stage text-white shadow-[0_16px_48px_#0e1a2a33]"
        >
          <div
            aria-hidden
            className="absolute inset-0 z-0 overflow-hidden opacity-80 transition-transform duration-700 ease-out group-hover:scale-[1.03] [&_img]:object-cover"
          >
            <MediaImage
              src={resume.thumbnailUrl}
              seed={resume.slug}
              alt=""
              fill
              sizes="(min-width: 1152px) 1100px, 100vw"
              className="object-cover"
            />
          </div>
          <div
            aria-hidden
            className="absolute inset-0 z-10 bg-gradient-to-r from-stage via-stage/75 to-transparent"
          />
          <div className="relative z-20 flex min-h-[14rem] items-end gap-4 p-6 sm:min-h-[20rem] sm:p-10">
            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-sm font-semibold text-primary-soft">
                Retomar · {resume.progress}% completado
              </p>
              <p className="line-clamp-2 max-w-xl font-display text-2xl font-medium leading-tight [overflow-wrap:anywhere] sm:text-5xl">
                {resume.nextLesson.title}
              </p>
              <p className="truncate text-sm text-white/75">{resume.title}</p>
              <div
                aria-hidden
                className="mt-3 h-0.5 max-w-xs overflow-hidden rounded-full bg-white/20"
              >
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${resume.progress}%` }}
                />
              </div>
            </div>
            <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary sm:size-16 text-primary-foreground transition-transform duration-200 group-hover:scale-105">
              <Play size={18} className="ml-0.5 fill-current" aria-hidden />
            </span>
          </div>
        </Link>
      )}
      <section
        id="cursos"
        aria-label="Buscar y filtrar cursos"
        className="scroll-mt-24 space-y-3 pt-2"
      >
        <h2 className="font-display text-2xl font-medium text-forest">
          Cursos
        </h2>
        {showSearch && (
          <>
            <div className="flex items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <Search
                  aria-hidden
                  className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  type="search"
                  value={query}
                  className="min-h-12 rounded-full border-hairline bg-card pl-10 text-base"
                  aria-label="Buscar cursos"
                  placeholder="Buscar cursos"
                  onChange={(event) => {
                    setQuery(event.target.value);
                    changeFilters({ q: event.target.value });
                  }}
                />
              </div>
              <Button
                type="button"
                className="min-h-12 rounded-full border-hairline bg-card px-4"
                variant="outline"
                aria-expanded={expanded}
                aria-controls="course-filters"
                onClick={() => setExpanded(!expanded)}
              >
                <SlidersHorizontal aria-hidden size={16} /> Filtros
                {difficulty && " (1)"}
              </Button>
            </div>
            <div id="course-filters" hidden={!expanded}>
              <label className="flex flex-wrap items-center gap-3 text-sm">
                Nivel
                <select
                  className="min-h-11 rounded-xl border bg-card px-3"
                  value={difficulty}
                  onChange={(e) => changeFilters({ nivel: e.target.value })}
                >
                  <option value="">Todos los niveles</option>
                  {Object.entries(difficultyLabels).map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </>
        )}
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <div
            role="group"
            aria-label="Estado del curso"
            className="flex gap-5 border-b border-hairline"
          >
            {views.map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={view === key}
                className="relative min-h-11 text-sm font-medium text-muted-foreground transition-colors after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:scale-x-0 after:rounded-full after:bg-primary after:transition-transform hover:text-forest aria-pressed:text-forest aria-pressed:after:scale-x-100"
                onClick={() =>
                  changeFilters({ vista: key === "all" ? "" : key })
                }
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span role="status">
              {results.length} {results.length === 1 ? "curso" : "cursos"}
            </span>
            {(query || difficulty || view !== "all") && (
              <button
                className="min-h-11 text-primary-strong underline"
                type="button"
                onClick={clear}
              >
                Limpiar
              </button>
            )}
          </div>
        </div>
      </section>
      {results.length ? (
        <ul className="grid gap-5 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3">
          {results.map((item, index) => (
            <li key={item.id} className="min-w-0">
              <Link
                href={`/formations/${item.slug}`}
                prefetch={false}
                className="mitra-surface group flex h-full flex-col overflow-hidden transition-[transform,box-shadow] duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_12px_32px_#1b2b291a] [overflow-wrap:anywhere]"
              >
                <div className="relative aspect-video overflow-hidden">
                  <MediaImage
                    src={item.thumbnailUrl}
                    seed={item.slug}
                    alt=""
                    fill
                    priority={index === 0}
                    sizes="(max-width: 640px) 95vw, 390px"
                    className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                  />
                </div>
                <div className="flex grow flex-col gap-3 p-5">
                  <div className="flex flex-wrap gap-x-2 gap-y-1 text-xs font-medium text-muted-foreground">
                    {item.difficulty && (
                      <span>{difficultyLabels[item.difficulty]}</span>
                    )}
                    <span>
                      {item.lessonsCount}{" "}
                      {item.lessonsCount === 1 ? "clase" : "clases"}
                    </span>
                    {item.formats.length > 0 && (
                      <span>
                        ·{" "}
                        {item.formats
                          .map((type) => lessonTypes[type])
                          .join(", ")}
                      </span>
                    )}
                    {!!item.duration && (
                      <span>· {classDuration(item.duration * 60)}</span>
                    )}
                  </div>
                  <h2 className="font-display text-2xl font-medium leading-tight text-forest">
                    {item.title}
                  </h2>
                  {item.description && (
                    <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                      {item.description}
                    </p>
                  )}
                  <div className="mt-auto space-y-3 pt-1 text-sm">
                    {item.isEnrolled && item.lessonsCount > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs text-muted-foreground">
                          {item.completedCount} de {item.lessonsCount}{" "}
                          completadas · {item.progress}%
                        </p>
                        <Progress
                          value={item.progress}
                          aria-label={`Progreso de ${item.title}`}
                          className="h-1"
                        />
                      </div>
                    )}
                    <span className="flex items-center gap-2 font-semibold text-forest">
                      {item.isCompleted && (
                        <CheckCircle2 size={16} aria-hidden />
                      )}
                      {!item.lessonsCount
                        ? "Próximamente"
                        : item.isCompleted
                          ? "Repasar curso"
                          : !hasFullAccess && item.nextLesson
                            ? item.unlockedCount === 1
                              ? "1 clase gratis"
                              : `${item.unlockedCount} clases gratis`
                            : "Ver temario"}
                      <ArrowRight
                        size={16}
                        className="ml-auto transition-transform duration-200 group-hover:translate-x-1"
                        aria-hidden
                      />
                    </span>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <section className="mitra-surface space-y-4 p-8 text-center text-forest">
          <h2 className="font-display text-2xl">
            {formations.length
              ? "No hay cursos que coincidan"
              : "Aún no hay cursos publicados"}
          </h2>
          {formations.length > 0 ? (
            <Button onClick={clear}>Limpiar filtros</Button>
          ) : (
            <Link
              href="/entrenador"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#dfeee0] px-4 text-sm font-semibold hover:bg-[#cce6ce]"
            >
              Ir al entrenador <ArrowRight size={16} aria-hidden />
            </Link>
          )}
        </section>
      )}
      {!hasFullAccess &&
        results.some((item) => item.unlockedCount < item.lessonsCount) && (
          <FreeTierBanner />
        )}
      <section
        aria-label="Prácticas breves"
        className="border-t border-hairline pt-8 text-forest"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-medium">
            Prácticas breves
          </h2>
          <div className="flex flex-wrap items-center gap-2 max-[380px]:[&>a]:px-2">
            <Link
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-hairline bg-card px-4 text-sm font-semibold text-forest transition-colors hover:bg-secondary"
              href="/itinerario"
            >
              Mi itinerario <ArrowRight size={16} aria-hidden />
            </Link>
            <GardenLink />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
          {skillKeys.map((key) => (
            <Link
              key={key}
              href={practiceURL(key)}
              prefetch={false}
              className={`group flex min-w-0 flex-col gap-1 rounded-xl p-3 transition-shadow hover:shadow-sm sm:rounded-2xl sm:p-4 ${tones[key]}`}
            >
              <span className="flex items-center justify-between gap-1">
                <PracticeArt index={skills[key].art} size={44} />
                <span className="text-xs font-medium">
                  {skills[key].minutes} min
                </span>
              </span>
              <span className="my-auto flex items-center justify-between gap-1 text-sm font-semibold leading-snug [overflow-wrap:anywhere] sm:text-base">
                {skills[key].title}
                <ArrowRight
                  aria-hidden
                  size={15}
                  className="shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-1"
                />
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
