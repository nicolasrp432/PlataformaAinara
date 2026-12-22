"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Loader2 } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { natalChartEndpoint } from "@/lib/natal-chart-endpoint"
import { checkChartProvider, saveNatalChart } from "@/app/(platform)/profile/actions"
import { natalChartMessageSchema, type NatalChartDataInput } from "@/lib/validations/natal-chart"

interface NatalChartModalProps {
  owner: string
  previousVersion: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function NatalChartModal({ owner, previousVersion, open, onOpenChange }: NatalChartModalProps) {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)
  const [failure, setFailure] = useState<{ message: string; chart?: NatalChartDataInput } | null>(null)
  const [review, setReview] = useState<NatalChartDataInput | null>(null)
  const session = useRef(0)

  useEffect(() => {
    if (!open) {
      setFailure(null)
      setReview(null)
      setSaving(false)
      savingRef.current = false
      setStatus("connecting")
    }
    // An earlier save must not close a newly reopened dialog.
    const nextSession = session.current + 1
    return () => { session.current = nextSession }
  }, [open])

  const iframe = useRef<HTMLIFrameElement>(null)
  const [attempt, setAttempt] = useState(0)
  const [status, setStatus] = useState<"connecting" | "loading" | "loaded" | "failed">("connecting")
  const [src, setSrc] = useState("")

  useEffect(() => {
    if (!open) return
    const endpoint = natalChartEndpoint()
    if (!endpoint) {
      setStatus("failed")
      return
    }

    let current = true
    setStatus("connecting")
    endpoint.searchParams.set("embedded", "true")
    endpoint.searchParams.set("origin", window.location.origin)
    const timeout = window.setTimeout(() => {
      current = false
      controller.abort()
      setStatus("failed")
    }, 9000)

    // Un iframe puede disparar load incluso cuando el navegador bloquea la red.
    // Comprobar la conexión del navegador y la respuesta HTTP por separado.
    const controller = new AbortController()
    Promise.all([
      checkChartProvider(),
      fetch(endpoint, {
        method: "HEAD",
        mode: "no-cors",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: controller.signal,
      }),
    ])
      .then(([available]) => {
        if (!current) return
        window.clearTimeout(timeout)
        setSrc(endpoint.href)
        setStatus(available ? "loading" : "failed")
      })
      .catch(() => {
        if (current) setStatus("failed")
      })
    return () => {
      current = false
      controller.abort()
      window.clearTimeout(timeout)
    }
  }, [open, attempt])

  useEffect(() => {
    if (!open || status !== "loading") return
    const timer = window.setTimeout(() => setStatus("failed"), 12000)
    return () => window.clearTimeout(timer)
  }, [open, status])

  const save = useCallback(async (chart: NatalChartDataInput) => {
    if (savingRef.current) return
    const current = session.current
    savingRef.current = true
    setSaving(true)
    try {
      const result = await saveNatalChart(chart, owner, previousVersion)
      if (session.current !== current) return
      if (!result.success) {
        setFailure({ message: result.error || "No se pudo guardar la carta natal.", chart })
        return
      }
      toast.success("Carta natal guardada en tu perfil.")
      onOpenChange(false)
      router.refresh()
    } catch {
      if (session.current === current) setFailure({ message: "Comprueba la conexión e inténtalo de nuevo.", chart })
    } finally {
      if (session.current === current) {
        savingRef.current = false
        setSaving(false)
      }
    }
  }, [onOpenChange, owner, previousVersion, router])

  const handleMessage = useCallback(
    (event: MessageEvent) => {
      const endpoint = natalChartEndpoint()
      if (
        savingRef.current ||
        !endpoint ||
        event.origin !== endpoint.origin ||
        !iframe.current ||
        event.source !== iframe.current.contentWindow
      )
        return

      const payload = natalChartMessageSchema.safeParse(event.data)
      if (!payload.success) {
        if (event.data?.type === "natal-chart-calculated") {
          setFailure({ message: "El formato de la carta es incompatible. Vuelve a calcularla." })
        }
        return
      }
      // La aplicación externa propone. Solo la confirmación en Mitra persiste la carta.
      if (!payload.data.data.planets.length) {
        setFailure({ message: "Faltan las posiciones planetarias. Vuelve a calcular la carta." })
        return
      }
      setStatus("loaded")
      setReview(current => current ?? payload.data.data)
    },
    [],
  )

