"use client"

import {
  BookOpen,
  Bot,
  CheckCircle2,
  Compass,
  Flame,
  Lock,
  MessageSquare,
  NotebookPen,
  Play,
  Sparkles,
  Star,
  Users,
} from "lucide-react"
import type { TourStepIcon } from "@/lib/onboarding"

interface TourStepIllustrationProps {
  icon: TourStepIcon
  hasFullAccess: boolean
}

/**
 * Miniaturas visuales didácticas que muestran en un segundo cómo luce y funciona
 * cada área de Mitra, alineadas con la paleta marfil-oro de la plataforma.
 */
export function TourStepIllustration({
  icon,
  hasFullAccess,
}: TourStepIllustrationProps) {
  switch (icon) {
    case "dashboard":
      return (
        <div
          aria-hidden="true"
          className="relative overflow-hidden rounded-xl border border-primary/25 bg-gradient-to-br from-[#FBF8F0] via-[#FFFFFF] to-[#F9ECC8]/60 p-3.5"
        >
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg border border-border/30 bg-card p-2.5 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Racha
                </span>
                <Flame className="h-3.5 w-3.5 text-warning-strong" />
              </div>
              <p className="mt-1 text-base font-bold text-foreground">3 días</p>
            </div>
            <div className="rounded-lg border border-primary/40 bg-card p-2.5 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Nivel
                </span>
                <Star className="h-3.5 w-3.5 text-primary-strong" />
              </div>
              <p className="mt-1 text-base font-bold text-foreground">150 XP</p>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div className="h-full w-2/3 rounded-full gold-gradient" />
              </div>
            </div>
            <div className="rounded-lg border border-border/30 bg-card p-2.5 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Clases
                </span>
                <CheckCircle2 className="h-3.5 w-3.5 text-success-strong" />
              </div>
              <p className="mt-1 text-base font-bold text-foreground">Paso 1</p>
            </div>
          </div>
        </div>
      )

    case "library":
      return (
        <div
          aria-hidden="true"
          className="relative overflow-hidden rounded-xl border border-primary/25 bg-gradient-to-br from-[#FBF8F0] via-[#FFFFFF] to-[#F9ECC8]/60 p-3.5"
        >
          <div className="flex items-center gap-3 rounded-lg border border-border/30 bg-card p-2.5 shadow-2xs">
            <div className="relative flex h-14 w-22 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#29251E] to-[#4A3D22]">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
                <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
              </div>
              {!hasFullAccess && (
                <span className="absolute left-1.5 top-1.5 rounded bg-background/90 px-1.5 py-0.5 text-[9px] font-bold text-primary-strong">
                  1ª gratis
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5 text-primary-strong" />
                <span className="truncate text-xs font-semibold text-foreground">
                  Vídeos · Ejercicios · Certificado
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div className="h-full w-1/2 rounded-full gold-gradient" />
              </div>
              <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                <span>Progreso guardado automáticamente</span>
                <span className="font-bold text-primary-strong">+50 XP</span>
              </div>
            </div>
          </div>
        </div>
      )

    case "journal":
      return (
        <div
          aria-hidden="true"
          className="relative overflow-hidden rounded-xl border border-primary/25 bg-gradient-to-br from-[#FBF8F0] via-[#FFFFFF] to-[#F9ECC8]/60 p-3.5"
        >
          <div className="rounded-lg border border-border/30 bg-card p-3 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-primary-strong">
                <NotebookPen className="h-3.5 w-3.5" />
                Tu pausa de hoy
              </span>
              <span className="rounded-full bg-success-soft px-2 py-0.5 text-[10px] font-semibold text-success-strong">
                100 % privado
              </span>
            </div>
            <div className="mt-2.5 flex items-center gap-1.5">
              {["En calma", "Con claridad", "Con gratitud"].map((mood, idx) => (
                <span
                  key={mood}
                  className={
                    idx === 0
                      ? "rounded-full border border-primary/60 bg-primary/20 px-2.5 py-0.5 text-[10px] font-semibold text-foreground"
                      : "rounded-full border border-border/40 bg-secondary px-2.5 py-0.5 text-[10px] text-muted-foreground"
                  }
                >
                  {mood}
                </span>
              ))}
            </div>
            <div className="mt-2.5 space-y-1.5">
              <div className="h-2 w-5/6 rounded-full bg-muted" />
              <div className="h-2 w-2/3 rounded-full bg-muted/70" />
            </div>
          </div>
        </div>
      )

    case "wheel":
      return (
        <div
          aria-hidden="true"
          className="relative flex items-center gap-4 overflow-hidden rounded-xl border border-primary/25 bg-gradient-to-br from-[#FBF8F0] via-[#FFFFFF] to-[#F9ECC8]/60 p-3.5"
        >
          <svg
            viewBox="0 0 80 80"
            className="h-16 w-16 shrink-0"
            role="presentation"
          >
            <circle cx="40" cy="40" r="34" fill="none" stroke="#E5D4AA" strokeWidth="1" />
            <circle cx="40" cy="40" r="22" fill="none" stroke="#E5D4AA" strokeWidth="1" strokeDasharray="2 2" />
            <circle cx="40" cy="40" r="11" fill="none" stroke="#E5D4AA" strokeWidth="1" />
            <polygon
              points="40,10 61,21 68,42 54,60 40,66 20,57 16,38 25,22"
              fill="#F6D25C"
              fillOpacity="0.38"
              stroke="#B8902E"
              strokeWidth="1.8"
            />
            <circle cx="40" cy="10" r="2.5" fill="#7A5F0C" />
            <circle cx="68" cy="42" r="2.5" fill="#7A5F0C" />
            <circle cx="40" cy="66" r="2.5" fill="#7A5F0C" />
            <circle cx="16" cy="38" r="2.5" fill="#7A5F0C" />
          </svg>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Compass className="h-3.5 w-3.5 text-primary-strong" />
              8 áreas · 1 foco claro
            </p>
            <p className="text-[11px] leading-snug text-muted-foreground">
              Salud, calma, relaciones, propósito y más en un mapa visual evolutivo.
            </p>
          </div>
        </div>
      )

    case "community":
      return (
        <div
          aria-hidden="true"
          className="relative overflow-hidden rounded-xl border border-primary/25 bg-gradient-to-br from-[#FBF8F0] via-[#FFFFFF] to-[#F9ECC8]/60 p-3.5"
        >
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-border/30 bg-card p-2.5 shadow-2xs">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <MessageSquare className="h-3.5 w-3.5 text-primary-strong" />
                La Taberna
              </div>
              <p className="mt-1 text-[10px] leading-snug text-muted-foreground">
                Reflexiones, preguntas y testimonios reales.
              </p>
            </div>
            <div className="rounded-lg border border-border/30 bg-card p-2.5 shadow-2xs">
              <div className="flex items-center justify-between gap-1 text-xs font-semibold text-foreground">
                <span className="flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-primary-strong" />
                  Mentoría 1:1
                </span>
                {!hasFullAccess && <Lock className="h-3 w-3 text-muted-foreground" />}
              </div>
              <p className="mt-1 text-[10px] leading-snug text-muted-foreground">
                Agenda personalizada con Ainara.
              </p>
            </div>
          </div>
        </div>
      )

    case "assistant":
      return (
        <div
          aria-hidden="true"
          className="relative overflow-hidden rounded-xl border border-primary/25 bg-gradient-to-br from-[#FBF8F0] via-[#FFFFFF] to-[#F9ECC8]/60 p-3.5"
        >
          <div className="space-y-2">
            <div className="ml-auto w-4/5 rounded-xl rounded-tr-xs bg-primary px-3 py-1.5 text-[11px] font-medium text-primary-foreground shadow-2xs">
              ¿Cómo aplico esta clase hoy?
            </div>
            <div className="flex items-start gap-2">
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#FAF2E1] ring-1 ring-primary/30">
                <Bot className="h-3.5 w-3.5 text-primary-strong" />
              </div>
              <div className="flex-1 rounded-xl rounded-tl-xs border border-border/30 bg-card px-3 py-1.5 text-[11px] text-foreground shadow-2xs">
                <span className="flex items-center gap-1 font-semibold text-primary-strong">
                  <Sparkles className="h-3 w-3" />
                  Mitra IA
                </span>
                <span className="mt-0.5 block text-muted-foreground">
                  Te propongo 2 preguntas breves y un paso concreto…
                </span>
              </div>
            </div>
          </div>
        </div>
      )
  }
}
