"use client"

import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  GripVertical,
  MessageSquare,
  Settings,
  ShieldCheck,
  TrendingUp,
  Users,
  Video,
} from "lucide-react"
import type { AdminTourStepIcon } from "@/lib/onboarding"

interface AdminTourStepIllustrationProps {
  icon: AdminTourStepIcon
}

/**
 * Miniaturas visuales didácticas del panel de administración de Mitra.
 * Permiten identificar cada herramienta de gestión en un golpe de vista.
 */
export function AdminTourStepIllustration({
  icon,
}: AdminTourStepIllustrationProps) {
  switch (icon) {
    case "overview":
      return (
        <div
          aria-hidden="true"
          className="relative overflow-hidden rounded-xl border border-primary/25 bg-gradient-to-br from-[#FBF8F0] via-[#FFFFFF] to-[#F9ECC8]/60 p-3.5"
        >
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg border border-border/30 bg-card p-2.5 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Usuarios
                </span>
                <Users className="h-3.5 w-3.5 text-primary-strong" />
              </div>
              <p className="mt-1 text-base font-bold text-foreground">Activos</p>
            </div>
            <div className="rounded-lg border border-primary/40 bg-card p-2.5 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Avance
                </span>
                <TrendingUp className="h-3.5 w-3.5 text-success-strong" />
              </div>
              <p className="mt-1 text-base font-bold text-foreground">En vivo</p>
            </div>
            <div className="rounded-lg border border-border/30 bg-card p-2.5 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Cursos
                </span>
                <BookOpen className="h-3.5 w-3.5 text-primary-strong" />
              </div>
              <p className="mt-1 text-base font-bold text-foreground">Catálogo</p>
            </div>
          </div>
        </div>
      )

    case "content":
      return (
        <div
          aria-hidden="true"
          className="relative overflow-hidden rounded-xl border border-primary/25 bg-gradient-to-br from-[#FBF8F0] via-[#FFFFFF] to-[#F9ECC8]/60 p-3.5"
        >
          <div className="space-y-1.5 rounded-lg border border-border/30 bg-card p-2.5 shadow-2xs">
            {[
              { label: "Módulo 1 · Fundamentos", badge: "Publicada" },
              { label: "Lección 1.1 · Vídeo + Recursos", badge: "1ª gratis" },
              { label: "Quiz de integración", badge: "Evaluable" },
            ].map((row, idx) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-2 rounded-md bg-secondary/70 px-2.5 py-1.5 text-[11px]"
              >
                <span className="flex items-center gap-1.5 truncate font-medium text-foreground">
                  <GripVertical className="h-3 w-3 shrink-0 text-muted-foreground" />
                  {idx === 1 ? (
                    <Video className="h-3 w-3 shrink-0 text-primary-strong" />
                  ) : (
                    <BookOpen className="h-3 w-3 shrink-0 text-primary-strong" />
                  )}
                  <span className="truncate">{row.label}</span>
                </span>
                <span className="shrink-0 rounded-full bg-primary/20 px-2 py-0.5 text-[9px] font-bold text-primary-strong">
                  {row.badge}
                </span>
              </div>
            ))}
          </div>
        </div>
      )

    case "users":
      return (
        <div
          aria-hidden="true"
          className="relative overflow-hidden rounded-xl border border-primary/25 bg-gradient-to-br from-[#FBF8F0] via-[#FFFFFF] to-[#F9ECC8]/60 p-3.5"
        >
          <div className="space-y-2 rounded-lg border border-border/30 bg-card p-2.5 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/20 text-[10px] font-bold text-primary-strong">
                  AL
                </span>
                <div>
                  <p className="text-xs font-semibold text-foreground leading-none">
                    Cuenta de alumno
                  </p>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                    Rol · Estado · Acceso manual
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-[10px] font-semibold text-success-strong">
                <ShieldCheck className="h-3 w-3" />
                Activo
              </span>
            </div>
          </div>
        </div>
      )

    case "mentorship":
      return (
        <div
          aria-hidden="true"
          className="relative overflow-hidden rounded-xl border border-primary/25 bg-gradient-to-br from-[#FBF8F0] via-[#FFFFFF] to-[#F9ECC8]/60 p-3.5"
        >
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-border/30 bg-card p-2.5 shadow-2xs">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <CalendarDays className="h-3.5 w-3.5 text-primary-strong" />
                Agenda 1:1
              </div>
              <p className="mt-1 text-[10px] leading-snug text-muted-foreground">
                Franjas horarias, bloqueos y enlaces de sesión.
              </p>
            </div>
            <div className="rounded-lg border border-border/30 bg-card p-2.5 shadow-2xs">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Award className="h-3.5 w-3.5 text-primary-strong" />
                Certificados
              </div>
              <p className="mt-1 text-[10px] leading-snug text-muted-foreground">
                Emisión y descarga en PDF oficial.
              </p>
            </div>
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
                Moderación
              </div>
              <p className="mt-1 text-[10px] leading-snug text-muted-foreground">
                Comentarios de lecciones y testimonios en vídeo.
              </p>
            </div>
            <div className="rounded-lg border border-border/30 bg-card p-2.5 shadow-2xs">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Bell className="h-3.5 w-3.5 text-primary-strong" />
                Campañas
              </div>
              <p className="mt-1 text-[10px] leading-snug text-muted-foreground">
                Avisos segmentados sin duplicados.
              </p>
            </div>
          </div>
        </div>
      )

    case "settings":
      return (
        <div
          aria-hidden="true"
          className="relative overflow-hidden rounded-xl border border-primary/25 bg-gradient-to-br from-[#FBF8F0] via-[#FFFFFF] to-[#F9ECC8]/60 p-3.5"
        >
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border/30 bg-card p-2.5 shadow-2xs">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/20 text-primary-strong">
                <BarChart3 className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-foreground">
                  Métricas & Ajustes
                </p>
                <p className="text-[10px] text-muted-foreground">
                  Progreso real + mensaje de bienvenida en vivo
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-[10px] font-semibold text-success-strong">
              <Settings className="h-3 w-3" />
              <CheckCircle2 className="h-3 w-3" />
            </div>
          </div>
        </div>
      )
  }
}
