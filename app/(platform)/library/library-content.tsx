"use client"

import { useState } from "react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { ArrowRight, BookOpen, CheckCircle2, Search, SlidersHorizontal } from "lucide-react"
import { MediaImage } from "@/components/media/media-image"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { FreeTierBanner } from "@/components/access/free-tier-banner"
import { GardenLink, PracticeArt, tones } from "@/components/practice/skill-links"
import { skills, skillKeys, practiceURL } from "@/lib/practice"
import { classDuration, difficultyLabels, lessonTypes } from "@/lib/learning"
import type { getLibraryFormations } from "@/lib/data-access"

type Courses = Awaited<ReturnType<typeof getLibraryFormations>>
const views = [
  ["all", "Explorar"],
  ["enrolled", "En curso"],
  ["completed", "Completados"],
]
const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()

export function LibraryContent({
  formations,
  hasFullAccess,
}: {
  formations: Courses
  hasFullAccess: boolean
}) {
  const params = useSearchParams()
  const view = views.find(([key]) => key === params.get("vista"))?.[0] ?? "all"
  const level = params.get("nivel") || ""
  const difficulty = Object.hasOwn(difficultyLabels, level) ? level : ""
  const [query, setQuery] = useState(params.get("q") || "")
  const [expanded, setExpanded] = useState(false)
  const term = normalize(query.trim())
  const resume = formations
    .filter((course) => course.isEnrolled && course.nextLesson && !course.isCompleted)
    .sort((a, b) => b.lastActive - a.lastActive)[0]
  const results = formations.filter(
    (item) =>
      (!term || normalize(`${item.title} ${item.description ?? ""}`).includes(term)) &&
      (!difficulty || item.difficulty === difficulty) &&
      (view === "enrolled" ? item.isEnrolled && !item.isCompleted : view !== "completed" || item.isCompleted),
  )
  if (view === "enrolled") results.sort((a, b) => b.lastActive - a.lastActive)

  // Historial nativo de Next: volver desde el temario conserva filtros y scroll.
  function changeFilters(changes: Record<string, string>) {
    const url = new URL(window.location.href)
    for (const [key, value] of Object.entries(changes)) {
      if (value) url.searchParams.set(key, value)
      else url.searchParams.delete(key)
    }
    window.history.replaceState(null, "", url)
  }

  function clear() {
    setQuery("")
    setExpanded(false)
    changeFilters({ q: "", vista: "", nivel: "" })
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3 text-[#193f38]">
        <div className="space-y-1">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest">
            <BookOpen size={16} aria-hidden /> Academia
          </p>
          <h1 className="font-display text-3xl leading-tight tracking-tight sm:text-4xl">
            ¿Qué quieres entrenar?
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 max-[380px]:[&>a]:px-2">
          <Link className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#193f38] px-4 text-sm font-bold text-white hover:bg-[#26574d]" href="/itinerario">
            Mi itinerario <ArrowRight size={16} aria-hidden />
          </Link>
          <GardenLink />
        </div>
      </header>
      {resume?.nextLesson && (
        <Link
          href={`/learn/${resume.slug}/${resume.nextLesson.id}`}
          className="group flex items-center gap-3 rounded-2xl bg-[#193f38] p-4 text-white sm:gap-5 sm:p-5"
        >
          <div className="relative hidden size-20 shrink-0 overflow-hidden rounded-xl sm:block">
            <MediaImage src={resume.thumbnailUrl} seed={resume.slug} alt="" fill sizes="80px" className="object-cover" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-xs font-semibold text-[#ffdc68]">Retomar curso · {resume.progress}%</p>
            <p className="line-clamp-2 font-display text-xl leading-snug [overflow-wrap:anywhere] sm:text-2xl">{resume.nextLesson.title}</p>
            <p className="truncate text-sm text-white/85">{resume.title}</p>
          </div>
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#ffdc68] text-[#193f38] transition-colors group-hover:bg-white">
            <ArrowRight size={20} aria-hidden />
          </span>
        </Link>
      )}
      <section aria-label="Prácticas breves" className="text-[#193f38]">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-x-3">
          <h2 className="font-display text-xl sm:text-2xl">Prácticas breves</h2>
          <a className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold hover:underline" href="#cursos">Ir a cursos <ArrowRight aria-hidden size={16} className="rotate-90" /></a>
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
                <span className="text-xs font-medium">{skills[key].minutes} min</span>
              </span>
              <span className="my-auto flex items-center justify-between gap-1 text-sm font-bold leading-snug [overflow-wrap:anywhere] sm:text-base">
                {skills[key].title}
                <ArrowRight aria-hidden size={15} className="shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-1" />
              </span>
            </Link>
          ))}
        </div>
      </section>
      <section id="cursos" aria-label="Buscar y filtrar cursos" className="scroll-mt-24 space-y-3 pt-2">
        <h2 className="font-display text-2xl text-[#193f38]">Cursos de la academia</h2>
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search
              aria-hidden
              className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              value={query}
              className="min-h-12 rounded-full border-[#b8c5bd] bg-card pl-10 text-base"
              aria-label="Buscar cursos"
              placeholder="Buscar cursos"
              onChange={(event) => {
                setQuery(event.target.value)
                changeFilters({ q: event.target.value })
              }}
            />
          </div>
          <Button
            type="button"
            className="min-h-12 rounded-full border-[#b8c5bd] bg-card px-4"
            variant="outline"
            aria-expanded={expanded}
            aria-controls="course-filters"
            onClick={() => setExpanded(!expanded)}
          >
            <SlidersHorizontal aria-hidden size={16} /> Filtros{difficulty && " (1)"}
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
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <div role="group" aria-label="Estado del curso" className="flex flex-wrap gap-1 rounded-2xl bg-card p-1">
            {views.map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={view === key}
                className="min-h-11 rounded-xl px-1.5 text-xs font-semibold hover:bg-secondary aria-pressed:bg-[#193f38] aria-pressed:text-white sm:px-4 sm:text-sm"
                onClick={() => changeFilters({ vista: key === "all" ? "" : key })}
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
              <button className="min-h-11 text-primary-strong underline" type="button" onClick={clear}>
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
                className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#dee5da] bg-card shadow-sm transition-shadow hover:shadow-md [overflow-wrap:anywhere]"
              >
                <div className="relative aspect-[2/1] overflow-hidden">
                  <MediaImage
                    src={item.thumbnailUrl}
                    seed={item.slug}
                    alt=""
                    fill
                    priority={index === 0}
                    sizes="(max-width: 640px) 95vw, 390px"
                    className="object-cover"
                  />
                </div>
                <div className="flex grow flex-col gap-3 p-5">
                  <div className="flex flex-wrap gap-x-2 gap-y-1 text-xs font-medium text-primary-strong">
                    {item.difficulty && <span>{difficultyLabels[item.difficulty]}</span>}
                    <span>
                      {item.lessonsCount} {item.lessonsCount === 1 ? "clase" : "clases"}
                    </span>
                    {item.formats.length > 0 && <span>· {item.formats.map(type => lessonTypes[type]).join(", ")}</span>}
                    {!!item.duration && <span>· {classDuration(item.duration * 60)}</span>}
                  </div>
                  <h2 className="font-display text-2xl leading-tight text-[#193f38] group-hover:text-primary-strong">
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
                        <p>
                          {item.completedCount} de {item.lessonsCount} completadas · {item.progress}%
                        </p>
                        <Progress value={item.progress} aria-label={`Progreso de ${item.title}`} />
                      </div>
                    )}
                    <span className="flex items-center gap-2 font-semibold text-primary-strong">
                      {item.isCompleted && <CheckCircle2 size={16} aria-hidden />}
                      {!item.lessonsCount
                        ? "Próximamente"
                        : item.isCompleted
                          ? "Repasar curso"
                          : !hasFullAccess && item.nextLesson
                            ? item.unlockedCount === 1
                              ? "1 clase gratis"
                              : `${item.unlockedCount} clases gratis`
                            : "Ver temario"}
                      <ArrowRight size={16} className="ml-auto" aria-hidden />
                    </span>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <section className="space-y-4 rounded-2xl border border-[#dee5da] bg-card p-6 text-center text-[#193f38]">
          <h2 className="font-display text-2xl">
            {formations.length ? "No hay cursos que coincidan" : "Aún no hay cursos publicados"}
          </h2>
          {formations.length > 0 ? <Button onClick={clear}>Limpiar filtros</Button> : (
            <Link href="/entrenador" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#dfeee0] px-4 text-sm font-semibold hover:bg-[#cce6ce]">
              Ir al entrenador <ArrowRight size={16} aria-hidden />
            </Link>
          )}
        </section>
      )}
      {!hasFullAccess && results.some((item) => item.unlockedCount < item.lessonsCount) && <FreeTierBanner />}
    </div>
  )
}
