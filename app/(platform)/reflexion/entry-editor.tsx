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
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { changeMode, ENTRY_LIMIT, fromEntry, readDraft, serializeDraft, type JournalDraft } from "./journal-draft"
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
  userId: string
  canShare: boolean
  date: string
  entry: DailyReflectionEntry | null
  isToday: boolean
  /** Foco real de la Rueda de la Vida del usuario para adaptar su pregunta de prioridad. */
  wheelFocus?: DailyPriorityContext | null
  inSheet?: boolean
  onSaved?: () => void
}

export function EntryEditor({
  userId,
  canShare,
  date,
  entry,
  isToday,
  wheelFocus,
  inSheet,
  onSaved,
}: EntryEditorProps) {
  const router = useRouter()
  const { addXP } = useUserStore()
  const key = `mitra:journal:${userId}:${date}`
  const [draft, setDraft] = React.useState<JournalDraft | null>(null)
  const [editing, setEditing] = React.useState(false)
  const [storageFailed, setStorageFailed] = React.useState(false)
  const [isPending, startTransition] = React.useTransition()
  const [sharePreview, setSharePreview] = React.useState<string | null>(null)
  const [deleting, setDeleting] = React.useState(false)
  const initial = fromEntry(entry)
  const current = draft ?? initial
  const { mood, mode, priority, gratitude, note, freeText } = current
  const finalContent = serializeDraft(current)
  const isEditing = editing || !!draft || (!entry && isToday)
  const changedElsewhere = draft && draft.revision !== initial.revision
  const tooLong = finalContent.length > ENTRY_LIMIT

  React.useEffect(() => {
    try {
      setDraft(readDraft(key))
    } catch {
      setStorageFailed(true)
    }
  }, [key])

  React.useEffect(() => {
    if (!draft) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [draft])

  function remember(next: JournalDraft | null, onlyIfUnchanged = false) {
    setDraft(next)
    try {
      if (next) sessionStorage.setItem(key, JSON.stringify(next))
      else if (!onlyIfUnchanged || sessionStorage.getItem(key) === JSON.stringify(draft)) sessionStorage.removeItem(key)
      setStorageFailed(false)
    } catch {
      setStorageFailed(true)
    }
  }

  function update(patch: Partial<JournalDraft>) {
    const next = { ...current, ...patch }
    if (serializeDraft(next) === serializeDraft(initial) && next.mood === initial.mood &&
        next.mode === initial.mode && next.revision === initial.revision) {
      remember(null)
    } else {
      remember(next)
    }
  }

  const dateLabel = new Date(`${date}T12:00:00`).toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
  })
  const selectedMoodObj = MOODS.find((m) => m.id === mood)

  function handleSave() {
    if (!mood || tooLong || isPending || changedElsewhere) return
    const formData = new FormData()
    formData.set("mood", mood)
    formData.set("content", finalContent)
    formData.set("entry_date", date)
    formData.set("owner", userId)
    if (current.revision) formData.set("revision", current.revision)

    startTransition(async () => {
      try {
        const result = await upsertDailyReflection(formData)
        if (result?.error) {
          toast.error(result.error)
          if (result.conflict) router.refresh()
          return
        }
        remember(null, true)
        setEditing(false)
        if (result?.xpAwarded) {
          addXP(result.xpAwarded, Boolean(result.leveledUp))
          toast.success(`Guardado · +${result.xpAwarded} XP`)
        } else {
          toast.success("Entrada guardada.")
        }
        router.refresh()
        onSaved?.()
      } catch {
        toast.error("No se pudo confirmar el guardado. Conservamos el texto para que puedas reintentarlo.")
      }
    })
  }

  function handleShareToCommunity() {
    if (!canShare || !sharePreview?.trim() || sharePreview.length > ENTRY_LIMIT) return
    try {
      sessionStorage.setItem(`mitra:journal:${userId}:share`, JSON.stringify({
        content: sharePreview.trim(), source: "Mi diario",
      }))
      setSharePreview(null)
      router.push("/taberna")
    } catch {
      toast.error("No se pudo abrir la copia. Tu entrada sigue siendo privada.")
    }
  }

  function handleDelete() {
    if (!entry || isPending) return
    startTransition(async () => {
      try {
        const result = await deleteDailyReflection(date, userId, entry.updated_at)
        if (result?.error) {
          toast.error(result.error)
          router.refresh()
          return
        }
        remember(null)
        setDeleting(false)
        setEditing(false)
        toast.success("Entrada eliminada.")
        router.refresh()
        onSaved?.()
      } catch {
        toast.error("No se pudo confirmar el borrado. Vuelve a intentarlo.")
      }
    })
  }
  if (!entry && !isToday && draft) {
    return (
      <div className="space-y-3">
        <p className="text-sm">Este borrador es de un día anterior. Puedes copiarlo a la entrada de hoy.</p>
        <textarea readOnly aria-label="Borrador de otro día" className="w-full rounded-xl border p-3" value={finalContent} />
      </div>
    )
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
    const savedParts = initial
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/25 bg-secondary/70 p-4">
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
              onClick={() => setEditing(true)}
              className="min-h-11 gap-1.5 rounded-xl border-border/50 px-3 text-xs font-semibold"
            >
              <PenLine className="h-3.5 w-3.5" />
              Editar
            </Button>
            <Dialog open={deleting} onOpenChange={setDeleting}>
              <DialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  disabled={isPending}
                  aria-label="Eliminar entrada"
                  className="h-11 w-11 rounded-xl text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>¿Eliminar la entrada?</DialogTitle>
                  <DialogDescription>Se borrará tu entrada del {dateLabel}. Esta acción es permanente.</DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <Button variant="outline" disabled={isPending} onClick={() => setDeleting(false)}>Cancelar</Button>
                  <Button variant="destructive" disabled={isPending} onClick={handleDelete}>Eliminar</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {entry.content ? (
          savedParts.mode === "guided" ? (
            <div className="space-y-2.5">
              {savedParts.priority && (
                <div className="rounded-2xl border border-border/35 bg-card p-4">
                  <p className="flex items-center gap-1.5 text-3xs font-bold uppercase tracking-wider text-primary-strong">
                    <Target className="h-3.5 w-3.5" />
                    Prioridad de hoy
                  </p>
                  <p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere] text-sm leading-relaxed text-foreground">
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
                  <p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere] text-sm leading-relaxed text-foreground">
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
                  <p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere] text-sm leading-relaxed text-foreground">
                    {savedParts.note}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <blockquote className="whitespace-pre-wrap [overflow-wrap:anywhere] rounded-2xl border border-border/35 bg-card p-4 text-sm leading-relaxed text-foreground">
              {entry.content}
            </blockquote>
          )
        ) : (
          <p className="py-4 text-center text-xs text-muted-foreground">
            Estado de ánimo registrado.
          </p>
        )}

        {entry.content && canShare && (
          <div className="flex justify-end">
            <Dialog open={sharePreview !== null} onOpenChange={open => setSharePreview(open ? entry.content : null)}>
              <DialogTrigger asChild>
                <Button variant="outline" className="gap-2">
                  <Share2 className="h-4 w-4" /> Compartir en Comunidad
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Revisa lo que quieres compartir</DialogTitle>
                  <DialogDescription>
                    Solo llevaremos esta copia a Comunidad. Tu diario seguirá privado.
                    Los miembros la verán cuando pulses Publicar allí.
                  </DialogDescription>
                </DialogHeader>
                <textarea
                  rows={6}
                  className="w-full rounded-xl border border-border p-3 text-base"
                  aria-label="Texto para Comunidad"
                  value={sharePreview ?? ""}
                  onChange={event => setSharePreview(event.target.value)}
                />
                <p className="text-sm text-muted-foreground">
                  {sharePreview?.length ?? 0}/{ENTRY_LIMIT} caracteres
                  {(sharePreview?.length ?? 0) > ENTRY_LIMIT && " · Acorta la copia para continuar."}
                </p>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setSharePreview(null)}>Cancelar</Button>
                  <Button disabled={!sharePreview?.trim() || sharePreview.length > ENTRY_LIMIT} onClick={handleShareToCommunity}>
                    Llevar a Comunidad
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* 1. Estado de ánimo con caritas */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-foreground">
            {isToday ? "¿Cómo te sientes hoy?" : "¿Cómo te sentías?"}
          </p>
          <span className="inline-flex items-center gap-1 text-3xs font-medium text-muted-foreground">
            <Lock className="h-3 w-3" aria-hidden="true" />
            Solo tú lo ves
          </span>
        </div>
        <MoodPicker value={mood} onChange={mood => update({ mood })} disabled={isPending} />
      </div>

      {/* Selector discreto: preguntas rápidas vs nota libre */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/30 pt-4">
        <span className="text-xs font-semibold text-foreground">
          Preguntas rápidas del día
        </span>
        <div className="inline-flex rounded-xl bg-secondary p-0.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => update(changeMode(current, "guided"))}
            aria-pressed={mode === "guided"}
            disabled={isPending}
            className={cn(
              "min-h-11 rounded-lg px-3 py-1 transition-colors",
              mode === "guided"
                ? "bg-card text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Prioridades
          </button>
          <button
            type="button"
            onClick={() => update(changeMode(current, "free"))}
            aria-pressed={mode === "free"}
            disabled={isPending}
            className={cn(
              "min-h-11 rounded-lg px-3 py-1 transition-colors",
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
                  onClick={() => {
                    if (priority.trim() && !window.confirm("¿Sustituir tu prioridad por el paso de esta semana?")) return
                    update({ priority: wheelFocus.intention.replace(/[\r\n]+/g, " ") })
                  }}
                  disabled={isPending}
                  className="inline-flex min-h-11 items-center gap-1 rounded-full bg-primary/20 px-2.5 py-0.5 text-[11px] font-semibold text-primary-strong transition-colors hover:bg-primary/30"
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
              onChange={(e) => update({ priority: e.target.value })}
              maxLength={ENTRY_LIMIT}
              disabled={isPending}
              placeholder={
                wheelFocus?.intention ||
                "Ej. Terminar 1 clase, caminar 20 min, descansar a tiempo…"
              }
              className="w-full rounded-xl border border-border/40 bg-card px-3.5 py-2.5 text-base text-foreground placeholder:text-muted-foreground/65 focus:border-primary-strong focus:outline-none"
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
              onChange={(e) => update({ gratitude: e.target.value })}
              maxLength={ENTRY_LIMIT}
              disabled={isPending}
              placeholder="Un detalle, una conversación, un momento de calma…"
              className="w-full rounded-xl border border-border/40 bg-card px-3.5 py-2.5 text-base text-foreground placeholder:text-muted-foreground/65 focus:border-primary-strong focus:outline-none"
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
              onChange={(e) => update({ note: e.target.value })}
              rows={3}
              maxLength={ENTRY_LIMIT}
              disabled={isPending}
              placeholder="Opcional: escribe libremente lo que necesites soltar o recordar…"
              className="w-full resize-none rounded-xl border border-border/40 bg-card px-3.5 py-2.5 text-base leading-relaxed text-foreground placeholder:text-muted-foreground/65 focus:border-primary-strong focus:outline-none"
            />
          </div>
        </div>
      ) : (
        <div className="space-y-1.5">
          <textarea
            value={freeText}
            onChange={(e) => update({ freeText: e.target.value })}
            maxLength={2000}
            rows={6}
            disabled={isPending}
            aria-label="Nota libre del diario"
            placeholder="Escribe libremente cómo te sientes o qué quieres recordar hoy…"
            className="min-h-[160px] w-full resize-none rounded-2xl border border-border/45 bg-card px-4 py-3 text-base leading-relaxed text-foreground placeholder:text-muted-foreground/65 focus:border-primary-strong focus:outline-none"
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <p role="status">
          {isPending ? "Guardando…" : storageFailed
            ? "El almacenamiento está bloqueado. Guarda antes de salir."
            : draft ? "Borrador privado en esta pestaña hasta cerrar sesión." : "Solo tú puedes ver esta entrada."}
        </p>
        <span className="tabular-nums">{finalContent.length}/{ENTRY_LIMIT}</span>
      </div>
      {tooLong && <p role="alert" className="text-sm text-danger-strong">Acorta la entrada en {finalContent.length - ENTRY_LIMIT} caracteres para guardarla completa.</p>}
      {changedElsewhere && (
        <div role="alert" className="space-y-2 rounded-xl bg-warning-soft p-3 text-sm text-warning-strong">
          <p>La entrada cambió en otra sesión. Revisa la versión guardada antes de sustituirla o descarta tu borrador.</p>
          <p className="whitespace-pre-wrap break-words">{entry?.content || "Sin nota guardada."}</p>
          <Button variant="outline" onClick={() => update({revision: initial.revision})}>Mantener mis cambios</Button>
        </div>
      )}

      {/* Acciones */}
      <div
        className={cn(
          "flex flex-wrap items-center justify-end gap-2.5 pt-1",
          inSheet &&
            "sticky bottom-0 -mx-4 border-t border-border/40 bg-card px-4 py-3 backdrop-blur-xl"
        )}
      >
        {(entry || draft) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              if (draft && !window.confirm("¿Descartar los cambios de esta entrada?")) return
              remember(null)
              setEditing(false)
            }}
            disabled={isPending}
            className="min-h-11 rounded-xl text-xs"
          >
            {draft ? "Descartar" : "Cancelar"}
          </Button>
        )}
        <Button
          onClick={handleSave}
          disabled={isPending || !mood || tooLong || Boolean(changedElsewhere)}
          className="min-h-11 gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-accent"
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
