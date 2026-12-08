"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  CheckCircle2,
  Compass,
  Feather,
  Heart,
  Lock,
  PenLine,
  Share2,
  Sparkles,
  Target,
  Trash2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { DailyReflectionEntry } from "@/lib/data-access"
import { useUserStore } from "@/lib/store/user-store"
import { MoodPicker } from "./mood-picker"
import { MOODS, MOOD_ICONS, MOOD_LABELS, MOOD_TONES } from "./moods"
import { deleteDailyReflection, upsertDailyReflection } from "./actions"

export interface DailyPriorityContext {
  focusLabel: string
  intention: string
}

interface EntryEditorProps {
  date: string
  entry: DailyReflectionEntry | null
  isToday: boolean
  /** Foco real de la Rueda de la Vida del usuario para adaptar su pregunta de prioridad. */
  wheelFocus?: DailyPriorityContext | null
  inSheet?: boolean
  onSaved?: () => void
}

const PRIORITY_PREFIX = "Prioridad de hoy:"
const GRATITUDE_PREFIX = "Agradezco:"
const NOTE_PREFIX = "Nota:"

function parseStructuredContent(raw: string): {
  structured: boolean
  priority: string
  gratitude: string
  note: string
} {
  if (!raw.trim()) {
    return { structured: true, priority: "", gratitude: "", note: "" }
  }
  const hasMarkers =
    raw.includes(PRIORITY_PREFIX) ||
    raw.includes(GRATITUDE_PREFIX) ||
    raw.includes(NOTE_PREFIX)
  if (!hasMarkers) {
    return { structured: false, priority: "", gratitude: "", note: raw }
  }

  let priority = ""
  let gratitude = ""
  let note = ""
  let current: "priority" | "gratitude" | "note" | null = null

  for (const line of raw.split("\n")) {
    if (line.startsWith(PRIORITY_PREFIX)) {
      current = "priority"
      priority = line.slice(PRIORITY_PREFIX.length).trim()
    } else if (line.startsWith(GRATITUDE_PREFIX)) {
      current = "gratitude"
      gratitude = line.slice(GRATITUDE_PREFIX.length).trim()
    } else if (line.startsWith(NOTE_PREFIX)) {
      current = "note"
      note = line.slice(NOTE_PREFIX.length).trim()
    } else if (current === "priority") {
      priority = priority ? `${priority}\n${line}` : line
    } else if (current === "gratitude") {
      gratitude = gratitude ? `${gratitude}\n${line}` : line
    } else if (current === "note") {
      note = note ? `${note}\n${line}` : line
    }
  }

  return {
    structured: true,
    priority: priority.trim(),
    gratitude: gratitude.trim(),
    note: note.trim(),
  }
}

function serializeStructuredContent(
  priority: string,
  gratitude: string,
  note: string
): string {
  const parts: string[] = []
  if (priority.trim()) parts.push(`${PRIORITY_PREFIX} ${priority.trim()}`)
  if (gratitude.trim()) parts.push(`${GRATITUDE_PREFIX} ${gratitude.trim()}`)
  if (note.trim()) parts.push(`${NOTE_PREFIX} ${note.trim()}`)
  return parts.join("\n\n").slice(0, 2000)
}

