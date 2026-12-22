"use client"

import * as React from "react"
import { motion, useReducedMotion } from "framer-motion"
import { Flame, NotebookPen, ChevronLeft, ChevronRight, Filter } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import { useIsMobile } from "@/lib/hooks/use-is-mobile"
import type { DailyReflectionEntry } from "@/lib/data-access"
import { ReflectionCalendar } from "./reflection-calendar"
import { MoodSummary } from "./mood-summary"
import { EntryEditor, type DailyPriorityContext } from "./entry-editor"
import { MOOD_ICONS, MOOD_LABELS, MOOD_TONES } from "./moods"

interface ReflexionClientProps {
  moments?: React.ReactNode
  userId: string
  canShare: boolean
  todayEntry: DailyReflectionEntry | null
  recent: DailyReflectionEntry[]
  streak: number
  today: string
  wheelFocus?: DailyPriorityContext | null
}

function shortDate(iso: string) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
  })
}

function shiftDate(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().split("T")[0]
}

export function ReflexionClient({
  moments,
  userId,
  canShare,
  todayEntry,
  recent,
  streak,
  today,
  wheelFocus,
}: ReflexionClientProps) {
  const reduceMotion = useReducedMotion()
  const [selected, setSelected] = React.useState(today)
  const [sheetOpen, setSheetOpen] = React.useState(false)
  const isMobile = useIsMobile(768)
  React.useEffect(() => {
    if (!isMobile) setSheetOpen(false)
  }, [isMobile])
  const [visible, setVisible] = React.useState(10)
  const [moodFilter, setMoodFilter] = React.useState<string>("all")

  const entryByDate = React.useMemo(
    () => new Map(recent.map((e) => [e.entry_date, e])),
    [recent]
  )

  const selectedEntry = selected === today ? todayEntry : (entryByDate.get(selected) ?? null)

  const dateLabel = React.useMemo(
    () =>
      new Date(`${today}T12:00:00`).toLocaleDateString("es-ES", {
        weekday: "long",
        day: "numeric",
        month: "long",
      }),
    [today]
  )

  const handleSelect = (date: string) => {
    setSelected(date)
    if (isMobile) {
      if (date === today) {
        document.getElementById("today-editor")?.scrollIntoView({ block: "start" })
      } else setSheetOpen(true)
    }
  }

  const handlePrevDay = () => {
    const prev = shiftDate(selected, -1)
    handleSelect(prev)
  }

  const handleNextDay = () => {
    if (selected >= today) return
    const next = shiftDate(selected, 1)
    handleSelect(next)
  }

  // Filtrado de entradas pasadas por emoción
  const filteredRecent = React.useMemo(
    () => (moodFilter === "all" ? recent : recent.filter((e) => e.mood === moodFilter)),
    [recent, moodFilter]
  )

  const availableMoods = React.useMemo(
    () => Array.from(new Set(recent.map((e) => e.mood))),
    [recent]
  )

  // En escritorio la tarjeta muestra el día seleccionado; en móvil se queda
  // siempre en hoy y los días pasados se abren en una hoja inferior.
  const inlineDate = isMobile ? today : selected
  const inlineEntry = isMobile ? todayEntry : selectedEntry

  return (
    <div className="ainara-journal relative mx-auto max-w-5xl space-y-6">
      {/* Ambient glow */}
      <div className="pointer-events-none absolute left-1/2 top-0 -z-10 h-96 w-[min(24rem,100%)] -translate-x-1/2 rounded-full bg-primary/5 blur-[120px]" />

      {/* Header compacto y directo */}
      <motion.div
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.15 }}
        className="ainara-page-header flex items-center justify-between gap-2 pb-5"
      >
        <div className="min-w-0">
          <h1 className="text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
            Mi diario
          </h1>
          <p className="mt-1 font-display text-sm first-letter:uppercase text-muted-foreground sm:text-base">
            {dateLabel}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2 rounded-2xl border border-primary/25 bg-primary/10 px-2.5 py-2">
          <Flame className="h-4.5 w-4.5 text-primary-strong" aria-hidden="true" />
          <div className="leading-none">
            <span className="text-base font-bold text-foreground"><span className="block text-xs font-medium text-muted-foreground">Racha del diario</span>{streak}</span>
            <span className="ml-1 text-xs text-muted-foreground">
              {streak === 1 ? "día" : "días"}
            </span>
          </div>
        </div>
      </motion.div>

      {moments}

      {/* Calendario */}
      <motion.div
        className="ainara-journal-calendar"
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.15 }}
      >
        <ReflectionCalendar
          entries={recent}
          today={today}
          selected={selected}
          onSelect={handleSelect}
        />
      </motion.div>

      {/* Editor principal */}
      <motion.div
        id="today-editor"
        className="ainara-journal-editor min-w-0 scroll-mt-16"
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.15 }}
      >
        <Card className="overflow-hidden border-border/15 bg-card shadow-sm rounded-2xl">
          <div className="h-1 bg-[#e6cd79]" />
          
          {/* Navegador entre fechas */}
          {!isMobile && (
            <div className="flex flex-wrap items-center justify-between px-4 py-2 border-b border-border/40 text-xs text-muted-foreground">
              <button
                type="button"
                onClick={handlePrevDay}
                className="flex items-center gap-1 hover:text-foreground transition-colors min-h-11 px-2 rounded-md hover:bg-muted/40 font-medium"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Día anterior</span>
              </button>

              <span className="font-semibold text-foreground text-xs capitalize">
                {new Date(`${inlineDate}T12:00:00`).toLocaleDateString("es-ES", {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                })}
                {inlineDate === today && " (Hoy)"}
              </span>

              <button
                type="button"
                onClick={handleNextDay}
                disabled={inlineDate >= today}
                className="flex items-center gap-1 hover:text-foreground transition-colors min-h-11 px-2 rounded-md hover:bg-muted/40 font-medium disabled:opacity-30 disabled:pointer-events-none"
              >
                <span>Día siguiente</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <CardContent className="p-3.5 sm:p-6">
            <EntryEditor
              userId={userId}
              canShare={canShare}
              key={`inline-${userId}-${inlineDate}`}
              date={inlineDate}
              entry={inlineEntry}
              isToday={inlineDate === today}
              wheelFocus={wheelFocus}
            />
          </CardContent>
        </Card>
      </motion.div>

      {/* Historial con filtro por estado de ánimo */}
      {recent.length > 0 && (
        <div className="ainara-journal-history space-y-3 pt-2">
          <MoodSummary entries={recent} />
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="label-luxury flex items-center gap-2">
              <NotebookPen className="h-3.5 w-3.5 text-primary" />
              Tus últimas entradas ({filteredRecent.length})
            </h2>

            {/* Filtro por emoción */}
            {availableMoods.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide py-1">
                <Filter className="h-3 w-3 text-muted-foreground shrink-0 ml-1" />
                <button
                  type="button"
                  onClick={() => setMoodFilter("all")}
                  aria-pressed={moodFilter === "all"}
                  className={cn(
                    "text-xs font-semibold px-3 min-h-11 rounded-xl border transition-colors shrink-0",
                    moodFilter === "all"
                      ? "border-primary bg-primary/15 text-primary-strong"
                      : "border-border/60 text-muted-foreground hover:text-foreground"
                  )}
                >
                  Todas
                </button>
                {availableMoods.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMoodFilter(m)}
                    aria-pressed={moodFilter === m}
                    className={cn(
                      "text-xs font-semibold px-3 min-h-11 rounded-xl border transition-colors shrink-0",
                      moodFilter === m
                        ? "border-primary bg-primary/15 text-primary-strong"
                        : "border-border/60 text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {MOOD_LABELS[m] || m}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            {filteredRecent.slice(0, visible).map((e) => {
              const Icon = MOOD_ICONS[e.mood]
              const isCurrentSelected = selected === e.entry_date
              return (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => handleSelect(e.entry_date)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl border p-3.5 text-left transition-all duration-150 active:scale-[0.99]",
                    isCurrentSelected
                      ? "border-primary/50 bg-primary/10 shadow-xs"
                      : "border-border/60 bg-card/60 hover:border-primary/30 hover:bg-card/90"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-xs",
                      MOOD_TONES[e.mood] ?? "bg-primary/15 text-primary"
                    )}
                  >
                    {Icon && <Icon className="h-4 w-4" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {shortDate(e.entry_date)}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {MOOD_LABELS[e.mood]}
                      </span>
                    </span>
                    <span className="mt-0.5 line-clamp-1 block text-xs text-muted-foreground/90">
                      {e.content || "Sin nota escrita adicional"}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
          {visible < filteredRecent.length && <button type="button" className="min-h-11 w-full text-sm font-semibold text-primary-strong" onClick={() => setVisible(count => count + 10)}>
            Ver entradas anteriores
          </button>}
        </div>
      )}

      {/* Hoja inferior móvil para un día concreto */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="bottom" className="max-h-[92dvh]" contentClassName="px-4 pb-4">
          <SheetHeader>
            <SheetTitle className="text-base capitalize">
              {new Date(`${selected}T12:00:00`).toLocaleDateString("es-ES", {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </SheetTitle>
            <SheetDescription className="sr-only">
              Consulta o edita tu reflexión correspondiente al día seleccionado.
            </SheetDescription>
          </SheetHeader>
          <EntryEditor
            userId={userId}
            canShare={canShare}
            key={`sheet-${userId}-${selected}`}
            date={selected}
            entry={selectedEntry}
            isToday={selected === today}
            wheelFocus={wheelFocus}
            inSheet
            onSaved={() => setSheetOpen(false)}
          />
        </SheetContent>
      </Sheet>
    </div>
  )
}
