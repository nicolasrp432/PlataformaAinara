"use client"

import { useState } from "react"
import { Star, Sparkles, ChevronDown, Sun, Moon, ArrowUp, Download, Loader2, Printer } from "lucide-react"
import { toast } from "sonner"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { getSignSymbol, getSignElement } from "@/lib/utils/astrology"
import { natalChartEndpoint } from "@/lib/natal-chart-endpoint"
import { NatalChartModal } from "./NatalChartModal"
import { NatalChartReport } from "./natal-chart-report"
import { ChartReflection } from "./chart-reflection"
import { hasBirthTime } from "./chart-exploration"
import { ChartDetails } from "./chart-wheel"
import { fetchNatalChartForReport, natalChartPdfFilename } from "@/lib/natal-chart-report"
import type { NatalChartRecord } from "@/types"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"

interface NatalChartSectionProps {
  chart: NatalChartRecord | null
  lookupFailed?: boolean
  owner: string
  birthCity: string | null
  birthTime: string | null
  /** Fallback simple cuando aún no hay carta calculada */
  fallbackSign?: string
  fallbackSymbol?: string
  /** Nombre del usuario para la carta natal */
  userName?: string
  /** true en el perfil propio (muestra botón calcular/recalcular) */
  editable?: boolean
}

export function NatalChartSection({
  chart,
  lookupFailed = false,
  owner,
  birthCity,
  fallbackSign = "",
  fallbackSymbol = "",
  userName = "Usuario",
  editable = false,
}: NatalChartSectionProps) {
  const [modalOpen, setModalOpen] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [withoutTime, setWithoutTime] = useState(false)
  const [reportChart, setReportChart] = useState<NatalChartRecord | null>(null)
  const [reportOpen, setReportOpen] = useState(false)
  const [exporting, setExporting] = useState(false)

  const handleExport = async () => {
    setExporting(true)
    try {
      // Se vuelve a leer desde la API autenticada: nunca inspeccionamos el iframe.
      const savedChart = await fetchNatalChartForReport()
      if (savedChart.user_id !== owner) throw new Error("La sesión cambió. Vuelve a entrar antes de exportar.")
      setReportChart(savedChart)
      setReportOpen(true)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo preparar el informe.")
    } finally {
      setExporting(false)
    }
  }

  const printReport = () => {
    const previousTitle = document.title
    document.title = natalChartPdfFilename().replace(/\.pdf$/, "")
    window.addEventListener("afterprint", () => { document.title = previousTitle }, { once: true })
    window.print()
  }

  const handleOpenInteractive = () => {
    if (!chart) return
    const baseUrl = natalChartEndpoint()
    if (!baseUrl) return toast.error("El servicio externo no está disponible.")
    if (!window.confirm(`Se abrirá ${baseUrl.hostname} con tus datos de nacimiento en la dirección del navegador. La dirección quedará en el historial. ¿Continuar?`)) return
    const params = new URLSearchParams()
    params.set("name", "Mitra")
    params.set("birthDate", chart.birth_date || "")
    params.set("birthTime", chart.birth_time || "")
    params.set("city", chart.birth_city || "")
    params.set("country", chart.birth_country || "")
    if (chart.latitude != null) params.set("latitude", String(chart.latitude))
    if (chart.longitude != null) params.set("longitude", String(chart.longitude))
    if (chart.timezone != null) params.set("timezone", chart.timezone)
    
    baseUrl.search = params.toString()
    window.open(baseUrl.href, "_blank", "noopener,noreferrer")
  }

  const needsTime = Boolean(chart && !hasBirthTime(chart.birth_time))
  const sun = chart?.planets?.find((p) => p.name === "Sol")
  const moon = chart?.planets?.find((p) => p.name === "Luna")
  const asc = chart?.birth_time ? chart.ascendant : null

  if (lookupFailed) return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-card p-5 text-foreground" role="alert">
        <p>No pudimos consultar tu carta. Puedes explorar las preguntas sin calcular ni reemplazar nada.</p>
        <Button className="mt-3 min-h-11" variant="outline" onClick={() => window.location.reload()}>
          Volver a consultar mi carta
        </Button>
      </div>
      <ChartReflection owner={owner} chart={null} />
    </div>
  )

  const sunSign = sun?.sign ?? fallbackSign
  const sunSymbol = sun ? getSignSymbol(sun.sign) : fallbackSymbol || getSignSymbol(fallbackSign)
  const element = getSignElement(sunSign)

  return (
    <Card className="border-border bg-card relative overflow-hidden group">
      <div className="absolute -top-12 -right-12 w-48 h-48 bg-primary/5 rounded-full blur-2xl group-hover:bg-primary/10 transition-colors duration-300 ease-out pointer-events-none" />
      <CardHeader className="pb-2">
        <CardTitle className="font-display text-xl text-foreground flex items-center gap-2">
          <Star className="w-5 h-5 text-primary" /> Carta natal
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5 px-3 sm:px-6">
        {editable && <div className="flex flex-wrap gap-2" role="group" aria-label="Hora de nacimiento">
          {[false, true].map(unknown => (
            <Button key={String(unknown)} variant={withoutTime === unknown ? "default" : "outline"}
              className="min-h-11 rounded-full" aria-pressed={withoutTime === unknown}
              onClick={() => setWithoutTime(unknown)}>
              {unknown ? "No sé la hora" : "Usar hora exacta"}
            </Button>
          ))}
        </div>}
        {withoutTime || needsTime ? <>
          <div className="space-y-2 rounded-2xl bg-[#dfeee0] p-4 text-[#193f38]" role="status">
            <h3 className="font-serif text-xl">Explorar sin hora</h3>
            <p className="text-sm">Sin una hora precisa, algunas posiciones pueden variar a lo largo del día. Aquí puedes usar las preguntas como símbolos, sin calcular posiciones, ascendente ni casas. No se envían datos al servicio de cálculo.</p>
            {chart && <p className="text-sm">Tu carta guardada se conserva. Esta opción solo cambia lo que ves ahora.</p>}
          </div>
          {needsTime && !withoutTime && editable && <Button className="min-h-11" onClick={() => setModalOpen(true)}>Recalcular mi carta natal</Button>}
          <ChartReflection owner={owner} chart={null} />
        </> : <>
        {editable && owner && chart && <ChartReflection key={chart.updated_at} owner={owner} chart={chart} />}
        {/* Resumen principal */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
          <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center border border-primary/20 shrink-0">
            {sunSymbol ? <span className="text-4xl text-primary-strong drop-shadow-sm">{sunSymbol}</span> : <Sun size={32} aria-hidden />}
          </div>
          <div className="space-y-2 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-lg font-bold text-foreground">{sunSign ? `Signo solar${sun ? "" : " estimado"} · ${sunSign}` : "Tu carta personal"}</h3>
              {element && (
                <Badge variant="outline" className="border-primary/20 text-primary-strong text-xs">
                  {element}
                </Badge>
              )}
            </div>
            {chart ? (
              <div className="flex flex-wrap gap-2 pt-1">
                <SignChip icon={<Sun className="w-3.5 h-3.5" />} label="Sol" value={sun?.sign} />
                <SignChip icon={<Moon className="w-3.5 h-3.5" />} label="Luna" value={moon?.sign} />
                <SignChip icon={<ArrowUp className="w-3.5 h-3.5" />} label="Ascendente" value={asc?.sign} />
              </div>
            ) : (
              <p className="text-sm text-muted-foreground leading-relaxed">
                {birthCity ? (
                  <>Lugar de nacimiento en tu perfil · <strong>{birthCity}</strong>. Comprueba la fecha y la hora antes de calcular.</>
                ) : (
                  <>Con tu fecha, hora y lugar de nacimiento puedes consultar las posiciones del Sol, la Luna y el Ascendente.</>
                )}
              </p>
            )}
          </div>
        </div>

        {/* Detalle completo expandible */}
        {chart && (
          <div className="space-y-3">
            <Button
              variant="ghost"
              size="sm"
              aria-expanded={expanded}
              onClick={() => setExpanded((v) => !v)}
              className="gap-1.5 text-primary-strong hover:text-primary"
            >
              {expanded ? "Ocultar carta completa" : "Ver carta natal completa"}
              <ChevronDown className={cn("w-4 h-4 transition-transform", expanded && "rotate-180")} />
            </Button>

            {expanded && (
              <div className="space-y-4 pt-1 animate-in fade-in duration-300">
                <p className="text-sm text-muted-foreground">
                  Hora local de nacimiento · {chart.birth_time} · {chart.timezone || "Zona horaria sin especificar"}
                </p>
                {/* Ángulos */}
                {chart.birth_time && <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
                  <AngleBox label="Ascendente" sign={asc?.sign} degree={asc?.degree} minutes={asc?.minutes} />
                  <AngleBox
                    label="Medio Cielo"
                    sign={chart.midheaven?.sign}
                    degree={chart.midheaven?.degree}
                    minutes={chart.midheaven?.minutes}
                  />
                </div>}

                {/* Planetas */}
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-2">
                    Posiciones planetarias
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {chart.planets?.map((p) => (
                      <div
                        key={p.name}
                        className="flex items-center gap-3 px-3 py-2 rounded-lg border border-border/40 bg-background/40"
                      >
                        <span className="text-xl text-primary-strong w-6 text-center shrink-0">
                          {getSignSymbol(p.sign)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline gap-1.5 flex-wrap">
                            <span className="text-sm font-semibold text-foreground">{p.name}</span>
                            <span className="text-xs text-muted-foreground">en {p.sign}</span>
                            {p.retrograde && (
                              <span className="text-3xs font-medium text-warning-strong" title="Retrógrado">℞</span>
                            )}
                          </div>
                          <p className="text-2xs text-muted-foreground font-mono tabular-nums">
                            {p.degree}° {p.minutes}&apos;{chart.birth_time && ` — Casa ${p.house}`}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <ChartDetails chart={chart} />
              </div>
            )}
          </div>
        )}

        {/* Acción: calcular / recalcular (solo perfil propio) */}
        {editable && (
          <div className="pt-1">
            <div className="flex flex-wrap gap-3">
              {chart && (
                <>
                  <Button onClick={handleOpenInteractive} className="gap-2 min-h-11 h-auto whitespace-normal w-full sm:w-auto bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-sm hover:shadow">
                    <Sparkles className="w-4 h-4" />
                    Abrir carta externa
                  </Button>
                  <Button onClick={handleExport} disabled={exporting} variant="outline" className="gap-2 min-h-11 h-auto whitespace-normal w-full sm:w-auto">
                    {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                    Exportar PDF
                  </Button>
                </>
              )}
              <Button onClick={() => setModalOpen(true)} variant={chart ? "outline" : "default"} className="gap-2 min-h-11 h-auto whitespace-normal w-full sm:w-auto">
                {chart ? "Recalcular mi carta natal" : "Calcular mi carta natal"}
              </Button>
            </div>
            {chart?.calculated_at && (
              <p className="text-2xs text-muted-foreground mt-2">
                Calculada el{" "}
                {new Date(chart.calculated_at).toLocaleDateString("es-ES", {
                  day: "numeric", month: "long", year: "numeric",
                })}
              </p>
            )}
          </div>
        )}
        {editable && owner && !chart && <ChartReflection owner={owner} chart={null} />}
        </>}
      </CardContent>

      {editable && owner && modalOpen && <NatalChartModal previousVersion={chart?.updated_at ?? null} owner={owner} open={modalOpen} onOpenChange={setModalOpen} />}
      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent className="max-h-[94vh] max-w-4xl overflow-y-auto p-0 print:fixed print:inset-0 print:max-h-none print:max-w-none print:overflow-visible">
          <DialogHeader className="sticky top-0 z-10 border-b bg-background px-6 py-4 print:hidden">
            <DialogTitle>Vista previa del informe</DialogTitle>
            <DialogDescription>En el diálogo de impresión elige «Guardar como PDF». El nombre sugerido es {natalChartPdfFilename()}.</DialogDescription>
            <Button onClick={printReport} className="mt-2 w-fit gap-2"><Printer className="h-4 w-4" />Guardar como PDF</Button>
          </DialogHeader>
          {reportChart && <NatalChartReport chart={reportChart} userName={userName} />}
        </DialogContent>
      </Dialog>
      <style jsx global>{`
        @media print {
          body * { visibility: hidden !important; }
          #mitra-natal-chart-report, #mitra-natal-chart-report * { visibility: visible !important; }
          #mitra-natal-chart-report { position: fixed !important; inset: 0 !important; }
          @page { size: A4; margin: 0; }
        }
      `}</style>
    </Card>
  )
}

function SignChip({ icon, label, value }: { icon: React.ReactNode; label: string; value?: string }) {
  if (!value) return null
  return (
    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-primary/20 bg-primary/5 text-xs">
      <span className="text-primary">{icon}</span>
      <span className="text-muted-foreground">{label}</span>
      <span className="font-semibold text-foreground">{value}</span>
    </div>
  )
}

function AngleBox({
  label, sign, degree, minutes,
}: { label: string; sign?: string; degree?: number; minutes?: number }) {
  return (
    <div className="rounded-lg border border-border/40 bg-background/40 px-4 py-3">
      <div className="flex items-center justify-between mb-1">
        <span className="text-2xs font-medium uppercase tracking-wider text-muted-foreground">{label}</span>
        <span className="text-lg text-primary-strong leading-none">{getSignSymbol(sign)}</span>
      </div>
      <p className="text-sm font-semibold text-foreground">{sign ?? "—"}</p>
      {degree != null && (
        <p className="text-2xs text-muted-foreground font-mono tabular-nums">
          {degree}° {minutes ?? 0}&apos;
        </p>
      )}
    </div>
  )
}