export function EntryEditor({
  date,
  entry,
  isToday,
  wheelFocus,
  inSheet,
  onSaved,
}: EntryEditorProps) {
  const router = useRouter()
  const { addXP } = useUserStore()
  const parsedInitial = React.useMemo(
    () => parseStructuredContent(entry?.content ?? ""),
    [entry?.content]
  )

  const [isEditing, setIsEditing] = React.useState(!entry && isToday)
  const [mode, setMode] = React.useState<"guided" | "free">(
    parsedInitial.structured ? "guided" : "free"
  )
  const [mood, setMood] = React.useState<string | null>(entry?.mood ?? null)
  const [priority, setPriority] = React.useState(parsedInitial.priority)
  const [gratitude, setGratitude] = React.useState(parsedInitial.gratitude)
  const [note, setNote] = React.useState(parsedInitial.note)
  const [freeText, setFreeText] = React.useState(entry?.content ?? "")
  const [isPending, startTransition] = React.useTransition()

  React.useEffect(() => {
    const parsed = parseStructuredContent(entry?.content ?? "")
    setMood(entry?.mood ?? null)
    setPriority(parsed.priority)
    setGratitude(parsed.gratitude)
    setNote(parsed.note)
    setFreeText(entry?.content ?? "")
    setMode(parsed.structured ? "guided" : "free")
    setIsEditing(!entry && isToday)
  }, [date, entry, isToday])

  const dateLabel = new Date(`${date}T12:00:00`).toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
  })

  const selectedMoodObj = MOODS.find((m) => m.id === mood)

  const composeContent = () =>
    mode === "guided"
      ? serializeStructuredContent(priority, gratitude, note)
      : freeText.trim().slice(0, 2000)

  function handleSave() {
    if (!mood) {
      toast.error("Elige una carita para registrar cómo te sientes hoy.")
      return
    }
    const finalContent = composeContent()
    const formData = new FormData()
    formData.set("mood", mood)
    formData.set("content", finalContent)
    formData.set("entry_date", date)

    startTransition(async () => {
      const result = await upsertDailyReflection(formData)
      if (result?.error) {
        toast.error(result.error)
        return
      }
      setIsEditing(false)
      if (result?.xpAwarded) {
        addXP(result.xpAwarded, Boolean(result.leveledUp))
        toast.success(`Guardado · +${result.xpAwarded} XP`, {
          description: "Tu racha y progreso se han actualizado.",
        })
      } else {
        toast.success("Entrada actualizada.")
      }
      router.refresh()
      onSaved?.()
    })
  }

  function handleShareToCommunity() {
    const textToShare = entry?.content?.trim()
    if (!textToShare) {
      toast.info("Añade una respuesta para compartirla en Comunidad.")
      return
    }
    sessionStorage.setItem(
      "taberna_draft",
      JSON.stringify({
        content: textToShare,
        source: "Mi diario",
      })
    )
    router.push("/taberna")
  }

  function handleDelete() {
    startTransition(async () => {
      const result = await deleteDailyReflection(date)
      if (result?.error) {
        toast.error(result.error)
        return
      }
      setMood(null)
      setPriority("")
      setGratitude("")
      setNote("")
      setFreeText("")
      setIsEditing(isToday)
      toast.success("Entrada eliminada.")
      router.refresh()
      onSaved?.()
    })
  }

  if (!entry && !isToday) {
    return (
      <div className="flex flex-col items-center gap-2 py-10 text-center text-muted-foreground">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-secondary">
          <Lock className="h-5 w-5 text-muted-foreground/60" />
        </div>
        <p className="text-sm font-semibold capitalize text-foreground">{dateLabel}</p>
        <p className="max-w-xs text-xs">Sin registro en esta fecha.</p>
      </div>
    )
  }

  const SavedMoodIcon = entry ? MOOD_ICONS[entry.mood] : null

  if (!isEditing && entry) {
    const savedParts = parseStructuredContent(entry.content)
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-primary/25 bg-secondary/70 p-4">
          <div className="flex min-w-0 items-center gap-3">
            {SavedMoodIcon && (
              <div
                className={cn(
                  "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border",
                  MOOD_TONES[entry.mood]
                )}
              >
                <SavedMoodIcon className="h-6 w-6" />
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-xs font-medium capitalize text-muted-foreground">
                {dateLabel}
              </p>
              <p className="text-base font-bold text-foreground">
                {MOOD_LABELS[entry.mood] ?? entry.mood}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsEditing(true)}
              className="h-8 gap-1.5 rounded-xl border-border/50 px-3 text-xs font-semibold"
            >
              <PenLine className="h-3.5 w-3.5" />
              Editar
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={handleDelete}
              disabled={isPending}
              aria-label="Eliminar entrada"
              className="h-8 w-8 rounded-xl text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {entry.content ? (
          savedParts.structured ? (
            <div className="space-y-2.5">
              {savedParts.priority && (
                <div className="rounded-2xl border border-border/35 bg-card p-4">
                  <p className="flex items-center gap-1.5 text-3xs font-bold uppercase tracking-wider text-primary-strong">
                    <Target className="h-3.5 w-3.5" />
                    Prioridad de hoy
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                    {savedParts.priority}
                  </p>
                </div>
              )}
              {savedParts.gratitude && (
                <div className="rounded-2xl border border-border/35 bg-card p-4">
                  <p className="flex items-center gap-1.5 text-3xs font-bold uppercase tracking-wider text-primary-strong">
                    <Heart className="h-3.5 w-3.5" />
                    Agradezco
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                    {savedParts.gratitude}
                  </p>
                </div>
              )}
              {savedParts.note && (
                <div className="rounded-2xl border border-border/35 bg-card p-4">
                  <p className="flex items-center gap-1.5 text-3xs font-bold uppercase tracking-wider text-muted-foreground">
                    <Feather className="h-3.5 w-3.5" />
                    Nota personal
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                    {savedParts.note}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <blockquote className="whitespace-pre-wrap rounded-2xl border border-border/35 bg-card p-4 text-sm leading-relaxed text-foreground">
              {entry.content}
            </blockquote>
          )
        ) : (
          <p className="py-4 text-center text-xs text-muted-foreground">
            Estado de ánimo registrado.
          </p>
        )}

        {entry.content && (
          <div className="flex justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={handleShareToCommunity}
              className="h-8 gap-1.5 rounded-xl border-border/50 text-xs font-medium"
            >
              <Share2 className="h-3.5 w-3.5" />
              Compartir en Comunidad
            </Button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* 1. Estado de ánimo con caritas */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-foreground">
            {isToday ? "¿Cómo te sientes hoy?" : "¿Cómo te sentías?"}
          </p>
          <span className="inline-flex items-center gap-1 text-3xs font-medium text-muted-foreground">
            <Lock className="h-3 w-3" aria-hidden="true" />
            Solo tú lo ves
          </span>
        </div>
        <MoodPicker value={mood} onChange={setMood} disabled={isPending} />
      </div>

      {/* Selector discreto: preguntas rápidas vs nota libre */}
      <div className="flex items-center justify-between gap-2 border-t border-border/30 pt-4">
        <span className="text-xs font-semibold text-foreground">
          Preguntas rápidas del día
        </span>
        <div className="inline-flex rounded-xl bg-secondary p-0.5 text-3xs font-semibold">
          <button
            type="button"
            onClick={() => setMode("guided")}
            className={cn(
              "rounded-lg px-2.5 py-1 transition-colors",
              mode === "guided"
                ? "bg-card text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Prioridades
          </button>
          <button
            type="button"
            onClick={() => {
              if (mode === "guided") {
                const combined = serializeStructuredContent(priority, gratitude, note)
                if (combined) setFreeText(combined)
              }
              setMode("free")
            }}
            className={cn(
              "rounded-lg px-2.5 py-1 transition-colors",
              mode === "free"
                ? "bg-card text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Nota libre
          </button>
        </div>
      </div>

      {mode === "guided" ? (
        <div className="space-y-3.5">
          {/* Pregunta 1: Prioridad diaria (adaptada a su Rueda de la Vida si existe) */}
          <div className="space-y-1.5 rounded-2xl border border-border/35 bg-secondary/45 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="daily-priority"
                className="flex items-center gap-1.5 text-xs font-semibold text-foreground"
              >
                <Target className="h-3.5 w-3.5 text-primary-strong" aria-hidden="true" />
                1. ¿Cuál es tu prioridad hoy?
              </label>
              {wheelFocus && (
                <button
                  type="button"
                  onClick={() => setPriority(wheelFocus.intention)}
                  className="inline-flex items-center gap-1 rounded-full bg-primary/20 px-2.5 py-0.5 text-[11px] font-semibold text-primary-strong transition-colors hover:bg-primary/30"
                  title="Usar tu paso semanal de la Rueda de la Vida"
                >
                  <Compass className="h-3 w-3" aria-hidden="true" />
                  Foco: {wheelFocus.focusLabel}
                </button>
              )}
            </div>
            <input
              id="daily-priority"
              type="text"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              maxLength={300}
              disabled={isPending}
              placeholder={
                wheelFocus?.intention ||
                "Ej. Terminar 1 clase, caminar 20 min, descansar a tiempo…"
              }
              className="w-full rounded-xl border border-border/40 bg-card px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/65 focus:border-primary-strong focus:outline-none"
            />
          </div>

          {/* Pregunta 2: Gratitud rápida */}
          <div className="space-y-1.5 rounded-2xl border border-border/35 bg-secondary/45 p-3.5">
            <label
              htmlFor="daily-gratitude"
              className="flex items-center gap-1.5 text-xs font-semibold text-foreground"
            >
              <Heart className="h-3.5 w-3.5 text-primary-strong" aria-hidden="true" />
              2. ¿Algo bueno que agradeces hoy?
            </label>
            <input
              id="daily-gratitude"
              type="text"
              value={gratitude}
              onChange={(e) => setGratitude(e.target.value)}
              maxLength={300}
              disabled={isPending}
              placeholder="Un detalle, una conversación, un momento de calma…"
              className="w-full rounded-xl border border-border/40 bg-card px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/65 focus:border-primary-strong focus:outline-none"
            />
          </div>

          {/* Pregunta 3: Reflexión / pregunta dinámica según la carita elegida */}
          <div className="space-y-1.5 rounded-2xl border border-border/35 bg-secondary/45 p-3.5">
            <label
              htmlFor="daily-note"
              className="flex items-center gap-1.5 text-xs font-semibold text-foreground"
            >
              <Sparkles className="h-3.5 w-3.5 text-primary-strong" aria-hidden="true" />
              3. {selectedMoodObj?.question ?? "¿Algo más que quieras anotar? (opcional)"}
            </label>
            <textarea
              id="daily-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              maxLength={1200}
              disabled={isPending}
              placeholder="Opcional: escribe libremente lo que necesites soltar o recordar…"
              className="w-full resize-none rounded-xl border border-border/40 bg-card px-3.5 py-2.5 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/65 focus:border-primary-strong focus:outline-none"
            />
          </div>
        </div>
      ) : (
        <div className="space-y-1.5">
          <textarea
            value={freeText}
            onChange={(e) => setFreeText(e.target.value)}
            maxLength={2000}
            rows={6}
            disabled={isPending}
            aria-label="Nota libre del diario"
            placeholder="Escribe libremente cómo te sientes o qué quieres recordar hoy…"
            className="min-h-[160px] w-full resize-none rounded-2xl border border-border/45 bg-card px-4 py-3 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/65 focus:border-primary-strong focus:outline-none"
          />
          <p className="text-right text-3xs text-muted-foreground">
            {freeText.length}/2000
          </p>
        </div>
      )}

      {/* Acciones */}
      <div
        className={cn(
          "flex items-center justify-end gap-2.5 pt-1",
          inSheet &&
            "sticky bottom-0 -mx-4 border-t border-border/40 bg-card px-4 py-3 backdrop-blur-xl"
        )}
      >
        {entry && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsEditing(false)}
            disabled={isPending}
            className="h-9 rounded-xl text-xs"
          >
            Cancelar
          </Button>
        )}
        <Button
          onClick={handleSave}
          disabled={isPending || !mood}
          className="h-10 gap-1.5 rounded-xl bg-primary px-5 text-xs font-semibold text-primary-foreground shadow-sm hover:bg-accent"
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          {isPending
            ? "Guardando…"
            : entry
              ? "Guardar cambios"
              : "Guardar mi día · +25 XP"}
        </Button>
      </div>
    </div>
  )
}
