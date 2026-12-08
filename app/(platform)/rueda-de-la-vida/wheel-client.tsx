"use client"

import { useRef, useState, useTransition, type CSSProperties } from "react"
import Link from "next/link"
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  Download,
  Flag,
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
import { LifeWheelReport } from "@/components/life-wheel/life-wheel-report"
import { useUserStore } from "@/lib/store/user-store"
import { cn } from "@/lib/utils"
import {
  INITIAL_SCORES,
  LIFE_AREAS,
  lifeWheelHighlights,
  scoreChange,
  selectLifeWheelEntry,
  wheelAverage,
  type LifeAreaKey,
  type LifeWheelEntry,
} from "@/lib/life-wheel"
import { saveLifeWheel } from "./actions"

const formatShortDate = (value: string) =>
  new Date(value).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })

const QUICK_STEPS: Record<LifeAreaKey, string> = {
  health: "Caminar 20 minutos, tres días esta semana.",
  relationships: "Dedicar un rato sin pantallas a alguien importante para mí.",
  family: "Llamar a un familiar o quedar con una amistad.",
  work: "Anotar qué tarea me da más calma y claridad esta semana.",
  money: "Revisar mis gastos de la semana durante 15 minutos.",
  growth: "Completar una clase o escribir 5 minutos en mi diario.",
  leisure: "Reservar una tarde para disfrutar sin obligaciones.",
  environment: "Ordenar un rincón de casa para descansar mejor.",
}

const SCORE_BUTTONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const

