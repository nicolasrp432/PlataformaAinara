import type { Skill } from "@/lib/practice"

export const SUPPORT_KINDS = ["listen", "ideas", "experience"] as const
export type SupportKind = typeof SUPPORT_KINDS[number]

export const SUPPORT_OPTIONS = {
  listen: {
    label: "Solo escucha",
    guide: "Ha pedido escucha. Reconoce lo que leíste y deja espacio, sin dar consejos.",
    example: "Te leo. Gracias por contarlo.",
  },
  ideas: {
    label: "Busco ideas",
    guide: "Ha pedido ideas. Ofrece una opción concreta y deja que decida si le sirve.",
    example: "¿Te serviría probar…?",
  },
  experience: {
    label: "Experiencias similares",
    guide: "Habla desde tu experiencia sin dar por hecho que la otra persona siente lo mismo.",
    example: "Cuando viví algo parecido, a mí me ayudó…",
  },
}

export const REPORT_REASONS = ["advice", "harassment", "privacy", "danger", "other"] as const
export type ReportReason = typeof REPORT_REASONS[number]

export const REPORT_LABELS: Record<ReportReason, string> = {
  advice: "Consejos sin permiso o diagnósticos",
  harassment: "Acoso o insultos",
  privacy: "Información personal expuesta",
  danger: "Posible riesgo para alguien",
  other: "Otro motivo",
}

export const circleURL = (skill?: Skill) => skill ? `/taberna?habilidad=${skill}` : "/taberna"

export const circlePrompts: Record<Skill, { question: string; starter: string }> = {
  tiempo: {
    question: "¿Qué frase te da espacio antes de decir que sí?",
    starter: "Cuando me piden algo de improviso, quiero probar a decir…",
  },
  pausa: {
    question: "¿Qué señal te indica que necesitas parar?",
    starter: "Noté que iba demasiado deprisa cuando… Para volver al presente probé…",
  },
  apoyo: {
    question: "¿Cómo pedirías unos minutos de escucha?",
    starter: "Me cuesta pedir compañía cuando… Una forma de empezar sería…",
  },
  celebrar: {
    question: "¿Qué pequeño momento de hoy te gustaría recordar?",
    starter: "Hoy disfruté de… El detalle que quiero guardar es…",
  },
}
