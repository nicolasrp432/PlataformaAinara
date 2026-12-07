"use client"

import * as React from "react"
import { usePathname, useRouter } from "next/navigation"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Lightbulb,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { BrandMark } from "@/components/ui/brand"
import { cn } from "@/lib/utils"
import {
  ADMIN_TOUR_STEPS,
  DEFAULT_ADMIN_WELCOME_MESSAGE,
  adminTourStorageKey,
  type AdminTourStep,
} from "@/lib/onboarding"
import { completeAdminTourAction } from "@/app/(admin)/admin/onboarding-actions"
import { AdminTourStepIllustration } from "./admin-tour-step-illustration"

export interface AdminOnboardingTourProps {
  userId: string
  firstName: string
  /** true cuando se abrió automáticamente por primera vez en el panel. */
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
const CARD_MAX_WIDTH = 392
const VIEWPORT_MARGIN = 16

const ADMIN_PILLARS = [
  {
    icon: BookOpen,
    title: "Contenido y temario",
    description: "Formaciones, módulos, lecciones, vídeos y quizzes.",
  },
  {
    icon: Users,
    title: "Usuarios y accesos",
    description: "Roles, suscripciones y acceso permanente manual.",
  },
  {
    icon: CalendarDays,
    title: "Mentoría y certificados",
    description: "Agenda 1 a 1, reservas y diplomas PDF oficiales.",
  },
  {
    icon: BarChart3,
    title: "Comunidad y analíticas",
    description: "Moderación, campañas de avisos y métricas clave.",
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

  if (!rect || viewportW < 768) {
    if (rect && rect.top + rect.height < viewportH * 0.48) {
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

  // Escritorio: si el elemento está en el sidebar izquierdo, colocar la tarjeta a su derecha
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

  return {
    left: Math.max(VIEWPORT_MARGIN, (viewportW - cardWidth) / 2),
    top: Math.max(VIEWPORT_MARGIN, (viewportH - estimatedCardHeight) / 2),
    width: cardWidth,
  }
}

export function AdminOnboardingTour({
  userId,
  firstName,
  isAutoLaunch,
  open,
  onClose,
}: AdminOnboardingTourProps) {
  const router = useRouter()
  const pathname = usePathname()
  const prefersReducedMotion = useReducedMotion()

  const [stage, setStage] = React.useState<Stage>("welcome")
  const [stepIndex, setStepIndex] = React.useState(0)
  const [targetRect, setTargetRect] = React.useState<TargetRect | null>(null)
  const [viewport, setViewport] = React.useState({ w: 1280, h: 800 })
  const hasPersistedRef = React.useRef(false)
  const tourCardRef = React.useRef<HTMLDivElement | null>(null)

  const currentStep: AdminTourStep =
    ADMIN_TOUR_STEPS[stepIndex] ?? ADMIN_TOUR_STEPS[0]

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
      localStorage.setItem(adminTourStorageKey(userId), new Date().toISOString())
    } catch {
      // Ignorar si localStorage no está disponible
    }
    if (isAutoLaunch) {
      void completeAdminTourAction()
    }
  }, [userId, isAutoLaunch])

  const handleDismiss = React.useCallback(() => {
    persistCompletion()
    onClose()
  }, [persistCompletion, onClose])

  const handleStartTour = React.useCallback(() => {
    setStepIndex(0)
    setStage("tour")
    if (pathname !== "/admin") {
      router.push("/admin")
    }
  }, [pathname, router])

  const handleNext = React.useCallback(() => {
    if (stepIndex < ADMIN_TOUR_STEPS.length - 1) {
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

  // Medir y seguir el elemento resaltado del panel admin
  React.useEffect(() => {
    if (!open || stage !== "tour") return

    let rafId = 0
    let activeTarget: HTMLElement | null = null
    let resizeObserver: ResizeObserver | null = null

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

    const measure = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight })

      const el = findVisibleTarget(currentStep.targets)
      if (!el) {
        setTargetRect(null)
        return
      }

      if (el !== activeTarget) {
        activeTarget = el
        const rect = el.getBoundingClientRect()
        const isOutOfView =
          rect.top < 72 || rect.bottom > window.innerHeight - 72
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

    const scheduleMeasure = () => {
      cancelAnimationFrame(rafId)
      rafId = requestAnimationFrame(measure)
    }

    scheduleMeasure()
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

  // Atajos de teclado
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

  React.useEffect(() => {
    if (open && stage === "tour") {
      tourCardRef.current?.focus({ preventScroll: true })
    }
  }, [open, stage, stepIndex])

  if (!open) return null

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
      {/* ── ETAPA 1: BIENVENIDA AL PANEL DE ADMINISTRACIÓN ─────────────── */}
      <Dialog
        open={open && stage === "welcome"}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) handleDismiss()
        }}
      >
        <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-xl overflow-y-auto border-primary/30 bg-card p-0 shadow-2xl sm:rounded-3xl">
          <div className="h-1.5 w-full gold-gradient" aria-hidden="true" />

          <div className="space-y-6 p-6 sm:p-8">
            <div className="space-y-3 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/30 bg-gradient-to-br from-[#FBF8F0] to-[#F9ECC8] shadow-sm">
                <BrandMark size="md" />
              </div>

              <div className="space-y-1.5">
                <p className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/15 px-3 py-1 text-3xs font-bold uppercase tracking-widest text-primary-strong">
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  Panel de Administración · Mitra
                </p>
                <DialogTitle className="font-display text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
                  Hola, <em className="not-italic text-primary-strong">{firstName}</em>.{" "}
                  Tu centro de control está listo.
                </DialogTitle>
                <DialogDescription className="mx-auto max-w-md text-sm leading-relaxed text-muted-foreground">
                  {DEFAULT_ADMIN_WELCOME_MESSAGE}
                </DialogDescription>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {ADMIN_PILLARS.map((pillar) => (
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

            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <Button
                type="button"
                variant="ghost"
                onClick={handleDismiss}
                className="text-muted-foreground hover:text-foreground"
              >
                Ir directo al panel
              </Button>
              <Button
                type="button"
                size="lg"
                onClick={handleStartTour}
                className="rounded-xl bg-primary font-semibold text-primary-foreground shadow-sm hover:bg-accent"
              >
                Recorrer el panel admin (1 min)
                <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── ETAPA 2: TOUR VISUAL INTERACTIVO DEL PANEL ADMIN ───────────── */}
      <AnimatePresence>
        {open && stage === "tour" && (
          <motion.div
            key="mitra-admin-spotlight-tour"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[110]"
            role="dialog"
            aria-modal="true"
            aria-label={`Recorrido del panel de administración: ${currentStep.title}`}
          >
            <svg
              className="pointer-events-auto fixed inset-0 h-full w-full"
              aria-hidden="true"
              onClick={handleDismiss}
            >
              <defs>
                <mask id="mitra-admin-tour-spotlight-mask">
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
                mask="url(#mitra-admin-tour-spotlight-mask)"
              />
            </svg>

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
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/20 px-2.5 py-0.5 text-3xs font-bold text-primary-strong">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    Paso {stepIndex + 1} de {ADMIN_TOUR_STEPS.length}
                  </span>
                  <button
                    type="button"
                    onClick={handleDismiss}
                    aria-label="Cerrar recorrido del panel"
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div
                  className="flex items-center gap-1.5"
                  role="tablist"
                  aria-label="Pasos del recorrido de administración"
                >
                  {ADMIN_TOUR_STEPS.map((step, idx) => (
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

                <AdminTourStepIllustration icon={currentStep.icon} />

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

                <div className="flex items-start gap-2.5 rounded-xl border border-primary/25 bg-secondary/90 p-3">
                  <Lightbulb
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary-strong"
                    aria-hidden="true"
                  />
                  <p className="text-xs leading-snug text-foreground/85">
                    {currentStep.tip}
                  </p>
                </div>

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
                      {stepIndex === ADMIN_TOUR_STEPS.length - 1 ? (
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

      {/* ── ETAPA 3: CIERRE CON ACCESOS RÁPIDOS DE GESTIÓN ─────────────── */}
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
                ¡Panel dominado, <em className="not-italic text-primary-strong">{firstName}</em>!
              </DialogTitle>
              <DialogDescription className="mx-auto max-w-sm text-sm leading-relaxed text-muted-foreground">
                Ya conoces todas las herramientas de administración. ¿Por dónde te gustaría empezar ahora?
              </DialogDescription>
            </div>

            <div className="space-y-2.5">
              {[
                {
                  href: "/admin/content/formations",
                  icon: BookOpen,
                  title: "Gestionar formaciones y lecciones",
                  subtitle: "Crea contenido nuevo, sube vídeos o reordena el temario.",
                },
                {
                  href: "/admin/users",
                  icon: Users,
                  title: "Revisar usuarios y accesos",
                  subtitle: "Gestiona roles, suscripciones y accesos permanentes.",
                },
                {
                  href: "/admin/mentorship",
                  icon: CalendarDays,
                  title: "Configurar agenda de mentoría",
                  subtitle: "Define horarios disponibles y revisa próximas sesiones.",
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
                Quedarme en el resumen
              </Button>
              <p className="text-xs text-muted-foreground">
                Puedes volver a abrir esta guía cuando quieras desde «Guía del panel» en el menú lateral.
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
