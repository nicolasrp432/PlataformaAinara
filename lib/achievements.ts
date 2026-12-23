import type { LucideIcon } from "lucide-react"
import {
  BookOpen,
  CalendarCheck,
  Compass,
  Crown,
  GraduationCap,
  Map,
  MessageSquare,
  PenLine,
  PieChart,
  Sprout,
  Star,
  TrendingUp,
} from "lucide-react"

/**
 * Fuente única de verdad de los logros de la plataforma.
 * Los logros se derivan en tiempo de render de las estadísticas reales del
 * perfil (getQuestData) — sin datos estáticos ni persistencia duplicada.
 */

export interface QuestStats {
  level: number
  xp: number
  /** Días distintos con práctica, seguidos o no. */
  practiceDays: number
  lessonsCount: number
  reflectionsCount: number
  enrollmentsCount: number
  dailyReflectionsCount?: number
  lifeWheelCount?: number
}

/** Niveles de logro en un solo tono dorado (intensidad creciente). */
export type AchievementTier = "inicio" | "camino" | "cumbre"

export const TIER_LABELS: Record<AchievementTier, string> = {
  inicio: "Inicio",
  camino: "Camino",
  cumbre: "Cumbre",
}

export interface AchievementDef {
  id: string
  title: string
  description: string
  icon: LucideIcon
  tier: AchievementTier
  isUnlocked: (s: QuestStats) => boolean
  requirementLabel: (s: QuestStats) => string
}

export interface ComputedAchievement extends AchievementDef {
  unlocked: boolean
  requirement: string
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: "awakening",
    title: "Primer Paso",
    description: "Comenzaste tu recorrido en Mitra.",
    icon: Compass,
    tier: "inicio",
    isUnlocked: () => true,
    requirementLabel: () => "Unirse a la plataforma",
  },
  {
    id: "first_journal",
    title: "Primera Página",
    description: "Registraste tu primer día en el Diario.",
    icon: PenLine,
    tier: "inicio",
    isUnlocked: (s) => (s.dailyReflectionsCount ?? 0) >= 1,
    requirementLabel: () => "Escribir 1 entrada en tu Diario",
  },
  {
    id: "first_wheel",
    title: "Mapa Vital",
    description: "Completaste tu primera Rueda de la Vida.",
    icon: PieChart,
    tier: "inicio",
    isUnlocked: (s) => (s.lifeWheelCount ?? 0) >= 1,
    requirementLabel: () => "Guardar 1 Rueda de la Vida",
  },
  {
    id: "first_lesson",
    title: "Primera Clase",
    description: "Completaste tu primera lección.",
    icon: GraduationCap,
    tier: "inicio",
    isUnlocked: (s) => s.lessonsCount >= 1,
    requirementLabel: () => "Completar 1 lección",
  },
  {
    id: "first_voice",
    title: "Voz en La Taberna",
    description: "Compartiste tu primera publicación en Comunidad.",
    icon: MessageSquare,
    tier: "inicio",
    isUnlocked: (s) => s.reflectionsCount >= 1,
    requirementLabel: () => "Publicar 1 vez en Comunidad",
  },
  {
    id: "explorer",
    title: "Curiosidad Activa",
    description: "Te inscribiste en al menos 2 formaciones.",
    icon: Map,
    tier: "inicio",
    isUnlocked: (s) => s.enrollmentsCount >= 2,
    requirementLabel: (s) => `2 formaciones (${s.enrollmentsCount}/2)`,
  },
  {
    id: "journal_habit",
    title: "Hábito de Diario",
    description: "Llevas 7 días registrados en tu Diario.",
    icon: CalendarCheck,
    tier: "camino",
    isUnlocked: (s) => (s.dailyReflectionsCount ?? 0) >= 7,
    requirementLabel: (s) => `7 entradas en Diario (${s.dailyReflectionsCount ?? 0}/7)`,
  },
  {
    id: "apprentice",
    title: "Práctica Constante",
    description: "Completaste 5 lecciones.",
    icon: BookOpen,
    tier: "camino",
    isUnlocked: (s) => s.lessonsCount >= 5,
    requirementLabel: (s) => `5 lecciones (${s.lessonsCount}/5)`,
  },
  {
    id: "practice_days",
    title: "Siete Días de Práctica",
    description: "Practicaste siete días, a tu ritmo.",
    icon: Sprout,
    tier: "camino",
    isUnlocked: (s) => s.practiceDays >= 7,
    requirementLabel: (s) => `7 días de práctica (${s.practiceDays}/7)`,
  },
  {
    id: "collector",
    title: "Mil Puntos",
    description: "Alcanzaste los 1.000 XP acumulados.",
    icon: Star,
    tier: "camino",
    isUnlocked: (s) => s.xp >= 1000,
    requirementLabel: (s) => `1.000 XP (${s.xp} XP)`,
  },
  {
    id: "level5",
    title: "Nivel 5",
    description: "Consolidaste tu proceso hasta el nivel 5.",
    icon: TrendingUp,
    tier: "cumbre",
    isUnlocked: (s) => s.level >= 5,
    requirementLabel: (s) => `Nivel 5 (Actual: ${s.level})`,
  },
  {
    id: "legend",
    title: "Nivel 10",
    description: "Maestría y constancia sostenida en Mitra.",
    icon: Crown,
    tier: "cumbre",
    isUnlocked: (s) => s.level >= 10,
    requirementLabel: (s) => `Nivel 10 (Actual: ${s.level})`,
  },
]

export function computeAchievements(stats: QuestStats): ComputedAchievement[] {
  return ACHIEVEMENTS.map((a) => ({
    ...a,
    unlocked: a.isUnlocked(stats),
    requirement: a.requirementLabel(stats),
  }))
}