export function LifeWheelClient({
  entries,
  baseline: initialBaseline,
  unavailable = false,
}: {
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
  const [intention, setIntention] = useState("")
  const [comparison, setComparison] = useState("baseline")
  const [pending, startTransition] = useTransition()
  const [saved, setSaved] = useState(false)
  const [reportEntry, setReportEntry] = useState<LifeWheelEntry | null>(null)
  const planHeading = useRef<HTMLHeadingElement>(null)

  const previous =
    comparison === "baseline"
      ? baseline
      : history.find((entry) => entry.id === comparison)
  const complete = rated.length === LIFE_AREAS.length
  const active = LIFE_AREAS[activeIndex]
  const highlights = complete ? lifeWheelHighlights(scores) : null
  const latest = history[0]

  const update = (key: LifeAreaKey, value: number) => {
    const nextScores = { ...scores, [key]: value }
    const nextRated = rated.includes(key) ? rated : [...rated, key]
    setScores(nextScores)
    setRated(nextRated)
    setSaved(false)

    // Sugerir automáticamente el área con menor puntuación como foco al completar las 8
    if (nextRated.length === LIFE_AREAS.length && !focusTouched) {
      const lowest = lifeWheelHighlights(nextScores).attention.key
      setFocus(lowest)
    }
  }

  function advanceArea() {
    update(active.key, scores[active.key])
    const next = LIFE_AREAS.findIndex(
      (area, index) => index > activeIndex && !rated.includes(area.key)
    )
    const remaining = LIFE_AREAS.findIndex(
      (area) => area.key !== active.key && !rated.includes(area.key)
    )
    if (next >= 0 || remaining >= 0) {
      setActiveIndex(next >= 0 ? next : remaining)
    } else {
      planHeading.current?.focus()
      planHeading.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      })
    }
  }

  function save() {
    startTransition(async () => {
      try {
        const result = await saveLifeWheel({ scores, focus, intention })
        if (result.error) {
          toast.error(result.error)
          return
        }
        if (result.entry) {
          const entry = result.entry
          setHistory((current) => [entry, ...current].slice(0, 24))
          setBaseline((current) => current ?? entry)
          setSaved(true)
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

  function startNew() {
    setScores({ ...INITIAL_SCORES })
    setRated([])
    setActiveIndex(0)
    setFocusTouched(false)
    setIntention("")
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
          <Button onClick={printReport} className="rounded-xl bg-primary text-primary-foreground hover:bg-accent">
            <Download size={16} /> Descargar PDF
          </Button>
        </div>
        <LifeWheelReport entry={reportEntry} />
      </div>
    )
  }

  return (
    <div className="life-wheel-experience space-y-6">
      {/* Cabecera compacta y visual */}
      <header className="ainara-page-header flex flex-wrap items-center justify-between gap-4 pb-5">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-primary/30 bg-primary/15 text-primary-strong">
            <Compass size={24} aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
              Rueda de la vida
            </h1>
            <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
              Valora 8 áreas del 1 al 10 y elige un paso para esta semana.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            aria-live="polite"
            className="inline-flex items-center gap-1.5 rounded-full border border-primary/35 bg-primary/15 px-3 py-1.5 text-xs font-semibold text-primary-strong"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            {rated.length}/8 áreas
          </span>
          {baseline && (
            <Select onValueChange={openReport}>
              <SelectTrigger
                aria-label="Abrir evaluación guardada en PDF"
                className="h-9 w-auto gap-2 rounded-full border-border/50 bg-card px-3 text-xs font-medium"
              >
                <History className="h-3.5 w-3.5 text-muted-foreground" />
                <SelectValue placeholder="Historial PDF" />
              </SelectTrigger>
              <SelectContent>
                {history.map((entry) => (
                  <SelectItem key={entry.id} value={entry.id}>
                    {formatShortDate(entry.created_at)}
                    {entry.id === baseline.id ? " · Inicio" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </header>

      {unavailable && (
        <p
          role="alert"
          className="rounded-2xl border border-warning-border bg-warning-soft p-4 text-sm text-warning-strong"
        >
          El historial no está disponible temporalmente. Puedes explorar tu rueda, pero el guardado está pausado.
        </p>
      )}

      {/* Cuerpo principal en 2 columnas */}
      <div className="grid items-start gap-6 xl:grid-cols-[0.95fr_1.15fr]">
        {/* Izquierda: gráfico en vivo + resumen rápido */}
        <section
          className="ainara-panel wheel-map-panel space-y-4 xl:sticky xl:top-8"
          aria-label="Tu mapa actual"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Tu mapa en vivo
            </span>
            {complete && (
              <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-foreground">
                Media {wheelAverage(scores).toFixed(1)}/10
              </span>
            )}
          </div>

          <WheelChart
            scores={scores}
            rated={rated}
            active={active.key}
            previous={previous?.scores}
          />

          {baseline && (
            <div className="flex items-center gap-2 border-t border-border/30 pt-3">
              <label htmlFor="wheel-comparison" className="shrink-0 text-xs font-medium text-muted-foreground">
                Comparar:
              </label>
              <Select value={comparison} onValueChange={setComparison}>
                <SelectTrigger id="wheel-comparison" className="h-8 flex-1 rounded-xl text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin comparación</SelectItem>
                  <SelectItem value="baseline">
                    Inicio · {formatShortDate(baseline.created_at)}
                  </SelectItem>
                  {history
                    .filter((entry) => entry.id !== baseline.id)
                    .map((entry) => (
                      <SelectItem key={entry.id} value={entry.id}>
                        {formatShortDate(entry.created_at)}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {highlights && (
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="flex items-center gap-2.5 rounded-2xl border border-border/35 bg-secondary/60 p-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-success-soft text-success-strong">
                  <AreaIcon area={highlights.strength.key} size={18} />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Tu apoyo
                  </p>
                  <p className="truncate text-sm font-semibold text-foreground">
                    {highlights.strength.label} · {scores[highlights.strength.key]}/10
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFocus(highlights.attention.key)
                  setFocusTouched(true)
                  setSaved(false)
                  planHeading.current?.focus()
                  planHeading.current?.scrollIntoView({ behavior: "smooth", block: "center" })
                }}
                className="flex items-center gap-2.5 rounded-2xl border border-primary/40 bg-primary/10 p-3 text-left transition-colors hover:bg-primary/20"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-card text-primary-strong">
                  <Flag size={16} />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-primary-strong">
                    Prioridad sugerida
                  </p>
                  <p className="truncate text-sm font-semibold text-foreground">
                    {highlights.attention.label} · {scores[highlights.attention.key]}/10
                  </p>
                </div>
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

            {/* Grid visual de las 8 áreas con iconos */}
            <div
              className="grid grid-cols-2 gap-2 sm:grid-cols-4"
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
                    onClick={() => setActiveIndex(index)}
                    style={{ "--area-color": area.color } as CSSProperties}
                    className={cn(
                      "flex flex-col items-center gap-1.5 rounded-2xl border p-2.5 text-center transition-all duration-150 active:scale-[0.97]",
                      isSelected
                        ? "border-primary-strong/60 bg-primary/15 shadow-xs ring-1 ring-primary-strong/30"
                        : isRated
                          ? "border-border/35 bg-secondary/70 hover:border-primary/40"
                          : "border-border/30 bg-card hover:border-primary/35 hover:bg-secondary/40"
                    )}
                  >
                    <span
                      className="relative flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-2xs"
                      style={{ backgroundColor: area.color }}
                    >
                      <AreaIcon area={area.key} size={18} />
                      {isRated && (
                        <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-card text-success-strong shadow-xs">
                          <Check size={10} strokeWidth={3} />
                        </span>
                      )}
                    </span>
                    <span className="line-clamp-1 text-xs font-semibold text-foreground">
                      {area.label}
                    </span>
                    <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
                      {isRated ? `${scores[area.key]}/10` : "—"}
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Tarjeta de puntuación rápida del área activa */}
            <div
              className="rounded-2xl border border-border/35 bg-secondary/50 p-4 sm:p-5"
              style={{ "--area-color": active.color } as CSSProperties}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-xs"
                    style={{ backgroundColor: active.color }}
                  >
                    <AreaIcon area={active.key} size={20} />
                  </span>
                  <div className="min-w-0">
                    <h3 id="wheel-active-label" className="font-display text-lg font-medium text-foreground">
                      {active.label}
                    </h3>
                    <p id="wheel-active-question" className="text-xs text-muted-foreground">
                      {active.question}
                    </p>
                  </div>
                </div>
                <output
                  htmlFor="wheel-rating"
                  className="shrink-0 font-display text-2xl font-semibold tabular-nums text-foreground"
                >
                  {scores[active.key]}
                  <span className="text-sm font-normal text-muted-foreground">/10</span>
                </output>
              </div>

              {/* Botones 1-10 directos en un toque */}
              <div
                className="mt-4 grid grid-cols-5 gap-1.5 sm:grid-cols-10"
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
                        "flex h-9 items-center justify-center rounded-xl border text-xs font-bold tabular-nums transition-all active:scale-95",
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

              {/* Slider sincronizado */}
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

              {previous && rated.includes(active.key) && (
                <p className="mt-2 text-center text-xs font-medium text-muted-foreground">
                  {scoreChange(scores[active.key], previous.scores[active.key])} respecto a{" "}
                  {comparison === "baseline" ? "tu inicio" : "la elegida"} ({previous.scores[active.key]}/10)
                </p>
              )}

              <div className="mt-4 flex items-center justify-between gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={activeIndex === 0 || pending}
                  onClick={() => setActiveIndex((i) => i - 1)}
                  className="h-9 rounded-xl text-xs"
                >
                  <ArrowLeft size={14} className="mr-1" /> Anterior
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={pending}
                  onClick={advanceArea}
                  className="h-9 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-accent"
                >
                  {rated.filter((key) => key !== active.key).length === 7
                    ? "Elegir mi foco"
                    : "Siguiente área"}
                  <ArrowRight size={14} className="ml-1" />
                </Button>
              </div>
            </div>
          </section>

          {/* Paso 2 compacto: foco visual + paso concreto */}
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
                      "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all",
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

            {/* Paso semanal con botón de sugerencia en 1 toque */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="wheel-intention" className="text-xs font-semibold text-foreground">
                  Un paso pequeño y posible
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setIntention(QUICK_STEPS[focus])
                    setSaved(false)
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-semibold text-primary-strong transition-colors hover:bg-primary/25"
                >
                  <Sparkles size={11} aria-hidden="true" />
                  Usar sugerencia
                </button>
              </div>
              <Textarea
                id="wheel-intention"
                value={intention}
                disabled={pending}
                maxLength={500}
                onChange={(event) => {
                  setIntention(event.target.value)
                  setSaved(false)
                }}
                placeholder={QUICK_STEPS[focus]}
                rows={2}
                className="rounded-2xl border-border/45 bg-card text-sm"
              />
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                className="h-10 flex-1 gap-2 rounded-xl bg-primary font-semibold text-primary-foreground shadow-sm hover:bg-accent"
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
              {saved && (
                <Button variant="outline" className="h-10 rounded-xl" onClick={startNew}>
                  <Plus size={16} /> Nueva
                </Button>
              )}
            </div>

            {!complete && (
              <p className="text-center text-xs text-muted-foreground">
                Faltan {8 - rated.length} {8 - rated.length === 1 ? "área" : "áreas"} por puntuar.
              </p>
            )}
          </section>
        </div>
      </div>

      {/* Evolución compacta solo cuando ya hay historial */}
      {baseline && latest && (
        <section className="ainara-panel space-y-4" aria-labelledby="wheel-evolution-title">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <History size={18} className="text-primary-strong" aria-hidden="true" />
              <h2 id="wheel-evolution-title" className="font-display text-xl font-medium text-foreground">
                Tu evolución
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => openReport(latest.id)}
                className="h-8 rounded-xl text-xs"
              >
                <Download size={14} className="mr-1.5" /> Ver informe PDF
              </Button>
              <Button asChild variant="outline" size="sm" className="h-8 rounded-xl text-xs">
                <Link href="/reflexion">
                  <NotebookPen size={14} className="mr-1.5" /> Llevar a mi diario
                </Link>
              </Button>
            </div>
          </div>

          {latest.id !== baseline.id && (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {LIFE_AREAS.map((area) => (
                <div
                  key={area.key}
                  className="flex items-center gap-2.5 rounded-2xl border border-border/35 bg-secondary/50 p-3"
                >
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white"
                    style={{ backgroundColor: area.color }}
                  >
                    <AreaIcon area={area.key} size={15} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">{area.label}</p>
                    <p className="text-xs font-bold tabular-nums text-foreground">
                      {baseline.scores[area.key]} → {latest.scores[area.key]}
                      <span className="ml-1 text-[11px] font-normal text-muted-foreground">
                        ({scoreChange(latest.scores[area.key], baseline.scores[area.key])})
                      </span>
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center gap-3 rounded-2xl border border-primary/25 bg-secondary/70 p-3.5">
            <Flag size={18} className="shrink-0 text-primary-strong" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-foreground">
                Último foco · {LIFE_AREAS.find((a) => a.key === latest.focus)?.label}
              </p>
              <p className="mt-0.5 break-words text-xs text-muted-foreground">
                {latest.intention}
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
