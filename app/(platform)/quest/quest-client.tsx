"use client"

import Link from "next/link"
import { motion } from "framer-motion"
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ListChecks,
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
import { QuestGarden } from "@/components/practice/garden"
import type { SkillProgress } from "@/lib/emotional/progress"
import { LIFE_AREAS } from "@/lib/life-wheel"
import { useUserStore } from "@/lib/store/user-store"
import type { QuestData } from "@/lib/data-access"

interface QuestClientProps {
  questData: QuestData
  progress: SkillProgress[] | null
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

export function QuestClient({ questData, progress }: QuestClientProps) {
  const { state: storeState } = useUserStore()

  // Usar el valor más reciente entre servidor y store cliente tras acciones recientes
  const xp = Math.max(questData.xp, storeState.xp)
  const level = Math.max(questData.level, storeState.level)
  const streakDays = Math.max(questData.streakDays, storeState.streakDays)

  const xpInLevel = xp % 500
  const xpNeeded = 500
  const progressPercent = Math.round((xpInLevel / xpNeeded) * 100)

  const focusArea = questData.latestWheel
    ? (LIFE_AREAS.find((a) => a.key === questData.latestWheel?.focus) ?? null)
    : null
  const review = questData.latestWheel ? new Date(questData.latestWheel.createdAt) : null
  if (review) review.setUTCDate(review.getUTCDate() + 14)
  const earned = (source: string) => {
    const points = questData.todayXp?.[source]
    return points ? `Hoy · +${points} XP` : "Hecho hoy"
  }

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
      doneLabel: earned("daily_reflection"),
      icon: PenLine,
      accent: "bg-amber-500/12 text-amber-800 dark:text-amber-300",
    },
    {
      id: "lesson",
      title: questData.activeFormation ? questData.activeFormation.title : "Tu clase de hoy",
      subtitle: questData.todayHasLesson
        ? "Completaste una lección hoy."
        : questData.activeFormation
          ? "Continúa tu formación activa con una lección."
          : "Elige un curso para comenzar.",
      href: questData.activeFormation
        ? `/learn/${questData.activeFormation.slug}/${questData.activeFormation.lessonId}`
        : "/library",
      cta: questData.activeFormation ? "Continuar" : "Explorar",
      xpLabel: "XP según la clase",
      done: questData.todayHasLesson,
      doneLabel: earned("lesson"),
      icon: GraduationCap,
      accent: "bg-sky-500/12 text-sky-800 dark:text-sky-300",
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
      doneLabel: earned("community_reflection"),
      icon: Users,
      accent: "bg-violet-500/12 text-violet-800 dark:text-violet-300",
    },
  ]

  const completedTodayCount = routineSteps.filter((step) => step.done).length
  const routinePercent = Math.round((completedTodayCount / routineSteps.length) * 100)

  // ── Logros reales derivados de la base de datos ────────────────────────
  const achievements = computeAchievements({
    ...questData,
    xp,
    level,
    streakDays,
  })
  const nextBadge = achievements.find((achievement) => !achievement.unlocked)
  const badgeAction =
    nextBadge?.id === "first_wheel"
      ? "/rueda-de-la-vida"
      : nextBadge?.id === "first_voice"
        ? "/taberna"
        : nextBadge?.id.includes("journal") || nextBadge?.id === "fire_streak"
          ? "/reflexion"
          : "/library"
  const unlockedCount = achievements.filter((a) => a.unlocked).length

  return (
    <div className="space-y-8 max-w-4xl mx-auto pb-14 relative [overflow-wrap:anywhere]">
      {/* ── CABECERA COMPACTA + PROGRESO REAL ─────────────────────────── */}
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 rounded-3xl border border-border/75 bg-card/85 p-5 sm:p-6 shadow-xs">
        <div className="space-y-2.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/12 text-primary-strong">
              <Trophy className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-normal tracking-tight text-foreground leading-tight">
                Rutina e insignias
              </h1>
              <p className="text-xs text-muted-foreground">La actividad diaria se registra en UTC.</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-background/80 px-3 py-1 text-xs font-medium text-foreground">
              <Flame className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
              {streakDays} {streakDays === 1 ? "día" : "días"} de racha de actividad
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-background/80 px-3 py-1 text-xs font-medium text-foreground">
              <Award className="h-3.5 w-3.5 text-primary-strong" aria-hidden="true" />
              {unlockedCount}/{achievements.length} insignias
            </span>
          </div>
        </div>

        {/* Anillo de nivel y XP */}
        <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-background/80 p-3.5 sm:px-4 shrink-0">
          <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-secondary/70 shrink-0">
            <div className="text-center">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Nivel
              </span>
              <span className="block text-lg font-bold leading-none text-foreground tabular-nums">
                {level}
              </span>
            </div>
            <svg className="absolute inset-0 h-16 w-16 -rotate-90" viewBox="0 0 32 32" aria-hidden="true">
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
                  strokeDashoffset: 2 * Math.PI * 14 * (1 - progressPercent / 100),
                }}
                transition={{ duration: 0.9, ease: "easeOut" }}
                strokeLinecap="round"
                className="text-primary"
              />
            </svg>
          </div>

          <div className="min-w-0 flex-1 space-y-1.5 sm:min-w-[140px]">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-semibold text-foreground tabular-nums">
                {xp.toLocaleString("es-ES")} XP
              </span>
              <span className="text-[11px] font-semibold text-primary-strong tabular-nums">
                {progressPercent}%
              </span>
            </div>
            <Progress
              aria-label="Progreso de nivel"
              value={progressPercent}
              className="h-1.5 bg-primary/15"
            />
            <p className="text-[11px] text-muted-foreground tabular-nums">
              Faltan {xpNeeded - xpInLevel} XP para nivel {level + 1}
            </p>
          </div>
        </div>
      </header>
      <QuestGarden progress={progress} />

      {/* ── PESTAÑAS: RUTINA DE HOY / INSIGNIAS ───────────────────────── */}
      <Tabs defaultValue="routine" className="space-y-6">
        <TabsList className="bg-muted/60 p-1 rounded-full h-auto w-full max-w-sm mx-auto flex">
          <TabsTrigger
            value="routine"
            className="rounded-full min-h-11 whitespace-normal px-1 py-2 flex-1 data-[state=active]:bg-background data-[state=active]:shadow-xs font-semibold text-xs sm:text-sm gap-1.5"
          >
            <ListChecks className="hidden sm:block w-4 h-4" aria-hidden="true" />
            Hoy ({completedTodayCount}/{routineSteps.length})
          </TabsTrigger>
          <TabsTrigger
            value="badges"
            className="rounded-full min-h-11 whitespace-normal px-1 py-2 flex-1 data-[state=active]:bg-background data-[state=active]:shadow-xs font-semibold text-xs sm:text-sm gap-1.5"
          >
            <Award className="hidden sm:block w-4 h-4" aria-hidden="true" />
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
            <div className="flex items-center gap-2.5 w-24 sm:w-48 shrink-0">
              <Progress aria-label="Rutina de hoy" value={routinePercent} className="h-2 bg-primary/15" />
              <span className="text-xs font-bold text-primary-strong tabular-nums">{routinePercent}%</span>
            </div>
          </div>

          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="show"
            className="grid gap-3.5 xl:grid-cols-3"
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
                        : "border-border/80 bg-card/90 hover:border-primary/45 hover:shadow-sm",
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={cn(
                            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105",
                            step.done ? "bg-success-solid text-white" : step.accent,
                          )}
                        >
                          {step.done ? (
                            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                          ) : (
                            <Icon className="h-5 w-5" aria-hidden="true" />
                          )}
                        </div>

                        <div className="min-w-0">
                          <h2 className="text-sm sm:text-base font-semibold text-foreground leading-snug break-words">
                            {step.title}
                          </h2>
                          <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                            {step.subtitle}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between flex-wrap gap-2 pt-2 border-t border-border/40">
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
          <section className="rounded-2xl border bg-card p-5">
            <h2 className="ainara-eyebrow">
              <PieChart size={16} aria-hidden /> SEGUIMIENTO
            </h2>
            <h3 className="font-display text-2xl">Rueda de la Vida{focusArea && ` · ${focusArea.label}`}</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              {review
                ? `Revisión recomendada el ${review.toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}. `
                : "Evalúa tus ocho áreas y elige una prioridad. Puedes revisar tu evolución cada dos semanas. "}
              {questData.todayXp?.life_wheel ? earned("life_wheel") : ""}
            </p>
            <Link
              href="/rueda-de-la-vida"
              className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary-strong"
            >
              {review ? "Revisar mi rueda" : "Empezar"} <ArrowRight size={16} aria-hidden />
            </Link>
          </section>
        </TabsContent>

        {/* ── TAB 2: INSIGNIAS REALES ────────────────────────────────── */}
        <TabsContent value="badges" className="space-y-5 outline-none focus:ring-0">
          {nextBadge && (
            <Link
              href={badgeAction}
              className="block rounded-2xl border border-primary/40 bg-primary/10 p-5 hover:bg-secondary"
            >
              <p className="ainara-eyebrow">SIGUIENTE INSIGNIA</p>
              <h2 className="font-display text-2xl">{nextBadge.title}</h2>
              <p className="mt-1 text-sm">{nextBadge.requirement}</p>
              <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-primary-strong">
                Ir a{" "}
                {
                  {
                    "/library": "Cursos",
                    "/reflexion": "Diario",
                    "/taberna": "Comunidad",
                    "/rueda-de-la-vida": "Rueda de la Vida",
                  }[badgeAction]
                }
                <ArrowRight size={16} aria-hidden />
              </p>
            </Link>
          )}
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="show"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {achievements.map((ach) => (
              <motion.div key={ach.id} variants={itemVariants} whileHover={{ y: -3 }}>
                <AchievementCard achievement={ach} />
              </motion.div>
            ))}
          </motion.div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