  useEffect(() => {
    if (!open) return
    window.addEventListener("message", handleMessage)
    return () => window.removeEventListener("message", handleMessage)
  }, [open, handleMessage])

  return (
    <Dialog open={open} onOpenChange={next => { if (!savingRef.current) onOpenChange(next) }}>
      <DialogContent className="sm:max-w-3xl p-0 sm:p-0 overflow-hidden h-[85dvh] flex flex-col gap-0">
        <DialogHeader className="pl-5 pr-14 pt-5 pb-3 border-b border-border/50">
          <DialogTitle>Calcula tu carta natal</DialogTitle>
          <DialogDescription>
            Pulsa &laquo;Guardar en mi perfil&raquo; al terminar. Podrás revisar el resultado antes de guardarlo en Mitra.
          </DialogDescription>
        </DialogHeader>

        <div className="relative flex-1 min-h-0 overflow-y-auto">
          {(saving || status === "connecting" || status === "loading") && (
            <div
              role="status"
              className="absolute inset-0 z-10 flex items-center justify-center gap-3 bg-card text-sm"
            >
              <Loader2 className="size-5 animate-spin text-primary-strong" aria-hidden />
              {saving ? "Guardando tu carta natal…" : "Conectando con el servicio…"}
            </div>
          )}
          {review && !saving && !failure && (
            <section className="mx-auto max-w-lg space-y-4 p-5 [overflow-wrap:anywhere]">
              <h3 tabIndex={-1} ref={node => { node?.focus() }} className="font-serif text-2xl">Revisa los datos de nacimiento</h3>
              <div className="rounded-2xl bg-[#dfeee0] p-4 text-[#193f38]">
                <p className="font-semibold">{review.subject.birthDate} · {review.subject.birthTime} (hora local)</p>
                <p>{[review.subject.city, review.subject.country].filter(Boolean).join(", ")}</p>
                <p className="text-sm">{review.subject.timezone || "Zona horaria sin especificar"}</p>
              </div>
              <p>Confirma que conoces esta hora de nacimiento. Si la hora es una estimación o un valor automático, cierra la ventana y elige «No sé la hora».</p>
              <p className="text-sm">Mitra guardará los datos de nacimiento y las posiciones calculadas. También actualizará los signos de tu perfil.</p>
              {previousVersion && <p className="font-semibold">Se reemplazará la carta guardada. Tus notas del diario se conservarán.</p>}
            </section>
          )}
          {failure && !saving && (
            <div role="alert" className="flex min-h-full flex-col items-center justify-center gap-3 p-5 text-center">
              <p className="font-display text-2xl">Mitra no pudo confirmar el guardado</p>
              <p className="text-sm text-muted-foreground">{failure.message}</p>
            </div>
          )}
          {!failure && status === "failed" && (
            <div
              role="alert"
              className="flex min-h-full flex-col items-center justify-center gap-3 p-5 text-center"
            >
              <p className="font-display text-2xl">No pudimos abrir la carta natal</p>
              <p className="text-sm text-muted-foreground">
                Comprueba tu conexión o vuelve más tarde. Puedes cerrar esta ventana y explorar las preguntas sin calcular nada.
              </p>
            </div>
          )}
          {!review && !failure && (status === "loading" || status === "loaded") && (
            <iframe
              ref={iframe}
              key={attempt}
              src={src}
              onLoad={() => setStatus("loaded")}
              onError={() => setStatus("failed")}
              title="Carta natal"
              className="h-full w-full border-0"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
              referrerPolicy="no-referrer"
            />
          )}
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t p-3">
          <Button variant="outline" className="min-h-11" disabled={saving} onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
          {review && !failure && (
            <Button className="min-h-11" disabled={saving} onClick={() => void save(review)}>
              {previousVersion ? "Reemplazar mi carta" : "Confirmar y guardar"}
            </Button>
          )}
          {(failure || status === "failed" || (!review && status === "loaded")) && (
            <Button className="min-h-11" disabled={saving} onClick={() => {
              if (failure?.chart) {
                void save(failure.chart)
                return
              }
              setStatus("connecting")
              setFailure(null)
              setReview(null)
              setAttempt((n) => n + 1)
            }}>
              {failure?.chart ? "Reintentar guardado" : "Reintentar"}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
