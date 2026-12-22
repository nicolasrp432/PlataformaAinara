"use client"

import { useRouter } from "next/navigation"
import { useRef, useState, useEffect, useMemo, useTransition } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Loader2, CalendarDays, Clock, ArrowRight, CheckCircle2, Sparkles, Send } from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { formatPriceDisplay } from "@/lib/pricing"
import { useIsMobile } from "@/lib/hooks/use-is-mobile"

interface MentorBookingProps {
  mentor: {
    id: string
    name?: string | null
    full_name?: string | null
    session_price?: number | null
    session_duration_minutes?: number | null
    included?: boolean
  }
  requestPending?: boolean
  triggerLabel?: string
  triggerClassName?: string
}

interface Slot {
  startsAt: string
  label: string
  date: string
}

const DAY_NAMES = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"]
const MONTH_NAMES_SHORT = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]

function formatDateLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number)
  const date = new Date(y, m - 1, d)
  return `${DAY_NAMES[date.getDay()]} ${d} ${MONTH_NAMES_SHORT[m - 1]}`
}

export function MentorshipBookingDialog({ mentor, triggerLabel, triggerClassName, requestPending }: MentorBookingProps) {
  const router = useRouter()
  const [attempt, setAttempt] = useState(0)
  const [submitError, setSubmitError] = useState("")
  const sending = useRef(false)
  const [loadError,setLoadError] = useState<string | null>(null)
  const [timezone,setTimezone] = useState("Europe/Madrid")
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [slots, setSlots] = useState<Slot[]>([])
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null)
  const [notes, setNotes] = useState("")
  const [requestSent, setRequestSent] = useState(false)
  const [isSubmitting, startTransition] = useTransition()
  const isMobile = useIsMobile()

  // Fetch slots when opening the dialog
  useEffect(() => {
    if (!open) return
    setLoading(true)
    setSelectedDate(null)
    setSelectedSlot(null)
    setRequestSent(false)
    setLoadError(null)
    const abort = new AbortController()
    if (mentor.id === "default-mentor" || (!mentor.included && !mentor.session_price)) { setSlots([]); setLoading(false); return }
    fetch(`/api/mentorship/slots?mentorId=${encodeURIComponent(mentor.id)}&days=14`, { signal: abort.signal })
      .then(async res => { const data = await res.json(); if (!res.ok) throw new Error(data.error ?? "No se pudo consultar la agenda."); return data })
      .then(data => {
        if (abort.signal.aborted) return
        if (!Array.isArray(data.slots)) throw new Error()
        setSlots(data.slots)
        setTimezone(data.timezone ?? "Europe/Madrid")
      })
      .catch(() => { if (!abort.signal.aborted) { setSlots([]); setLoadError("No se pudo consultar la agenda.") } })
      .finally(() => { if (!abort.signal.aborted) setLoading(false) })
    return () => abort.abort()
  }, [open, mentor.id, attempt, mentor.included, mentor.session_price])

  const slotsByDate = useMemo(() => {
    const map = new Map<string, Slot[]>()
    for (const s of slots) {
      const arr = map.get(s.date) ?? []
      arr.push(s)
      map.set(s.date, arr)
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
  }, [slots])

  const handleConfirm = () => {
    if (!selectedSlot || sending.current) return
    sending.current = true
    setSubmitError("")
    startTransition(async () => {
      try {
        const res = await fetch("/api/mentorship/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mentorId: mentor.id,
            scheduledAt: selectedSlot,
            expectedPrice: mentor.included ? 0 : mentor.session_price,
            expectedDuration: mentor.session_duration_minutes,
            notes: notes.trim() || undefined,
          }),
        })
        const data = await res.json()
        if (!res.ok) {
          setSubmitError(data.error ?? "No se pudo iniciar la reserva.")
          if (res.status === 409) {
            setAttempt(count => count + 1)
            router.refresh()
          }
          return
        }
        if (data.included) {
          toast.success("Tu cita está confirmada. La sesión está incluida en tu acceso.")
          setNotes("")
          setOpen(false); router.refresh(); return
        }
        if (!data.url) throw new Error()
        window.location.assign(data.url)
      } catch {
        setSubmitError("No hemos recibido confirmación. Comprueba tus citas antes de volver a reservar.")
        router.refresh()
      } finally {
        sending.current = false
      }
    })
  }

  const handleCustomRequest = (e: React.FormEvent) => {
    e.preventDefault()
    if (sending.current) return
    if (notes.trim().length < 10) {
      toast.error("Por favor, describe brevemente qué te gustaría trabajar.")
      return
    }
    sending.current = true
    setSubmitError("")
    startTransition(async () => {
      try {
        const res = await fetch("/api/mentorship/request",{ method: "POST",headers: { "Content-Type": "application/json" },body: JSON.stringify({ mentorId: mentor.id === "default-mentor" ? undefined : mentor.id,notes }) })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error ?? "No se pudo enviar la solicitud.")
        setRequestSent(true)
        setNotes("")
      } catch (error) {
        setSubmitError(error instanceof Error ? error.message : "No se pudo enviar la solicitud.")
      } finally {
        sending.current = false
      }

    })
  }

  const slotsForSelectedDate = selectedDate
    ? slotsByDate.find(([d]) => d === selectedDate)?.[1] ?? []
    : []
  const mentorName = mentor.name ?? mentor.full_name ?? "Ainara"
  const isEmpty = !loading && !loadError && slotsByDate.length === 0

  function changeOpen(next: boolean) {
    if (isSubmitting || sending.current) return
    if (!next && requestSent) router.refresh()
    if (next) setSubmitError("")
    setOpen(next)
  }

  const title = `Mentoría con ${mentorName}`
  const description = isEmpty ? "Solicitud para coordinar una fecha."
    : mentor.included ? "La sesión está incluida en tu acceso."
    : "El horario se confirma al completar el pago en Stripe."

  const trigger = (
    <Button
      onClick={() => changeOpen(true)}
      className={triggerClassName ?? "min-h-12 w-full whitespace-normal leading-snug"}
    >
      <CalendarDays className="w-4 h-4 mr-2" />
      {triggerLabel ?? "Reservar Sesión 1 a 1"}
    </Button>
  )

  const bookingBody = (
    <div className="space-y-4 pt-2">
      {loading && (
        <div className="flex flex-col items-center justify-center py-12 gap-2.5 text-muted-foreground">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
          <p className="text-xs">Cargando disponibilidad de la mentora...</p>
        </div>
      )}

      {loadError && <p role="alert" className="rounded-xl border border-danger-border bg-danger-soft p-4 text-sm text-danger-strong">{loadError} <button type="button" className="min-h-11 font-semibold underline" onClick={() => setAttempt(count => count + 1)}>Volver a intentar</button></p>}
      {!loading && !loadError && slots.length > 0 && <p className="text-xs text-muted-foreground">Horarios en {timezone}. La reserva se guarda con su zona horaria.</p>}
      {/* Si no hay slots pre-configurados, permitir solicitud directa de sesión */}
      {submitError && <p role="alert" className="rounded-xl bg-danger-soft p-3 text-sm text-danger-strong">{submitError}</p>}
      {isEmpty && requestPending && <p role="status">Tu solicitud ya está pendiente de revisión.</p>}
      {isEmpty && !requestPending && !requestSent && (
        <form onSubmit={handleCustomRequest} className="space-y-4">
          <div className="rounded-xl border border-primary/25 bg-primary/5 p-4 space-y-2">
            <div className="flex items-center gap-2 text-primary-strong font-semibold text-xs uppercase tracking-wider">
              <Sparkles className="w-4 h-4" />
              <span>Solicitar sesión</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              No hay horarios disponibles para reservar ahora. El equipo revisará tu solicitud y contactará contigo. Enviarla no genera ningún cobro ni confirma una cita.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="mentorship-request-notes" className="text-xs font-semibold text-foreground">
              ¿Qué te gustaría trabajar? (mínimo 10 caracteres)
            </label>
            <Textarea
              id="mentorship-request-notes"
              maxLength={1000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Escribe aquí tu objetivo, dudas o lo que necesitas enfocar..."
              rows={4}
              className="resize-none bg-background rounded-lg border-border px-3.5 py-2.5 text-base sm:text-sm leading-relaxed"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border">
            <div className="text-xs text-muted-foreground">
              Duración: <strong className="text-foreground">{mentor.session_duration_minutes ?? 60} min</strong>
            </div>
            <Button
              type="submit"
              disabled={isSubmitting || notes.trim().length < 10}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-lg text-sm min-h-11 h-auto whitespace-normal px-4 leading-snug"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  Enviando...
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5 mr-1.5" />
                  Enviar solicitud
                </>
              )}
            </Button>
          </div>
        </form>
      )}

      {requestSent && (
        <div role="status" className="text-center py-10 px-4 space-y-3">
          <div className="w-12 h-12 rounded-full bg-success-soft text-success-strong flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-foreground">¡Solicitud recibida!</h3>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto leading-relaxed">
            Tu solicitud está guardada para que el equipo de mentoría pueda revisar tu objetivo y coordinar contigo la sesión.
          </p>
          <Button
            onClick={() => changeOpen(false)}
            variant="outline"
            className="rounded-lg text-sm min-h-11 px-4 border-border"
          >
            Entendido
          </Button>
        </div>
      )}

      {!loading && slotsByDate.length > 0 && (
        <div className="space-y-5">
          {/* Step 1: Date selection */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              1. Selecciona el día
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {slotsByDate.map(([date, daySlots]) => {
                const isActive = selectedDate === date
                return (
                  <button
                    key={date}
                    aria-pressed={isActive}
                    disabled={isSubmitting}
                    type="button"
                    onClick={() => {
                      setSelectedDate(date)
                      setSelectedSlot(null)
                    }}
                    className={cn(
                      "px-3 py-2.5 rounded-lg border text-left transition-[transform,background-color,border-color,color,box-shadow,opacity]",
                      isActive
                        ? "border-primary bg-primary/10 shadow-sm"
                        : "border-border bg-card hover:border-primary/40 hover:bg-primary/5",
                    )}
                  >
                    <p className="text-xs font-semibold text-foreground capitalize">
                      {formatDateLabel(date)}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {daySlots.length} horario{daySlots.length === 1 ? "" : "s"}
                    </p>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Step 2: Time slot */}
          {selectedDate && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                2. Selecciona la hora
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {slotsForSelectedDate.map((slot) => {
                  const isActive = selectedSlot === slot.startsAt
                  return (
                    <button
                      key={slot.startsAt}
                      aria-pressed={isActive}
                      disabled={isSubmitting}
                      type="button"
                      onClick={() => { setSelectedSlot(slot.startsAt); setSubmitError("") }}
                      className={cn(
                        "min-h-11 px-2 py-2 rounded-lg border text-sm font-medium transition-[transform,background-color,border-color,color,box-shadow,opacity]",
                        isActive
                          ? "border-primary bg-primary text-primary-foreground shadow-sm font-semibold"
                          : "border-border bg-card hover:border-primary/40 hover:bg-primary/5",
                      )}
                    >
                      <Clock className="inline w-3 h-3 mr-1 align-text-bottom" />
                      {slot.label}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Step 3: Notes */}
          {selectedSlot && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                3. ¿Qué te gustaría trabajar? (opcional)
              </h3>
              <Textarea
                aria-label="Objetivo de la sesión (opcional)"
                maxLength={1000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                placeholder="Describe brevemente tus dudas o metas para la sesión..."
                className="resize-none bg-background rounded-lg border-border px-3 py-2 text-base sm:text-sm"
              />
            </div>
          )}

          {/* Step 4: Confirm */}
          {selectedSlot && (
            <div className="border-t border-border pt-3 flex flex-col gap-3">
              <div className="text-xs">
                <p className="font-semibold text-foreground">
                  {formatDateLabel(selectedDate!)} · {slotsForSelectedDate.find(s => s.startsAt === selectedSlot)?.label}
                </p>
                <p className="text-muted-foreground text-xs">
                  {mentor.session_duration_minutes ?? 60} min · {timezone}
                </p>
              </div>
              <Button
                onClick={handleConfirm}
                disabled={isSubmitting}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-lg text-sm min-h-11 h-auto whitespace-normal px-4 leading-snug"
              >
                {isSubmitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                ) : (
                  <ArrowRight className="w-3.5 h-3.5 ml-1.5 order-2" />
                )}
                {isSubmitting ? "Procesando..." : mentor.included ? "Confirmar sesión incluida" : `Continuar al pago · ${formatPriceDisplay(mentor.session_price ?? 0)}`}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )

  if (isMobile) {
    return (
      <>
        {trigger}
        <Sheet open={open} onOpenChange={changeOpen}>
          <SheetContent side="bottom" className="max-h-[88vh] rounded-t-2xl"
            contentClassName="px-4 pb-6">
            <SheetHeader className="pb-1">
              <SheetTitle className="text-base font-bold text-foreground">{title}</SheetTitle>
              <SheetDescription className="text-xs">{description}</SheetDescription>
            </SheetHeader>
            <div className="pb-2">{bookingBody}</div>
          </SheetContent>
        </Sheet>
      </>
    )
  }

  return (
    <>
      {trigger}
      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogContent className="max-w-lg rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-foreground">{title}</DialogTitle>
            <DialogDescription className="text-xs">{description}</DialogDescription>
          </DialogHeader>
          {bookingBody}
        </DialogContent>
      </Dialog>
    </>
  )
}
