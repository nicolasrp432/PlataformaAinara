"use client"

import * as React from "react"
import { motion, useReducedMotion } from "framer-motion"
import { ChevronLeft, ChevronRight, Filter } from "lucide-react"
import { WhyVideo } from "@/components/video/why-video"
import { PracticeSummary } from "@/components/ui/practice-month"
import type { PracticeMonth } from "@/lib/practice-days"
import { shiftDay } from "@/lib/local-day"
import { lastMoodDays, MoodLine } from "@/components/emotional/mood-line"
import { Card, CardContent } from "@/components/ui/card"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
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
  practice: PracticeMonth | null
  today: string
  wheelFocus?: DailyPriorityContext | null
}

type JournalView = "hoy" | "momentos" | "historial"

/** Los enlaces de otras pantallas llegan con estas anclas. */
const VIEW_BY_HASH: Record<string, JournalView> = {
  "#today-editor": "hoy",
  "#momentos": "momentos",
  "#patrones": "momentos",
  "#historial": "historial",
}

function shortDate(iso: string) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
  })
}

export function ReflexionClient({
  moments,
  userId,
  canShare,
  todayEntry,
  recent,
  practice,
  today,
  wheelFocus,
}: ReflexionClientProps) {
  const reduceMotion = useReducedMotion()
  const [selected, setSelected] = React.useState(today)
  // Al empezar otro día, quien tenía abierto «hoy» pasa al nuevo.
  const [shownToday, setShownToday] = React.useState(today)
  if (today !== shownToday) {
    setShownToday(today)
    if (selected === shownToday) setSelected(today)
  }
  const [sheetOpen, setSheetOpen] = React.useState(false)
  const isMobile = useIsMobile(768)
  const [view, setView] = React.useState<JournalView>("hoy")
  React.useEffect(() => {
    const syncWithHash = () => {
      const { hash } = window.location
      const target = VIEW_BY_HASH[hash]
      if (!target) return
      setView(target)
      // La vista estaba oculta al navegar: el salto del navegador no tuvo efecto.
      if (hash === "#patrones") {
        requestAnimationFrame(() => document.getElementById("patrones")?.scrollIntoView({ block: "start" }))
      }
    }
    syncWithHash()
    window.addEventListener("hashchange", syncWithHash)
    return () => window.removeEventListener("hashchange", syncWithHash)
  }, [])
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

  const changeView = (next: string) => {
    setView(next as JournalView)
    const hash = next === "hoy" ? window.location.pathname : `#${next}`
    window.history.replaceState(window.history.state, "", hash)
  }

  const openFromHistory = (date: string) => {
    if (!isMobile || date === today) changeView("hoy")
    handleSelect(date)
  }

  const handlePrevDay = () => {
    const prev = shiftDay(selected, -1)
    handleSelect(prev)
  }

  const handleNextDay = () => {
    if (selected >= today) return
    const next = shiftDay(selected, 1)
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
    <div className="relative mx-auto max-w-3xl space-y-6">
      {/* Ambient glow */}
      <div className="pointer-events-none absolute left-1/2 top-0 -z-10 h-96 w-[min(24rem,100%)] -translate-x-1/2 rounded-full bg-primary/5 blur-[120px]" />

      {/* Header compacto y directo */}
      <motion.div
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.15 }}
        className="flex items-center justify-between gap-2"
      >
        <div className="min-w-0">
          <h1 className="font-display text-4xl font-medium leading-[1.05] tracking-tight text-forest sm:text-5xl">
            Mi diario
          </h1>
          <p className="mt-1 font-display text-sm first-letter:uppercase text-muted-foreground sm:text-base">
            {dateLabel}
          </p>
        </div>
      </motion.div>

      {/* Una tarea por vista: escribir el día, revisar momentos o mirar atrás. */}
      <Tabs value={view} onValueChange={changeView}>
        <TabsList aria-label="Secciones del diario" className="mb-6 flex h-auto w-full justify-start gap-6 rounded-none border-b border-hairline bg-transparent p-0">
          <TabsTrigger value="hoy" className="min-h-11 rounded-none border-b-2 border-transparent bg-transparent px-0 text-base font-medium text-muted-foreground shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-forest data-[state=active]:shadow-none">Mi día</TabsTrigger>
          <TabsTrigger value="momentos" className="min-h-11 rounded-none border-b-2 border-transparent bg-transparent px-0 text-base font-medium text-muted-foreground shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-forest data-[state=active]:shadow-none">Momentos</TabsTrigger>
          <TabsTrigger value="historial" className="min-h-11 rounded-none border-b-2 border-transparent bg-transparent px-0 text-base font-medium text-muted-foreground shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-forest data-[state=active]:shadow-none">Historial</TabsTrigger>
        </TabsList>

        <TabsContent value="hoy" forceMount className="mt-0 space-y-5 data-[state=inactive]:hidden">
      {/* Calendario */}
      <motion.div
        className="min-w-0"
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.15 }}
      >
        <ReflectionCalendar
          key={today}
          entries={recent}
          today={today}
          selected={selected}
          onSelect={handleSelect}
          footer={<PracticeSummary practice={practice} />}
        />
      </motion.div>

      {/* Editor principal */}
      <motion.div
        id="today-editor"
        className="min-w-0 scroll-mt-16"
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.15 }}
      >
        <Card className="mitra-surface overflow-hidden rounded-3xl border-hairline shadow-none">

          {/* Navegador entre fechas */}
          {!isMobile && (
            <div className="flex items-center justify-between border-b border-hairline px-4 py-2 text-xs text-muted-foreground">
              <button
                type="button"
                onClick={handlePrevDay}
                className="flex items-center gap-1 hover:text-foreground transition-colors min-h-11 px-2 rounded-md hover:bg-secondary font-medium"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Día anterior</span>
              </button>

              <span className="font-display text-base font-medium capitalize text-forest">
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
                className="flex items-center gap-1 hover:text-foreground transition-colors min-h-11 px-2 rounded-md hover:bg-secondary font-medium disabled:opacity-30 disabled:pointer-events-none"
              >
                <span>Día siguiente</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <CardContent className="p-4 sm:p-8">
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

      <WhyVideo id="diario" className="max-w-none" />

        </TabsContent>

        <TabsContent value="momentos" forceMount className="mt-0 data-[state=inactive]:hidden">
          {moments}
        </TabsContent>

        <TabsContent value="historial" className="mt-0 space-y-5">
          {recent.length > 0 ? (
          <>
          <section className="ainara-panel" aria-labelledby="mood-history">
            <h2 id="mood-history" className="mb-4 font-display text-2xl font-medium text-forest">Tus últimos 28 días</h2>
            <MoodLine days={lastMoodDays(recent, today, 28)} />
          </section>
          <MoodSummary entries={recent} />
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-medium text-forest">
              Tus entradas <span className="font-sans text-base text-muted-foreground">{filteredRecent.length}</span>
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
                    "text-xs font-semibold px-4 min-h-11 rounded-full border transition-colors shrink-0",
                    moodFilter === "all"
                      ? "border-primary bg-primary/15 text-primary-strong"
                      : "border-hairline text-muted-foreground hover:text-forest"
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
                      "text-xs font-semibold px-4 min-h-11 rounded-full border transition-colors shrink-0",
                      moodFilter === m
                        ? "border-primary bg-primary/15 text-primary-strong"
                        : "border-hairline text-muted-foreground hover:text-forest"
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
                  onClick={() => openFromHistory(e.entry_date)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition-[background-color,border-color] duration-150 active:scale-[0.99]",
                    isCurrentSelected
                      ? "border-primary/50 bg-primary/10"
                      : "border-transparent hover:border-hairline hover:bg-card"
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
          </>
          ) : (
            <p className="py-12 text-center text-muted-foreground">
              Cuando guardes tu primer día, aparecerá aquí.
            </p>
          )}
        </TabsContent>
      </Tabs>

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
