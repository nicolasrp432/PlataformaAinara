"use client"

import { WhyVideo } from "@/components/video/why-video"
import { useEffect, useRef, useState, useTransition, type CSSProperties } from "react"
import Link from "next/link"
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  FileText,
  History,
  LockKeyhole,
  NotebookPen,
  PencilLine,
  Plus,
  Sparkles,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { WheelChart } from "@/components/life-wheel/wheel-chart"
import { AreaIcon } from "@/components/life-wheel/area-icon"
import { AreaChanges } from "@/components/life-wheel/area-changes"
import { LifeWheelReport } from "@/components/life-wheel/life-wheel-report"
import { useUserStore } from "@/lib/store/user-store"
import { useIsMobile } from "@/lib/hooks/use-is-mobile"
import { cn } from "@/lib/utils"
import {
  INITIAL_SCORES,
  LIFE_AREAS,

  scoreChange,
  selectLifeWheelEntry,
  wheelAverage,
  type LifeAreaKey,
  type LifeWheelEntry,
} from "@/lib/life-wheel"
import { WheelNextStep } from "@/components/life-wheel/wheel-next-step"
import { wheelExtremes, wheelSteps } from "@/lib/wheel-steps"
import { saveLifeWheel } from "./actions"

const formatShortDate = (value: string) =>
  new Date(value).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })

const formatDay = (value: string) =>
  new Date(value).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" })

/** Rueda inventada para enseñar qué se obtiene antes de tener una propia. */
const EXAMPLE = { health: 6, relationships: 8, family: 7, work: 4, money: 5, growth: 7, leisure: 3, environment: 8 }
const HOW_TO = [
  ["Puntúa ocho áreas", "Del 1 al 10, según cómo te sientes hoy. No hay notas buenas ni malas."],
  ["Mira el dibujo", "Verás de un vistazo qué está cuidado y qué te pide atención."],
  ["Elige un paso", "Uno pequeño, para esta semana. Dentro de un mes podrás comparar."],
] as const

const SCORE_BUTTONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const

