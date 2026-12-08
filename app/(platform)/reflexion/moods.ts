import {
  Annoyed,
  Frown,
  Laugh,
  Meh,
  Smile,
  type LucideIcon,
} from "lucide-react"

export interface Mood {
  id: string
  label: string
  icon: LucideIcon
  description: string
  question: string
}

/**
 * Los 5 estados válidos del CHECK de `daily_reflections.mood`.
 * Se mantienen los mismos IDs en base de datos para 100 % de compatibilidad,
 * representados con iconos de caritas amigables y cercanos.
 */
export const MOODS: Mood[] = [
  {
    id: "radiante",
    label: "Genial",
    icon: Laugh,
    description: "Con alegría y energía",
    question: "¿Qué te ha hecho sentir así hoy?",
  },
  {
    id: "en_calma",
    label: "Bien",
    icon: Smile,
    description: "En paz y a gusto",
    question: "¿Qué te ayuda a mantener esta calma?",
  },
  {
    id: "neutral",
    label: "Normal",
    icon: Meh,
    description: "Tranquilo, sin más",
    question: "¿Qué pequeña cosa mejoraría tu día hoy?",
  },
  {
    id: "nublado",
    label: "Bajón",
    icon: Frown,
    description: "Cansancio o tristeza",
    question: "¿Qué necesitas soltar o pedir hoy para cuidarte?",
  },
  {
    id: "tormenta",
    label: "Agobio",
    icon: Annoyed,
    description: "Tensión o saturación",
    question: "¿Cuál es el único paso pequeño que sí puedes dar ahora?",
  },
]

export const MOOD_ICONS: Record<string, LucideIcon> = Object.fromEntries(
  MOODS.map((m) => [m.id, m.icon])
)

export const MOOD_LABELS: Record<string, string> = Object.fromEntries(
  MOODS.map((m) => [m.id, m.label])
)

/** Color suave y legible de cada estado de ánimo (caritas). */
export const MOOD_TONES: Record<string, string> = {
  radiante: "bg-amber-100/90 text-amber-900 border-amber-300/70",
  en_calma: "bg-emerald-100/90 text-emerald-900 border-emerald-300/70",
  neutral: "bg-stone-100 text-stone-800 border-stone-300/70",
  nublado: "bg-sky-100/90 text-sky-900 border-sky-300/70",
  tormenta: "bg-rose-100/90 text-rose-900 border-rose-300/70",
}
