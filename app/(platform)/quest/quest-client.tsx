"use client"

import Image from "next/image"
import Link from "next/link"
import { ArrowRight, Check, PieChart } from "lucide-react"
import { LevelRing, levelProgress } from "@/components/ui/level-ring"
import { StreakPlant, streakGoal } from "@/components/ui/streak-plant"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { WeekColumns } from "@/components/ui/week-columns"
import { cn } from "@/lib/utils"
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
  weeklyXp: number[] | null
}

export function QuestClient({ questData, progress, weeklyXp }: QuestClientProps) {
  const { state: storeState } = useUserStore()

  // Usar el valor más reciente entre servidor y store cliente tras acciones recientes
  const xp = Math.max(questData.xp, storeState.xp)
  const level = Math.max(questData.level, storeState.level)
  const streakDays = Math.max(questData.streakDays, storeState.streakDays)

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
      art: 7,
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
      art: 6,
    },
    {
      id: "community",
      title: "Comunidad",
      subtitle: questData.todayHasCommunityPost
        ? "Ya compartiste hoy en Círculos."
        : "Comparte una idea, pregunta o gratitud en Círculos.",
      href: "/taberna",
      cta: questData.todayHasCommunityPost ? "Entrar" : "Participar",
      xpLabel: "+20 XP",
      done: questData.todayHasCommunityPost,
      doneLabel: earned("community_reflection"),
      art: 10,
    },
  ]

  const completedTodayCount = routineSteps.filter((step) => step.done).length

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

  const weekTotal = weeklyXp?.reduce((sum, value) => sum + value, 0) ?? 0
  const tab =
    "min-h-11 rounded-none border-b-2 border-transparent bg-transparent px-0 text-base font-medium text-muted-foreground shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-forest data-[state=active]:shadow-none"

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-14 text-forest [overflow-wrap:anywhere] sm:space-y-6">
      <header>
        <h1 className="font-display text-4xl font-medium leading-[1.05] tracking-tight sm:text-5xl">
          Rutina e insignias
        </h1>
        <p className="mt-2 text-muted-foreground">Lo que llevas hecho y lo que tienes a mano.</p>
      </header>

      <div className="grid gap-4 md:grid-cols-2 sm:gap-5">
        <section className="ainara-panel flex flex-col" aria-labelledby="quest-level">
          <h2 id="quest-level" className="font-display text-2xl font-medium">Tu nivel</h2>
          <div className="my-4 flex items-center gap-5">
            <LevelRing level={level} xp={xp} />
            <p className="text-muted-foreground">
              <strong className="block font-display text-3xl font-medium text-forest">{xp.toLocaleString("es-ES")} XP</strong>
              Faltan {levelProgress(xp).left} para el nivel {level + 1}.
            </p>
          </div>
          <div className="mt-auto flex items-center gap-4 border-t border-hairline pt-4">
            <StreakPlant days={streakDays} className="size-14" />
            <p className="text-sm text-muted-foreground">
              <strong className="block font-display text-lg font-medium text-forest">
                {streakDays ? `${streakDays} ${streakDays === 1 ? "día activo" : "días activos"}` : "Sin racha todavía"}
              </strong>
              {streakDays ? `Próxima meta: ${streakGoal(streakDays).goal} días.` : "Una actividad al día la hace crecer."}
            </p>
          </div>
        </section>
        <section className="ainara-panel flex flex-col" aria-labelledby="quest-week">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="quest-week" className="font-display text-2xl font-medium">Tu semana</h2>
            {weeklyXp && <span className="text-sm text-muted-foreground">{weekTotal} XP</span>}
          </div>
          <div className="mt-auto pt-6">
            {!weeklyXp ? (
              <p role="status" className="text-muted-foreground">No se pudo cargar tu semana.</p>
            ) : (
              <WeekColumns values={weeklyXp} unit="XP" today={(new Date().getUTCDay() + 6) % 7} />
            )}
          </div>
        </section>
      </div>

      <Tabs defaultValue="routine">
        <TabsList aria-label="Secciones" className="mb-5 flex h-auto w-full justify-start gap-6 overflow-x-auto rounded-none border-b border-hairline bg-transparent p-0">
          <TabsTrigger value="routine" className={tab}>Hoy · {completedTodayCount}/{routineSteps.length}</TabsTrigger>
          <TabsTrigger value="badges" className={tab}>Insignias · {unlockedCount}/{achievements.length}</TabsTrigger>
          <TabsTrigger value="garden" className={tab}>Mi jardín</TabsTrigger>
        </TabsList>

        <TabsContent value="routine" className="mt-0">
          <ul className="ainara-panel !p-2 sm:!p-3">
            {routineSteps.map((step) => (
              <li key={step.id}>
                <Link href={step.href} className="group flex items-center gap-4 rounded-xl p-3 transition-colors hover:bg-secondary sm:p-4">
                  <span className={cn("grid size-14 shrink-0 place-items-center rounded-full", step.done ? "bg-[#DDEFE0]" : "bg-secondary")}>
                    {step.done ? <Check className="size-6 text-success-strong" strokeWidth={2.4} aria-label="Hecho" /> : <Image unoptimized src={`/mitra/${step.art}.webp`} alt="" width={48} height={48} className="size-11 object-contain mix-blend-multiply" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="block font-semibold leading-snug">{step.title}</strong>
                    <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">{step.subtitle}</span>
                    <span className={cn("mt-1 block text-xs font-semibold", step.done ? "text-success-strong" : "text-primary-strong")}>{step.done ? step.doneLabel : step.xpLabel}</span>
                  </span>
                  <span className="hidden shrink-0 text-sm font-semibold sm:block">{step.cta}</span>
                  <ArrowRight size={17} aria-hidden className="shrink-0 text-muted-foreground motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
                </Link>
              </li>
            ))}
            <li>
              <Link href="/rueda-de-la-vida" className="group flex items-center gap-4 rounded-xl p-3 transition-colors hover:bg-secondary sm:p-4">
                <span className="grid size-14 shrink-0 place-items-center rounded-full bg-secondary"><PieChart className="size-6" strokeWidth={1.7} aria-hidden /></span>
                <span className="min-w-0 flex-1">
                  <strong className="block font-semibold leading-snug">Rueda de la vida{focusArea && ` · ${focusArea.label}`}</strong>
                  <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">
                    {review
                      ? `Conviene revisarla el ${review.toLocaleDateString("es-ES", { day: "numeric", month: "long", timeZone: "UTC" })}.`
                      : "Puntúa ocho áreas y elige una prioridad."}
                    {questData.todayXp?.life_wheel ? ` ${earned("life_wheel")}` : ""}
                  </span>
                </span>
                <span className="hidden shrink-0 text-sm font-semibold sm:block">{review ? "Revisar" : "Empezar"}</span>
                <ArrowRight size={17} aria-hidden className="shrink-0 text-muted-foreground motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
              </Link>
            </li>
          </ul>
          <p className="mt-3 text-sm text-muted-foreground">El día empieza a las 00:00 UTC.</p>
        </TabsContent>

        <TabsContent value="badges" className="mt-0 space-y-5">
          {nextBadge && (
            <Link href={badgeAction} className="group flex items-center gap-4 rounded-xl bg-[#FFF6DF] p-5 transition-colors hover:bg-[#FFEFC4] sm:p-6">
              <span className="grid size-14 shrink-0 place-items-center rounded-full border-2 border-dashed border-primary bg-card text-primary-strong"><nextBadge.icon className="size-6" aria-hidden /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm text-muted-foreground">Tu siguiente insignia</span>
                <strong className="block font-display text-xl font-medium">{nextBadge.title}</strong>
                <span className="block text-sm">{nextBadge.requirement}</span>
              </span>
              <ArrowRight size={18} aria-hidden className="shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
            </Link>
          )}
          <ul className="ainara-panel grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 lg:grid-cols-4">
            {achievements.map((ach) => (
              <li key={ach.id}><AchievementCard achievement={ach} /></li>
            ))}
          </ul>
        </TabsContent>

        <TabsContent value="garden" className="mt-0">
          <QuestGarden progress={progress} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