export function LifeWheelClient({
  userId,
  entries,
  baseline: initialBaseline,
  unavailable = false,
}: {
  userId: string
  entries: LifeWheelEntry[]
  baseline?: LifeWheelEntry | null
  unavailable?: boolean
}) {
  const { addXP } = useUserStore()
  const [history, setHistory] = useState(entries)
  const [baseline, setBaseline] = useState(
    initialBaseline === undefined ? (entries.at(-1) ?? null) : initialBaseline
  )
  const [scores, setScores] = useState({ ...INITIAL_SCORES })
  const [rated, setRated] = useState<LifeAreaKey[]>([])
  const [activeIndex, setActiveIndex] = useState(0)
  const [focus, setFocus] = useState<LifeAreaKey>("health")
  const [focusTouched, setFocusTouched] = useState(false)
  const [drafts, setDrafts] = useState<Partial<Record<LifeAreaKey, string>>>({})
  const intention = drafts[focus] ?? ""
  const plan = wheelSteps[focus]
  const customDraft = Boolean(intention.trim() && intention !== plan.step && intention !== plan.tiny)
  function writeStep(value: string) {
    setFocusTouched(true)
    setDrafts((existing) => ({ ...existing, [focus]: value }))
    setSaved(false)
  }
  const [comparison, setComparison] = useState("baseline")
  const [mode, setMode] = useState<"view" | "edit">("view")
  const [viewed, setViewed] = useState<LifeAreaKey | null>(null)
  const compact = useIsMobile(1280)
  const [pending, startTransition] = useTransition()
  const [saved, setSaved] = useState(false)
  const [reportEntry, setReportEntry] = useState<LifeWheelEntry | null>(null)
  const questionHeading = useRef<HTMLHeadingElement>(null)
  const planHeading = useRef<HTMLHeadingElement>(null)

  const previous =
    comparison === "baseline"
      ? baseline
      : history.find((entry) => entry.id === comparison)
  const complete = rated.length === LIFE_AREAS.length
  const active = LIFE_AREAS[activeIndex]
  const highlights = complete ? wheelExtremes(scores) : null
  const focusLabel = LIFE_AREAS.find((a) => a.key === focus)?.label
  const latest = history[0]

  const update = (key: LifeAreaKey, value: number) => {
    const nextScores = { ...scores, [key]: value }
    const nextRated = rated.includes(key) ? rated : [...rated, key]
    setScores(nextScores)
    setRated(nextRated)
    setSaved(false)

    // Never break a tie by treating the first area as a weaker score.
    if (nextRated.length === LIFE_AREAS.length && !focusTouched) {
      const { lowest } = wheelExtremes(nextScores)
      setFocus(lowest.length === 1 ? lowest[0] : latest?.focus ?? "health")
    }
  }

  useEffect(() => {
    if (!reportEntry) return
    document.getElementById("life-wheel-report-title")?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [reportEntry])

  function chooseArea(index: number, scroll = true) {
    setActiveIndex(index)
    requestAnimationFrame(() => {
      questionHeading.current?.focus({ preventScroll: true })
      if (scroll) questionHeading.current?.scrollIntoView({ block: "center" })
    })
  }

  function advanceArea() {
    if (pending || !rated.includes(active.key)) return
    const next = LIFE_AREAS.findIndex(
      (area, index) => index > activeIndex && !rated.includes(area.key)
    )
    const remaining = LIFE_AREAS.findIndex(
      (area) => area.key !== active.key && !rated.includes(area.key)
    )
    if (next >= 0 || remaining >= 0) {
      chooseArea(next >= 0 ? next : remaining)
    } else {
      planHeading.current?.focus()
      planHeading.current?.scrollIntoView({
        block: "center",
      })
    }
  }

  function save() {
    if (!complete || pending || saved || unavailable || !intention.trim()) return
    startTransition(async () => {
      try {
        const result = await saveLifeWheel({ scores, focus, intention }, userId)
        if (result.error) {
          toast.error(result.error)
          return
        }
        if (result.entry) {
          const entry = result.entry
          setHistory((current) => [entry, ...current].slice(0, 24))
          setBaseline((current) => current ?? entry)
          setComparison("baseline")
          setSaved(true)
          setMode("view")
          setViewed(null)
          setReportEntry(entry)
          if (result.xpAwarded) {
            addXP(result.xpAwarded, Boolean(result.leveledUp))
            toast.success(`Rueda guardada · +${result.xpAwarded} XP`)
          } else {
            toast.success("Tu evaluación ha quedado guardada.")
          }
        }
      } catch {
        toast.error("No se pudo conectar. Tus respuestas siguen aquí; vuelve a intentarlo.")
      }
    })
  }

  function openReport(id: string) {
    const entry =
      selectLifeWheelEntry(history, id) ??
      (baseline?.id === id ? baseline : null)
    if (entry) setReportEntry(entry)
  }

  /** Retoma lo que hubiera a medias; tras guardar, empieza de cero. */
  function openEditor() {
    if (saved) startNew()
    else chooseArea(activeIndex, false)
    setMode("edit")
    window.scrollTo(0, 0)
  }

  function startNew() {
    setScores({ ...INITIAL_SCORES })
    setRated([])
    chooseArea(0, false)
    setFocus("health")
    setFocusTouched(false)
    setDrafts({})
    setSaved(false)
    setReportEntry(null)
  }

  function printReport() {
    if (!reportEntry) return
    const originalTitle = document.title
    document.title = `mitra-rueda-de-la-vida-${reportEntry.created_at.slice(0, 10)}.pdf`
    window.addEventListener(
      "afterprint",
      () => {
        document.title = originalTitle
      },
      { once: true }
    )
    window.print()
  }

  if (reportEntry) {
    return (
      <div className="life-wheel-report-view space-y-6">
        <div className="life-wheel-report-actions flex flex-wrap items-center justify-between gap-3">
          <Button variant="outline" onClick={() => setReportEntry(null)} className="rounded-xl">
            <PencilLine size={16} /> Volver a mi rueda
          </Button>
          <Button variant="outline" asChild>
            <Link href="/reflexion"><NotebookPen size={16} /> Ir a mi diario</Link>
          </Button>
          <Button title="Descargar PDF desde el diálogo de impresión" onClick={printReport} className="rounded-xl bg-primary text-primary-foreground hover:bg-accent">
            <Download size={16} /> Imprimir o guardar PDF
          </Button>
        </div>
        <WheelNextStep key={reportEntry.id} entry={reportEntry} baseline={baseline} />
        <LifeWheelReport entry={reportEntry} />
      </div>
    )
  }

  const editing = mode === "edit"
  const shownArea = viewed ?? latest?.focus
  const compared = latest && previous && previous.id !== latest.id ? previous : null

  return (
    <div className="life-wheel-experience mx-auto max-w-6xl space-y-5 sm:space-y-6">
      <header className="flex items-start justify-between gap-3 text-forest">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-medium leading-[1.05] tracking-tight sm:text-5xl">
            Rueda de la vida
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground sm:text-base">
            {editing
              ? "Puntúa cómo te sientes hoy, del 1 al 10."
              : latest
                ? `Tu última rueda · ${formatDay(latest.created_at)}`
                : "Ocho áreas de tu vida en un solo dibujo."}
          </p>
        </div>
        {editing ? (
          <Button variant="outline" onClick={() => setMode("view")} className="shrink-0 rounded-full">
            <ArrowLeft size={16} aria-hidden /> Salir
          </Button>
        ) : baseline && (
          <Select onValueChange={openReport}>
            <SelectTrigger
              aria-label="Abrir informe guardado"
              className="min-h-11 w-auto shrink-0 gap-2 rounded-full border-hairline bg-card px-3.5 text-sm font-semibold"
            >
              <History className="h-4 w-4 text-muted-foreground" aria-hidden />
              <span className="hidden sm:inline"><SelectValue placeholder="Historial" /></span>
            </SelectTrigger>
            <SelectContent>
              {[baseline, ...history.filter(e => e.id !== baseline.id)].map((entry) => (
                <SelectItem key={entry.id} value={entry.id}>
                  {formatShortDate(entry.created_at)}
                  {entry.id === baseline.id ? " · Inicio" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </header>

      {unavailable && (
        <p
          role="alert"
          className="rounded-2xl border border-warning-border bg-warning-soft p-4 text-sm text-warning-strong"
        >
          El historial no está disponible temporalmente. Puedes explorar tu rueda, pero el guardado está pausado.
        </p>
      )}

      {/* Sin rueda todavía: qué es, cómo se hace y un solo botón. */}
      {!editing && !latest && (
        <section className="ainara-panel grid items-center gap-x-10 gap-y-5 md:grid-cols-[1fr_.85fr]" aria-labelledby="wheel-start-title">
          <h2 id="wheel-start-title" className="text-balance font-display text-2xl font-medium leading-tight text-forest sm:text-4xl md:col-start-1 md:self-end">
            Crea tu primera rueda en dos minutos
          </h2>
          <figure className="mx-auto w-full max-w-[13rem] text-center md:col-start-2 md:row-span-2 md:row-start-1 md:max-w-sm">
            <WheelChart scores={EXAMPLE} labels={!compact} />
            <figcaption className="mt-2 text-xs text-muted-foreground">Ejemplo inventado. La tuya será distinta.</figcaption>
          </figure>
          <div className="space-y-5 md:col-start-1 md:self-start">
            <ol className="space-y-3.5">
              {HOW_TO.map(([title, text], index) => (
                <li key={title} className="flex gap-3">
                  <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-forest-soft text-sm font-semibold text-forest">{index + 1}</span>
                  <span className="text-sm leading-relaxed text-muted-foreground">
                    <strong className="block text-base font-semibold leading-snug text-forest">{title}</strong>
                    {text}
                  </span>
                </li>
              ))}
            </ol>
            <Button size="lg" onClick={openEditor} className="w-full rounded-full sm:w-auto">
              {rated.length ? `Seguir con mi rueda · ${rated.length}/8` : "Crear mi rueda"} <ArrowRight size={18} aria-hidden />
            </Button>
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <LockKeyhole size={14} aria-hidden /> Solo tú puedes verla.
            </p>
          </div>
        </section>
      )}

      {/* Con rueda: lo primero es verla. */}
      {!editing && latest && shownArea && (
        <div className="grid items-start gap-5 lg:grid-cols-[1.08fr_.92fr] lg:gap-6">
          <section className="ainara-panel wheel-map-panel !px-2 !pt-3 sm:!px-8 sm:!pt-6" aria-label="Tu rueda">
            <WheelChart scores={latest.scores} previous={compared?.scores} active={shownArea} onSelect={setViewed} className="max-w-[34rem]" />
            <p className="mt-1 px-3 text-center text-sm text-muted-foreground">Toca un área para ver tu paso.</p>
            <div className="mt-4 flex flex-col gap-2 px-3 sm:flex-row sm:justify-center">
              <Button size="lg" onClick={openEditor} className="rounded-full">
                <Plus size={18} aria-hidden /> {rated.length && !saved ? `Seguir valorando · ${rated.length}/8` : "Hacer otra rueda"}
              </Button>
              <Button size="lg" variant="ghost" onClick={() => openReport(latest.id)} className="rounded-full">
                <FileText size={18} aria-hidden /> Ver informe
              </Button>
            </div>
          </section>

          <div className="min-w-0 space-y-5 lg:space-y-6">
            <WheelNextStep key={latest.id} entry={latest} baseline={baseline} area={shownArea} onArea={setViewed} />
            <WhyVideo id="rueda" className="max-w-none" />
          </div>

          {baseline && (
            <section className="ainara-panel lg:col-span-2" aria-labelledby="wheel-evolution-title">
              <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
                <h2 id="wheel-evolution-title" className="font-display text-2xl font-medium text-forest">
                  Qué ha cambiado
                </h2>
                {history.length > 1 && (
                  <label className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground" htmlFor="wheel-comparison">
                    Desde
                    <Select value={comparison} onValueChange={setComparison}>
                      <SelectTrigger id="wheel-comparison" className="min-h-11 min-w-0 rounded-full border-hairline px-4 text-sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="baseline">Inicio · {formatDay(baseline.created_at)}</SelectItem>
                        {history
                          .filter((entry) => entry.id !== baseline.id && entry.id !== latest.id)
                          .map((entry) => (
                            <SelectItem key={entry.id} value={entry.id}>{formatDay(entry.created_at)}</SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </label>
                )}
              </div>
              {compared ? (
                <>
                  <p className="mb-4 mt-1 text-sm text-muted-foreground">
                    El círculo vacío es dónde estabas; el relleno, dónde estás. Media: {wheelAverage(compared.scores).toFixed(1).replace(".", ",")} → {wheelAverage(latest.scores).toFixed(1).replace(".", ",")}.
                  </p>
                  <AreaChanges before={compared.scores} now={latest.scores} focus={latest.focus} />
                </>
              ) : (
                <p className="mt-2 max-w-prose text-muted-foreground">
                  Esta es tu primera rueda. Cuando guardes otra, aquí verás qué áreas se han movido. Un mes es un buen margen.
                </p>
              )}
              <Link className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-forest underline-offset-4 hover:underline" href="/mi-mapa/evolucion">
                Ver mi evolución completa <ArrowRight size={16} aria-hidden />
              </Link>
            </section>
          )}
        </div>
      )}

      {!editing && !latest && <WhyVideo id="rueda" />}

      {/* Valorar: la rueda crece mientras respondes. */}
      {editing && <div className="grid items-start gap-5 xl:grid-cols-[0.95fr_1.15fr] xl:gap-6">
        <section
          className="wheel-map-panel xl:rounded-xl xl:border xl:border-hairline xl:bg-card xl:p-8 space-y-4 xl:sticky xl:top-8"
          aria-label="Tu mapa actual"
        >
          <WheelChart
            scores={scores}
            rated={rated}
            active={active.key}
            previous={previous?.scores}
            labels={!compact}
            className="max-w-[13rem] sm:max-w-[17rem] xl:max-w-[30rem]"
          />

          {highlights && (
            <div className="space-y-2 rounded-lg border border-hairline bg-secondary p-4 text-sm text-forest">
              <p className="font-semibold">Al observar tu rueda</p>
              {highlights.lowest.length === LIFE_AREAS.length ? (
                <p>Has dado la misma puntuación a todas las áreas. ¿Cuál te gustaría cuidar primero?</p>
              ) : (
                <>
                  <p><strong>Mayor puntuación · </strong>{LIFE_AREAS.filter((a) => highlights.highest.includes(a.key)).map((a) => a.label).join(" · ")}</p>
                  <p><strong>Menor puntuación · </strong>{LIFE_AREAS.filter((a) => highlights.lowest.includes(a.key)).map((a) => a.label).join(" · ")}</p>
                  <p>¿Hay algo de un área que te gustaría probar en otra?</p>
                </>
              )}
              <button type="button" className="inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4" onClick={advanceArea}>
                Revisar mi foco <ArrowRight size={16} aria-hidden />
              </button>
            </div>
          )}
        </section>

        {/* Derecha: selección por iconos + puntuación rápida 1-10 + paso semanal */}
        <div className="min-w-0 space-y-5">
          <section className="ainara-panel space-y-4" aria-labelledby="wheel-rate-title">
            <h2 id="wheel-rate-title" className="sr-only">
              Valorar las ocho áreas de tu vida
            </h2>
            <span
              role="progressbar"
              aria-label="Áreas valoradas"
              aria-valuemin={0}
              aria-valuemax={LIFE_AREAS.length}
              aria-valuenow={rated.length}
              className="sr-only"
            />

            {/* Tira de progreso: ocho áreas a un toque */}
            <div
              className="grid grid-cols-8 gap-1 sm:gap-1.5"
              role="group"
              aria-label="Áreas de tu vida"
            >
              {LIFE_AREAS.map((area, index) => {
                const isSelected = activeIndex === index
                const isRated = rated.includes(area.key)
                return (
                  <button
                    key={area.key}
                    type="button"
                    disabled={pending}
                    aria-pressed={isSelected}
                    aria-label={`${area.label}: ${isRated ? `${scores[area.key]} de 10` : "sin puntuar"}`}
                    title={area.label}
                    onClick={() => chooseArea(index)}
                    style={{ "--area-color": area.color } as CSSProperties}
                    className={cn(
                      "flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl border transition-colors",
                      isSelected
                        ? "border-forest bg-forest text-white"
                        : isRated
                          ? "border-hairline bg-forest-soft text-forest"
                          : "border-hairline text-muted-foreground hover:bg-secondary"
                    )}
                  >
                    <AreaIcon area={area.key} size={18} />
                    <span className="text-xs font-semibold tabular-nums">
                      {isRated ? scores[area.key] : "·"}
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Tarjeta de puntuación rápida del área activa */}
            <div
              className="pt-1"
              style={{ "--area-color": active.color } as CSSProperties}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 flex-1 basis-44 items-center gap-3">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-xs"
                    style={{ backgroundColor: active.color }}
                  >
                    <AreaIcon area={active.key} size={20} />
                  </span>
                  <div className="min-w-0">
                    <h3 ref={questionHeading} tabIndex={-1} aria-describedby="wheel-active-question" id="wheel-active-label" className="font-display text-2xl font-medium text-forest outline-none">
                      {active.label}
                    </h3>
                    <p id="wheel-active-question" className="text-sm text-muted-foreground">
                      {active.question}
                    </p>
                  </div>
                </div>
                {rated.includes(active.key) ? (
                  <output
                    htmlFor="wheel-rating"
                    className="shrink-0 font-display text-2xl font-semibold tabular-nums text-foreground"
                  >
                    {scores[active.key]}
                    <span className="text-sm font-normal text-muted-foreground">/10</span>
                  </output>
                ) : <span className="text-xs font-medium text-muted-foreground">Sin puntuar</span>}
              </div>

              {/* Botones 1-10 directos en un toque */}
              <div
                className="mt-6 grid grid-cols-5 gap-1.5 sm:grid-cols-10"
                role="group"
                aria-label={`Puntuación para ${active.label}`}
              >
                {SCORE_BUTTONS.map((num) => {
                  const isCurrent = scores[active.key] === num && rated.includes(active.key)
                  return (
                    <button
                      key={num}
                      type="button"
                      disabled={pending}
                      aria-pressed={isCurrent}
                      onClick={() => update(active.key, num)}
                      className={cn(
                        "flex min-h-11 items-center justify-center rounded-xl border text-sm font-semibold tabular-nums transition-all active:scale-95",
                        isCurrent
                          ? "border-primary-strong bg-primary text-primary-foreground shadow-xs"
                          : "border-border/35 bg-card text-foreground hover:border-primary/60 hover:bg-primary/10"
                      )}
                    >
                      {num}
                    </button>
                  )
                })}
              </div>

              <div className="mt-2 flex justify-between text-xs text-muted-foreground">
                <span>1 · Muy poco</span><span>10 · Mucho</span>
              </div>

              {rated.includes(active.key) && (
                <input
                  id="wheel-rating"
                  className="wheel-range mt-3"
                  type="range"
                  min={1}
                  max={10}
                  step={1}
                  value={scores[active.key]}
                  aria-labelledby="wheel-active-label"
                  aria-describedby="wheel-active-question"
                  aria-valuetext={`${scores[active.key]} de 10`}
                  disabled={pending}
                  onChange={(event) => update(active.key, Number(event.target.value))}
                />
              )}

              {previous && rated.includes(active.key) && (
                <p className="mt-2 text-center text-xs font-medium text-muted-foreground">
                  {scoreChange(scores[active.key], previous.scores[active.key])} respecto a{" "}
                  {comparison === "baseline" ? "tu inicio" : "la elegida"} ({previous.scores[active.key]}/10)
                </p>
              )}

              <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={activeIndex === 0 || pending}
                  onClick={() => chooseArea(activeIndex - 1)}
                  className="min-h-11 rounded-xl text-xs"
                >
                  <ArrowLeft size={14} className="mr-1" /> Anterior
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={pending || !rated.includes(active.key)}
                  onClick={advanceArea}
                  className="min-h-11 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-accent"
                >
                  {complete
                    ? "Elegir mi foco"
                    : "Siguiente área"}
                  <ArrowRight size={14} className="ml-1" />
                </Button>
              </div>
            </div>
          </section>

          {/* Paso 2 compacto: foco visual + paso concreto */}
          {complete && (
            <section className="ainara-panel space-y-4" aria-labelledby="wheel-plan-title">
              <div className="flex items-center justify-between gap-2">
                <h2
                  ref={planHeading}
                  tabIndex={-1}
                  id="wheel-plan-title"
                  className="font-display text-xl font-medium text-foreground"
                >
                  Tu foco esta semana
                </h2>
                <span className="inline-flex items-center gap-1 text-3xs text-muted-foreground">
                  <LockKeyhole size={12} aria-hidden="true" />
                  Privado
                </span>
              </div>

              <p className="rounded-2xl bg-forest-soft p-4 text-sm text-forest">
                {!focusTouched && highlights && highlights.lowest.length > 1
                  ? latest
                    ? "Hay varias áreas con la misma puntuación mínima. Partes de tu foco anterior. "
                    : "Hay varias áreas con la misma puntuación mínima. Partes de la primera área de la lista. "
                  : !focusTouched
                    ? "Tu puntuación más baja es una opción para empezar. "
                    : ""}
                Elige el área que te importe hoy. Se guardará el paso de <strong>{focusLabel}</strong>.
              </p>

              {/* Selector visual con iconos para elegir el foco */}
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Área de foco">
                {LIFE_AREAS.map((area) => {
                  const isFocus = focus === area.key
                  return (
                    <button
                      key={area.key}
                      type="button"
                      disabled={pending}
                      aria-pressed={isFocus}
                      onClick={() => {
                        setFocus(area.key)
                        setFocusTouched(true)
                        setSaved(false)
                      }}
                      className={cn(
                        "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all",
                        isFocus
                          ? "border-primary-strong bg-primary text-primary-foreground shadow-2xs"
                          : "border-border/35 bg-secondary/60 text-foreground hover:border-primary/50"
                      )}
                    >
                      <AreaIcon area={area.key} size={13} />
                      <span>{area.label}</span>
                    </button>
                  )
                })}
              </div>

              <p className="font-display text-xl">{plan.question}</p>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="wheel-intention" className="text-xs font-semibold text-foreground">
                    Un paso pequeño y posible
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={pending || customDraft}
                      onClick={() => writeStep(plan.step)}
                      className="inline-flex min-h-11 items-center gap-1 rounded-full bg-[#f6d25c] px-3 text-sm font-semibold text-forest hover:bg-[#f6d25c] disabled:opacity-60"
                    >
                      <Sparkles size={14} aria-hidden /> Usar sugerencia
                    </button>
                    <button type="button" disabled={pending || customDraft} onClick={() => writeStep(plan.tiny)}
                      className="min-h-11 rounded-full border px-3 text-sm font-semibold hover:bg-secondary disabled:opacity-60">
                      Probar algo más breve
                    </button>
                  </div>
                </div>
                <Textarea
                  id="wheel-intention"
                  value={intention}
                  disabled={pending}
                  maxLength={500}
                  onChange={(event) => writeStep(event.target.value)}
                  placeholder={plan.step}
                  rows={2}
                  className="rounded-2xl border-border/45 bg-card text-base"
                  aria-describedby="wheel-step-hint"
                />
                <p id="wheel-step-hint" className="text-sm text-muted-foreground">
                  {customDraft ? "Para usar una sugerencia, vacía primero el texto. " : "Adapta la idea a tu día. "}
                  Los borradores de otras áreas se conservan hasta que salgas o empieces otra rueda.
                </p>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  className="min-h-11 flex-1 gap-2 rounded-xl bg-primary font-semibold text-primary-foreground shadow-sm hover:bg-accent"
                  onClick={save}
                  disabled={
                    !complete ||
                    !intention.trim() ||
                    pending ||
                    unavailable ||
                    saved
                  }
                >
                  <Check size={16} />
                  {pending
                    ? "Guardando…"
                    : saved
                      ? "Evaluación guardada"
                      : "Guardar rueda · +30 XP"}
                </Button>
              </div>
            </section>
          )}
        </div>
      </div>}
    </div>
  )
}
