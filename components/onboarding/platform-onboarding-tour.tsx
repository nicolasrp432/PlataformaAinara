"use client"

import * as React from "react"
import { usePathname, useRouter } from "next/navigation"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  Compass,
  Lightbulb,
  Lock,
  MessageSquare,
  NotebookPen,
  Sparkles,
  X,
} from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { BrandMark } from "@/components/ui/brand"
import { cn } from "@/lib/utils"
import {
  DEFAULT_WELCOME_MESSAGE,
  PLATFORM_TOUR_STEPS,
  tourStorageKey,
  type PlatformTourStep,
} from "@/lib/onboarding"
import { completePlatformTourAction } from "@/app/(platform)/onboarding-actions"
import { TourStepIllustration } from "./tour-step-illustration"

export interface PlatformOnboardingTourProps {
  userId: string
  firstName: string
  welcomeMessage: string
  hasFullAccess: boolean
  /** true cuando se abrió automáticamente por ser usuario nuevo. */
  isAutoLaunch: boolean
  open: boolean
  onClose: () => void
}

type Stage = "welcome" | "tour" | "done"

interface TargetRect {
  top: number
  left: number
  width: number
  height: number
}

const SPOTLIGHT_PADDING = 8
const CARD_MAX_WIDTH = 384
const VIEWPORT_MARGIN = 16

const WELCOME_PILLARS = [
  {
    icon: BookOpen,
    title: "Formaciones",
    description: "Vídeos, ejercicios y certificados a tu ritmo.",
  },
  {
    icon: NotebookPen,
    title: "Diario y Rueda",
    description: "Tu espacio privado de reflexión y claridad vital.",
  },
  {
    icon: MessageSquare,
    title: "Comunidad y Mentoría",
    description: "Conecta en La Taberna y reserva sesiones 1 a 1.",
  },
  {
    icon: Bot,
    title: "Asistente IA Mitra",
    description: "Acompañamiento inmediato para integrar cada clase.",
  },
] as const

function findVisibleTarget(selectors: string[]): HTMLElement | null {
  for (const selector of selectors) {
    const candidates = document.querySelectorAll<HTMLElement>(selector)
    for (const el of candidates) {
      const rect = el.getBoundingClientRect()
      const style = window.getComputedStyle(el)
      if (
        rect.width > 0 &&
        rect.height > 0 &&
        style.display !== "none" &&
        style.visibility !== "hidden" &&
        style.opacity !== "0"
      ) {
        return el
      }
    }
  }
  return null
}

function computePopoverPosition(
  rect: TargetRect | null,
  viewportW: number,
  viewportH: number
): React.CSSProperties {
  const cardWidth = Math.min(CARD_MAX_WIDTH, viewportW - VIEWPORT_MARGIN * 2)
  const estimatedCardHeight = 365

  // En móvil o si no hay elemento visible: tarjeta centrada en zona cómoda
  if (!rect || viewportW < 768) {
    if (rect && rect.top > viewportH * 0.55) {
      // Target abajo (p. ej. barra inferior móvil): situar arriba del target
      const bottomOffset = Math.max(
        VIEWPORT_MARGIN,
        viewportH - rect.top + 18
      )
      return {
        left: Math.max(VIEWPORT_MARGIN, (viewportW - cardWidth) / 2),
        bottom: Math.min(bottomOffset, viewportH - estimatedCardHeight - VIEWPORT_MARGIN),
        width: cardWidth,
      }
    }
    if (rect && rect.top + rect.height < viewportH * 0.48) {
      // Target arriba: situar justo debajo
      const top = Math.min(
        rect.top + rect.height + 16,
        viewportH - estimatedCardHeight - VIEWPORT_MARGIN
      )
      return {
        left: Math.max(VIEWPORT_MARGIN, (viewportW - cardWidth) / 2),
        top: Math.max(VIEWPORT_MARGIN, top),
        width: cardWidth,
      }
    }
    return {
      left: Math.max(VIEWPORT_MARGIN, (viewportW - cardWidth) / 2),
      top: Math.max(VIEWPORT_MARGIN, (viewportH - estimatedCardHeight) / 2),
      width: cardWidth,
    }
  }

  // Escritorio: si el elemento está en el sidebar izquierdo, colocar a su derecha
  const rightSpace = viewportW - (rect.left + rect.width) - VIEWPORT_MARGIN
  if (rect.left < 280 && rightSpace >= cardWidth + 20) {
    const left = rect.left + rect.width + 20
    const idealTop = rect.top - 24
    const top = Math.max(
      VIEWPORT_MARGIN,
      Math.min(idealTop, viewportH - estimatedCardHeight - VIEWPORT_MARGIN)
    )
    return { left, top, width: cardWidth }
  }

  // Intentar debajo del elemento
  const belowTop = rect.top + rect.height + 18
  if (belowTop + estimatedCardHeight <= viewportH - VIEWPORT_MARGIN) {
    const left = Math.max(
      VIEWPORT_MARGIN,
      Math.min(
        rect.left + rect.width / 2 - cardWidth / 2,
        viewportW - cardWidth - VIEWPORT_MARGIN
      )
    )
    return { left, top: belowTop, width: cardWidth }
  }

  // Intentar encima del elemento
  const aboveTop = rect.top - estimatedCardHeight - 18
  if (aboveTop >= VIEWPORT_MARGIN) {
    const left = Math.max(
      VIEWPORT_MARGIN,
      Math.min(
        rect.left + rect.width / 2 - cardWidth / 2,
        viewportW - cardWidth - VIEWPORT_MARGIN
      )
    )
    return { left, top: aboveTop, width: cardWidth }
  }

  // Respaldo: centrado dentro del viewport seguro
  return {
    left: Math.max(VIEWPORT_MARGIN, (viewportW - cardWidth) / 2),
    top: Math.max(VIEWPORT_MARGIN, (viewportH - estimatedCardHeight) / 2),
    width: cardWidth,
  }
}

