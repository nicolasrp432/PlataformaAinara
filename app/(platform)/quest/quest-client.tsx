"use client"

import Link from "next/link"
import { motion } from "framer-motion"
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Compass,
  Flame,
  GraduationCap,
  PenLine,
  PieChart,
  Trophy,
  Users,
} from "lucide-react"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"
import { SPRING_UI } from "@/lib/motion"
import { computeAchievements } from "@/lib/achievements"
import { AchievementCard } from "@/components/achievements/achievement-badge"
import { LIFE_AREAS } from "@/lib/life-wheel"
import { useUserStore } from "@/lib/store/user-store"
import type { QuestData } from "@/lib/data-access"

interface QuestClientProps {
  questData: QuestData
}

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.06 },
  },
}

const itemVariants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: SPRING_UI },
}

function getDaysSince(isoDate: string): number {
  const diffMs = Date.now() - new Date(isoDate).getTime()
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)))
}

export function QuestClient({ questData }: QuestClientProps) {
  const { state: storeState } = useUserStore()

  // Usar el valor más reciente entre servidor y store cliente tras acciones recientes
  const xp = Math.max(questData.xp, storeState.xp)
  const level = Math.max(questData.level, storeState.level)
  const streakDays = Math.max(questData.streakDays, storeState.streakDays)

  const xpInLevel = xp % 500
  const xpNeeded = 500
  const progressPercent = Math.round((xpInLevel / xpNeeded) * 100)

  const focusArea = questData.latestWheel
    ? LIFE_AREAS.find((a) => a.key === questData.latestWheel?.focus) ?? null
    : null
  const wheelDaysAgo = questData.latestWheel
    ? getDaysSince(questData.latestWheel.createdAt)
    : null
  const wheelUpToDate = wheelDaysAgo !== null && wheelDaysAgo <= 14

  // ── Rutina diaria real adaptada a este usuario ─────────────────────────
  const routineSteps = [
    {
      id: "journal",
      title: "Diario de hoy",
      subtitle: questData.todayHasJournal
        ? "Día registrado. Puedes editarlo cuando quieras."
        : "Elige tu ánimo y anota tu prioridad del día.",
      href: "/reflexion",
      cta: questData.todayHasJournal ? "Ver diario" : "Escribir",
      xpLabel: "+25 XP",
      done: questData.todayHasJournal,
      doneLabel: "Hecho hoy",
      icon: PenLine,
      accent: "bg-amber-500/12 text-amber-800 dark:text-amber-300",
    },
    {
      id: "lesson",
      title: questData.activeFormation
        ? questData.activeFormation.title
        : "Tu clase de hoy",
      subtitle: questData.todayHasLesson
        ? "Completaste una lección hoy."
        : questData.activeFormation
          ? "Continúa tu formación activa con una lección."
          : "Explora la Biblioteca y elige tu próxima formación.",
      href: questData.activeFormation
        ? `/formations/${questData.activeFormation.slug}`
        : "/library",
      cta: questData.activeFormation ? "Continuar" : "Explorar",
      xpLabel: "+50 XP",
      done: questData.todayHasLesson,
      doneLabel: "Hecho hoy",
      icon: GraduationCap,
      accent: "bg-sky-500/12 text-sky-800 dark:text-sky-300",
    },
    {
      id: "wheel",
      title: focusArea ? `Foco: ${focusArea.label}` : "Tu Rueda de la Vida",
      subtitle: questData.latestWheel?.intention
        ? questData.latestWheel.intention
        : questData.latestWheel
          ? "Revisa cómo evoluciona tu equilibrio vital."
          : "Evalúa tus 8 áreas y define tu foco actual.",
      href: "/rueda-de-la-vida",
      cta: questData.latestWheel ? "Revisar" : "Empezar",
      xpLabel: "+30 XP",
      done: wheelUpToDate,
      doneLabel:
        wheelDaysAgo === 0
          ? "Actualizada hoy"
          : `Al día · hace ${wheelDaysAgo}d`,
      icon: PieChart,
      accent: "bg-emerald-500/12 text-emerald-800 dark:text-emerald-300",
    },
    {
      id: "community",
      title: "Comunidad",
      subtitle: questData.todayHasCommunityPost
        ? "Ya compartiste hoy en La Taberna."
        : "Comparte una idea, pregunta o gratitud en La Taberna.",
      href: "/taberna",
      cta: questData.todayHasCommunityPost ? "Entrar" : "Participar",
      xpLabel: "+20 XP",
      done: questData.todayHasCommunityPost,
      doneLabel: "Hecho hoy",
      icon: Users,
      accent: "bg-violet-500/12 text-violet-800 dark:text-violet-300",
    },
  ]

  const completedTodayCount = routineSteps.filter((step) => step.done).length
  const routinePercent = Math.round(
    (completedTodayCount / routineSteps.length) * 100
  )

  // ── Logros reales derivados de la base de datos ────────────────────────
  const achievements = computeAchievements({
    ...questData,
    xp,
    level,
    streakDays,
  })
  const unlockedCount = achievements.filter((a) => a.unlocked).length

  return (
    <div className="space-y-8 max-w-4xl mx-auto pb-14 relative overflow-x-clip">
      {/* ── CABECERA COMPACTA + PROGRESO REAL ─────────────────────────── */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-5 rounded-3xl border border-border/75 bg-card/85 p-5 sm:p-6 shadow-xs">
        <div className="space-y-2.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/12 text-primary-strong">
              <Trophy className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-normal tracking-tight text-foreground leading-tight">
                Tu rutina y logros
              </h1>
              <p className="text-xs text-muted-foreground">
                Pasos reales adaptados a tu momento actual.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-background/80 px-3 py-1 text-xs font-medium text-foreground">
              <Flame className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
              {streakDays} {streakDays === 1 ? "día" : "días"} de racha
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-background/80 px-3 py-1 text-xs font-medium text-foreground">
              <Award className="h-3.5 w-3.5 text-primary-strong" aria-hidden="true" />
              {unlockedCount}/{achievements.length} insignias
            </span>
          </div>
        </div>

        {/* Anillo de nivel y XP */}
        <div className="flex items-center gap-4 rounded-2xl border border-border/60 bg-background/80 p-3.5 sm:px-4 shrink-0">
          <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-secondary/70 shrink-0">
            <div className="text-center">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Nivel
              </span>
              <span className="block text-lg font-bold leading-none text-foreground tabular-nums">
                {level}
              </span>
            </div>
            <svg
              className="absolute inset-0 h-16 w-16 -rotate-90"
              viewBox="0 0 32 32"
              aria-hidden="true"
            >
              <circle
                cx="16"
                cy="16"
                r="14"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                className="text-primary/15"
              />
              <motion.circle
                cx="16"
                cy="16"
                r="14"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeDasharray={`${2 * Math.PI * 14}`}
                initial={{ strokeDashoffset: 2 * Math.PI * 14 }}
                animate={{
                  strokeDashoffset:
                    2 * Math.PI * 14 * (1 - progressPercent / 100),
                }}
                transition={{ duration: 0.9, ease: "easeOut" }}
                strokeLinecap="round"
                className="text-primary"
              />
            </svg>
          </div>

          <div className="min-w-[140px] space-y-1.5">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-semibold text-foreground tabular-nums">
                {xp.toLocaleString("es-ES")} XP
              </span>
              <span className="text-[11px] font-semibold text-primary-strong tabular-nums">
                {progressPercent}%
              </span>
            </div>
            <Progress value={progressPercent} className="h-1.5 bg-primary/15" />
            <p className="text-[11px] text-muted-foreground tabular-nums">
              Faltan {xpNeeded - xpInLevel} XP para nivel {level + 1}
            </p>
          </div>
        </div>
      </header>

      {/* ── PESTAÑAS: RUTINA DE HOY / INSIGNIAS ───────────────────────── */}
      <Tabs defaultValue="routine" className="space-y-6">
        <TabsList className="bg-muted/60 p-1 rounded-full h-auto w-full max-w-sm mx-auto flex">
          <TabsTrigger
            value="routine"
            className="rounded-full py-2 flex-1 data-[state=active]:bg-background data-[state=active]:shadow-xs font-semibold text-xs sm:text-sm gap-1.5"
          >
            <Compass className="w-4 h-4" aria-hidden="true" />
            Rutina hoy ({completedTodayCount}/{routineSteps.length})
          </TabsTrigger>
          <TabsTrigger
            value="badges"
            className="rounded-full py-2 flex-1 data-[state=active]:bg-background data-[state=active]:shadow-xs font-semibold text-xs sm:text-sm gap-1.5"
          >
            <Award className="w-4 h-4" aria-hidden="true" />
            Insignias ({unlockedCount}/{achievements.length})
          </TabsTrigger>
        </TabsList>

        {/* ── TAB 1: RUTINA ADAPTADA ─────────────────────────────────── */}
        <TabsContent value="routine" className="space-y-4 outline-none focus:ring-0">
          <div className="rounded-2xl border border-border/70 bg-card/75 px-4 py-3 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-foreground">
                {completedTodayCount === routineSteps.length
                  ? "Rutina completada hoy"
                  : `${completedTodayCount} de ${routineSteps.length} hábitos completados`}
              </p>
            </div>
            <div className="flex items-center gap-2.5 w-36 sm:w-48 shrink-0">
              <Progress value={routinePercent} className="h-2 bg-primary/15" />
              <span className="text-xs font-bold text-primary-strong tabular-nums">
                {routinePercent}%
              </span>
            </div>
          </div>

          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="show"
            className="grid gap-3.5 sm:grid-cols-2"
          >
            {routineSteps.map((step) => {
              const Icon = step.icon
              return (
                <motion.div key={step.id} variants={itemVariants}>
                  <Link
                    href={step.href}
                    className={cn(
                      "group flex h-full flex-col justify-between gap-4 rounded-2xl border p-4 sm:p-5 transition-all duration-200",
                      step.done
                        ? "border-success/35 bg-success-soft/20 hover:border-success/55"
                        : "border-border/80 bg-card/90 hover:border-primary/45 hover:shadow-sm"
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={cn(
                            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105",
                            step.done
                              ? "bg-success-solid text-white"
                              : step.accent
                          )}
                        >
                          {step.done ? (
                            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                          ) : (
                            <Icon className="h-5 w-5" aria-hidden="true" />
                          )}
                        </div>

                        <div className="min-w-0">
                          <h2 className="text-sm sm:text-base font-semibold text-foreground leading-snug line-clamp-1">
                            {step.title}
                          </h2>
                          <p className="mt-1 text-xs text-muted-foreground leading-relaxed line-clamp-2">
                            {step.subtitle}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/40">
                      {step.done ? (
                        <Badge
                          variant="secondary"
                          className="rounded-full bg-success-soft text-success-strong border-none px-2.5 py-0.5 text-[11px] font-semibold"
                        >
                          {step.doneLabel}
                        </Badge>
                      ) : (
                        <Badge
                          variant="secondary"
                          className="rounded-full bg-primary/12 text-primary-strong border-none px-2.5 py-0.5 text-[11px] font-semibold"
                        >
                          {step.xpLabel}
                        </Badge>
                      )}

                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary-strong group-hover:translate-x-0.5 transition-transform">
                        {step.cta}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                </motion.div>
              )
            })}
          </motion.div>
        </TabsContent>

        {/* ── TAB 2: INSIGNIAS REALES ────────────────────────────────── */}
        <TabsContent value="badges" className="outline-none focus:ring-0">
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="show"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {achievements.map((ach) => (
              <motion.div
                key={ach.id}
                variants={itemVariants}
                whileHover={{ y: -3 }}
              >
                <AchievementCard achievement={ach} />
              </motion.div>
            ))}
          </motion.div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