export function PlatformOnboardingTour({
  userId,
  firstName,
  welcomeMessage,
  hasFullAccess,
  isAutoLaunch,
  open,
  onClose,
}: PlatformOnboardingTourProps) {
  const router = useRouter()
  const pathname = usePathname()
  const prefersReducedMotion = useReducedMotion()

  const [stage, setStage] = React.useState<Stage>("welcome")
  const [stepIndex, setStepIndex] = React.useState(0)
  const [targetRect, setTargetRect] = React.useState<TargetRect | null>(null)
  const [viewport, setViewport] = React.useState({ w: 1280, h: 800 })
  const hasPersistedRef = React.useRef(false)
  const tourCardRef = React.useRef<HTMLDivElement | null>(null)

  const currentStep: PlatformTourStep =
    PLATFORM_TOUR_STEPS[stepIndex] ?? PLATFORM_TOUR_STEPS[0]

  // Reiniciar al volver a abrir
  React.useEffect(() => {
    if (open) {
      setStage("welcome")
      setStepIndex(0)
      setTargetRect(null)
    }
  }, [open])

  const persistCompletion = React.useCallback(() => {
    if (hasPersistedRef.current) return
    hasPersistedRef.current = true
    try {
      localStorage.setItem(tourStorageKey(userId), new Date().toISOString())
    } catch {
      // Ignorar en entornos sin localStorage
    }
    if (isAutoLaunch) {
      void completePlatformTourAction()
    }
  }, [userId, isAutoLaunch])

  const handleDismiss = React.useCallback(() => {
    persistCompletion()
    onClose()
  }, [persistCompletion, onClose])

  const handleStartTour = React.useCallback(() => {
    setStepIndex(0)
    setStage("tour")
    if (pathname !== "/dashboard") {
      router.push("/dashboard")
    }
  }, [pathname, router])

  const handleNext = React.useCallback(() => {
    if (stepIndex < PLATFORM_TOUR_STEPS.length - 1) {
      setStepIndex((i) => i + 1)
    } else {
      persistCompletion()
      setStage("done")
    }
  }, [stepIndex, persistCompletion])

  const handlePrev = React.useCallback(() => {
    if (stepIndex > 0) {
      setStepIndex((i) => i - 1)
    } else {
      setStage("welcome")
    }
  }, [stepIndex])

  const handleQuickNavigate = React.useCallback(
    (href: string) => {
      persistCompletion()
      onClose()
      if (pathname !== href) {
        router.push(href)
      }
    },
    [persistCompletion, onClose, pathname, router]
  )

  // Medir y seguir el elemento resaltado durante el tour interactivo
  React.useEffect(() => {
    if (!open || stage !== "tour") return

    let rafId = 0
    let activeTarget: HTMLElement | null = null
    let resizeObserver: ResizeObserver | null = null

    const measure = () => {
      const w = window.innerWidth
      const h = window.innerHeight
      setViewport({ w, h })

      const el = findVisibleTarget(currentStep.targets)
      if (!el) {
        setTargetRect(null)
        return
      }

      if (el !== activeTarget) {
        activeTarget = el
        const rect = el.getBoundingClientRect()
        const isOutOfView =
          rect.top < 72 || rect.bottom > window.innerHeight - 88
        if (isOutOfView) {
          el.scrollIntoView({
            behavior: prefersReducedMotion ? "auto" : "smooth",
            block: "center",
          })
        }
        resizeObserver?.disconnect()
        if (typeof ResizeObserver !== "undefined") {
          resizeObserver = new ResizeObserver(() => {
            cancelAnimationFrame(rafId)
            rafId = requestAnimationFrame(updateRectOnly)
          })
          resizeObserver.observe(el)
        }
      }

      updateRectOnly()
    }

    const updateRectOnly = () => {
      if (!activeTarget) return
      const rect = activeTarget.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) {
        setTargetRect(null)
        return
      }
      setTargetRect({
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
      })
    }

    const scheduleMeasure = () => {
      cancelAnimationFrame(rafId)
      rafId = requestAnimationFrame(measure)
    }

    scheduleMeasure()
    // Re-medir tras completar el scroll suave o streaming de secciones del dashboard
    const settleTimer = setTimeout(scheduleMeasure, 360)
    const lateTimer = setTimeout(scheduleMeasure, 800)

    window.addEventListener("resize", scheduleMeasure)
    window.addEventListener("scroll", updateRectOnly, true)

    return () => {
      cancelAnimationFrame(rafId)
      clearTimeout(settleTimer)
      clearTimeout(lateTimer)
      resizeObserver?.disconnect()
      window.removeEventListener("resize", scheduleMeasure)
      window.removeEventListener("scroll", updateRectOnly, true)
    }
  }, [open, stage, currentStep, pathname, prefersReducedMotion])

  // Atajos de teclado durante el spotlight tour
  React.useEffect(() => {
    if (!open || stage !== "tour") return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault()
        handleDismiss()
      } else if (e.key === "ArrowRight") {
        e.preventDefault()
        handleNext()
      } else if (e.key === "ArrowLeft") {
        e.preventDefault()
        handlePrev()
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [open, stage, handleDismiss, handleNext, handlePrev])

  // Enfocar la tarjeta del tour al cambiar de paso para accesibilidad
  React.useEffect(() => {
    if (open && stage === "tour") {
      tourCardRef.current?.focus({ preventScroll: true })
    }
  }, [open, stage, stepIndex])

  if (!open) return null

  const cleanWelcomeMessage = welcomeMessage.trim() || DEFAULT_WELCOME_MESSAGE
  const spotlightBox = targetRect
    ? {
        x: Math.max(4, targetRect.left - SPOTLIGHT_PADDING),
        y: Math.max(4, targetRect.top - SPOTLIGHT_PADDING),
        width: targetRect.width + SPOTLIGHT_PADDING * 2,
        height: targetRect.height + SPOTLIGHT_PADDING * 2,
      }
    : null

  const popoverStyle = computePopoverPosition(targetRect, viewport.w, viewport.h)

  return (
    <>
      {/* ── ETAPA 1: MENSAJE DE BIENVENIDA ─────────────────────────────── */}
      <Dialog
        open={open && stage === "welcome"}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) handleDismiss()
        }}
      >
        <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-xl overflow-y-auto border-primary/30 bg-card p-0 shadow-2xl sm:rounded-3xl">
          {/* Cinta superior dorada */}
          <div className="h-1.5 w-full gold-gradient" aria-hidden="true" />

          <div className="space-y-6 p-6 sm:p-8">
            <div className="space-y-3 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/30 bg-gradient-to-br from-[#FBF8F0] to-[#F9ECC8] shadow-sm">
                <BrandMark size="md" />
              </div>

              <div className="space-y-1.5">
                <p className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/15 px-3 py-1 text-3xs font-bold uppercase tracking-widest text-primary-strong">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  Bienvenida a Mitra
                </p>
                <DialogTitle className="font-display text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
                  Hola, <em className="not-italic text-primary-strong">{firstName}</em>.{" "}
                  Qué alegría tenerte aquí.
                </DialogTitle>
                <DialogDescription className="mx-auto max-w-md text-sm leading-relaxed text-muted-foreground">
                  {cleanWelcomeMessage}
                </DialogDescription>
              </div>
            </div>

            {/* Vista rápida visual de los 4 pilares */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {WELCOME_PILLARS.map((pillar) => (
                <div
                  key={pillar.title}
                  className="flex items-start gap-3 rounded-2xl border border-border/35 bg-secondary/70 p-3.5 transition-colors hover:border-primary/40"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/20 text-primary-strong">
                    <pillar.icon className="h-4.5 w-4.5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground leading-tight">
                      {pillar.title}
                    </p>
                    <p className="mt-0.5 text-xs leading-snug text-muted-foreground">
                      {pillar.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Nota transparente según plan */}
            {!hasFullAccess && (
              <div className="rounded-xl border border-primary/25 bg-[#FBF8F0] px-4 py-2.5 text-center text-xs text-muted-foreground">
                Con tu cuenta gratuita ya puedes disfrutar la{" "}
                <strong className="font-semibold text-foreground">
                  primera clase de cada formación
                </strong>
                , tu diario privado y tu Rueda de la Vida.
              </div>
            )}

            {/* Botones de acción */}
            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <Button
                type="button"
                variant="ghost"
                onClick={handleDismiss}
                className="text-muted-foreground hover:text-foreground"
              >
                Explorar por mi cuenta
              </Button>
              <Button
                type="button"
                size="lg"
                onClick={handleStartTour}
                className="rounded-xl bg-primary font-semibold text-primary-foreground shadow-sm hover:bg-accent"
              >
                Hacer el tour guiado (1 min)
                <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── ETAPA 2: TOUR VISUAL INTERACTIVO CON SPOTLIGHT ─────────────── */}
      <AnimatePresence>
        {open && stage === "tour" && (
          <motion.div
            key="mitra-spotlight-tour"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[110]"
            role="dialog"
            aria-modal="true"
            aria-label={`Recorrido guiado de Mitra: ${currentStep.title}`}
          >
            {/* Máscara oscura con recorte luminoso sobre el elemento real */}
            <svg
              className="pointer-events-auto fixed inset-0 h-full w-full"
              aria-hidden="true"
              onClick={handleDismiss}
            >
              <defs>
                <mask id="mitra-tour-spotlight-mask">
                  <rect width="100%" height="100%" fill="white" />
                  {spotlightBox && (
                    <rect
                      x={spotlightBox.x}
                      y={spotlightBox.y}
                      width={spotlightBox.width}
                      height={spotlightBox.height}
                      rx={16}
                      ry={16}
                      fill="black"
                    />
                  )}
                </mask>
              </defs>
              <rect
                width="100%"
                height="100%"
                fill="rgba(23, 20, 15, 0.62)"
                mask="url(#mitra-tour-spotlight-mask)"
              />
            </svg>

            {/* Aro dorado luminoso alrededor del elemento enfocado */}
            {spotlightBox && (
              <motion.div
                aria-hidden="true"
                initial={false}
                animate={{
                  top: spotlightBox.y,
                  left: spotlightBox.x,
                  width: spotlightBox.width,
                  height: spotlightBox.height,
                }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0.05 }
                    : { type: "spring", stiffness: 320, damping: 32 }
                }
                className="pointer-events-none fixed rounded-2xl ring-2 ring-primary shadow-[0_0_0_4px_rgba(246,210,92,0.28),0_12px_36px_rgba(0,0,0,0.25)]"
              />
            )}

            {/* Tarjeta flotante interactiva del paso actual */}
            <motion.div
              ref={tourCardRef}
              tabIndex={-1}
              key={currentStep.id}
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={popoverStyle}
              className="fixed z-[111] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border border-primary/40 bg-card shadow-2xl outline-none"
            >
              <div className="h-1 w-full gold-gradient" aria-hidden="true" />

              <div className="space-y-4 p-5">
                {/* Cabecera con barra de progreso segmentada */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-primary/20 px-2.5 py-0.5 text-3xs font-bold text-primary-strong">
                      Paso {stepIndex + 1} de {PLATFORM_TOUR_STEPS.length}
                    </span>
                    {currentStep.requiresMembership && !hasFullAccess && (
                      <Badge
                        variant="outline"
                        className="gap-1 border-border/60 bg-secondary px-2 py-0.5 text-3xs font-medium text-muted-foreground"
                      >
                        <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                        Suscripción
                      </Badge>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleDismiss}
                    aria-label="Cerrar recorrido guiado"
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Barra de progreso visual clickeable */}
                <div
                  className="flex items-center gap-1.5"
                  role="tablist"
                  aria-label="Pasos del recorrido"
                >
                  {PLATFORM_TOUR_STEPS.map((step, idx) => (
                    <button
                      key={step.id}
                      type="button"
                      role="tab"
                      aria-selected={idx === stepIndex}
                      aria-label={`Ir al paso ${idx + 1}: ${step.title}`}
                      onClick={() => setStepIndex(idx)}
                      className={cn(
                        "h-1.5 flex-1 rounded-full transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        idx === stepIndex
                          ? "bg-primary-strong"
                          : idx < stepIndex
                            ? "bg-primary"
                            : "bg-muted hover:bg-primary/40"
                      )}
                    />
                  ))}
                </div>

                {/* Ilustración visual didáctica del paso */}
                <TourStepIllustration
                  icon={currentStep.icon}
                  hasFullAccess={hasFullAccess}
                />

                {/* Texto claro y cercano */}
                <div className="space-y-1.5">
                  <p className="text-3xs font-bold uppercase tracking-widest text-primary-strong">
                    {currentStep.eyebrow}
                  </p>
                  <h3 className="font-display text-xl font-medium leading-snug text-foreground">
                    {currentStep.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                    {currentStep.description}
                  </p>
                </div>

                {/* Consejo práctico */}
                <div className="flex items-start gap-2.5 rounded-xl border border-primary/25 bg-secondary/90 p-3">
                  <Lightbulb
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary-strong"
                    aria-hidden="true"
                  />
                  <p className="text-xs leading-snug text-foreground/85">
                    {currentStep.tip}
                  </p>
                </div>

                {/* Controles de navegación */}
                <div className="flex items-center justify-between gap-2 pt-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handlePrev}
                    className="px-2.5 text-xs text-muted-foreground hover:text-foreground"
                  >
                    <ArrowLeft className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                    {stepIndex === 0 ? "Inicio" : "Anterior"}
                  </Button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDismiss}
                      className="px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                    >
                      Omitir
                    </button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleNext}
                      className="rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-xs hover:bg-accent"
                    >
                      {stepIndex === PLATFORM_TOUR_STEPS.length - 1 ? (
                        <>
                          Finalizar
                          <CheckCircle2 className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
                        </>
                      ) : (
                        <>
                          Siguiente
                          <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── ETAPA 3: CIERRE Y PRIMER PASO SUGERIDO ─────────────────────── */}
      <Dialog
        open={open && stage === "done"}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) handleDismiss()
        }}
      >
        <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-lg overflow-y-auto border-primary/30 bg-card p-0 shadow-2xl sm:rounded-3xl">
          <div className="h-1.5 w-full gold-gradient" aria-hidden="true" />

          <div className="space-y-6 p-6 sm:p-8">
            <div className="space-y-2.5 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-success-soft text-success-strong ring-1 ring-success-border">
                <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
              </div>
              <DialogTitle className="font-display text-2xl font-medium text-foreground sm:text-3xl">
                ¡Todo listo, <em className="not-italic text-primary-strong">{firstName}</em>!
              </DialogTitle>
              <DialogDescription className="mx-auto max-w-sm text-sm leading-relaxed text-muted-foreground">
                Ya conoces cada rincón de Mitra. Elige por dónde quieres dar tu primer paso hoy:
              </DialogDescription>
            </div>

            <div className="space-y-2.5">
              {[
                {
                  href: "/library",
                  icon: BookOpen,
                  title: "Ver mi primera clase",
                  subtitle: "Abre la biblioteca y comienza una formación a tu ritmo.",
                },
                {
                  href: "/reflexion",
                  icon: NotebookPen,
                  title: "Escribir mi reflexión de hoy",
                  subtitle: "Dedica un minuto a tu diario privado y estrena tu racha.",
                },
                {
                  href: "/rueda-de-la-vida",
                  icon: Compass,
                  title: "Explorar mi Rueda de la Vida",
                  subtitle: "Descubre qué área merece hoy tu atención principal.",
                },
              ].map((action) => (
                <button
                  key={action.href}
                  type="button"
                  onClick={() => handleQuickNavigate(action.href)}
                  className="group flex w-full items-center gap-3.5 rounded-2xl border border-border/40 bg-secondary/70 p-3.5 text-left transition-all hover:border-primary/50 hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/20 text-primary-strong transition-transform group-hover:scale-105">
                    <action.icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-foreground">
                      {action.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {action.subtitle}
                    </p>
                  </div>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary-strong"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>

            <div className="space-y-2 text-center">
              <Button
                type="button"
                size="lg"
                onClick={handleDismiss}
                className="w-full rounded-xl bg-primary font-semibold text-primary-foreground shadow-sm hover:bg-accent"
              >
                Empezar en Mi espacio
              </Button>
              <p className="text-xs text-muted-foreground">
                Puedes volver a abrir esta guía cuando quieras desde tu menú de cuenta.
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
