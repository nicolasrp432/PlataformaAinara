import type { Skill } from "./practice"

export const goalBySkill: Record<Skill, string> = {
  tiempo: "Poner límites",
  apoyo: "Pedir apoyo",
  pausa: "Hacer una pausa",
  celebrar: "Reconocer la alegría",
}
export type Pace = "breve" | "profundo"
export type Setting = "trabajo" | "vinculos" | "personal"
export const settings: Record<Setting, string> = {
  trabajo: "Trabajo o estudios",
  vinculos: "Mis relaciones",
  personal: "Mi día a día",
}
export const paces: Record<Pace, string> = {
  breve: "Solo la práctica",
  profundo: "Con aprendizaje y reto",
}

export function planFrom(payload?: Record<string, unknown>) {
  const skill = (Object.keys(goalBySkill) as Skill[]).find((k) => goalBySkill[k] === payload?.text)
  const setting: Setting =
    payload?.setting === "trabajo" || payload?.setting === "vinculos" ? payload.setting : "personal"
  const pace: Pace = payload?.pace === "profundo" ? "profundo" : "breve"
  return { skill, setting, pace }
}

export const rehearsal: Record<Skill, Record<Setting, string>> = {
  tiempo: {
    trabajo:
      "Te piden otra tarea antes de cerrar el día. Prueba «Déjame mirar mi carga y te digo mañana qué puedo asumir».",
    vinculos:
      "Te invitan a un plan y dudas. Prueba «Me gustaría pensarlo. ¿Te confirmo después de comer?».",
    personal:
      "Antes de aceptar un compromiso, mira tu agenda. Reserva cinco minutos para decidir si cabe en tu día.",
  },
  pausa: {
    trabajo:
      "Al terminar una reunión, busca tres objetos de un mismo color antes de abrir el correo.",
    vinculos:
      "Si una conversación se acelera, prueba «Dame un momento, quiero escucharte bien». Nota el apoyo de tus pies.",
    personal: "Al llegar a casa, deja las llaves y presta atención a un sonido de la habitación.",
  },
  apoyo: {
    trabajo:
      "Antes de pedir una solución, prueba «¿Tienes cinco minutos para escuchar lo que pasó hasta el final?».",
    vinculos:
      "Elige a alguien de confianza. Prueba «Hoy me ayudaría que me escucharas sin buscar soluciones».",
    personal:
      "Piensa a quién podrías llamar en un día difícil. Ensaya una petición breve que también permita decir que no.",
  },
  celebrar: {
    trabajo:
      "Antes de cerrar una tarea, nombra una pequeña decisión que te gustó y por qué fue importante.",
    vinculos:
      "Si alguien tuvo un gesto contigo, recuerda una imagen de ese momento. Puedes agradecérselo si te apetece.",
    personal:
      "Si hoy hubo algo agradable, detente un instante en el detalle que más recuerdas. Si no, deja pasar el ejercicio.",
  },
}

export const smallerStep: Record<Skill, string> = {
  tiempo: "Ensaya a solas una frase corta como «Lo miro y te aviso».",
  apoyo: "Piensa en una persona de confianza y practica «¿Tienes un momento?».",
  pausa: "Elige un objeto cercano y fíjate en su color durante un instante.",
  celebrar: "Recuerda un detalle agradable de hoy, si lo hubo. Basta con nombrarlo.",
}

type PathState = {
  attempts: number
  tried: number
  due: boolean
  pending: boolean
  lastReview?: string
  lastFeedback?: string
}
export function nextStep(state: PathState, pace: Pace) {
  if (state.due)
    return {
      kind: "review",
      label: "Contar cómo me fue",
      why: "Hay un ensayo anterior pendiente. Puedes contar qué ocurrió o dejarlo pasar.",
    } as const
  if (!state.attempts)
    return {
      kind: "practice",
      label: "Hacer mi primer ensayo",
      why: "Empieza con un ensayo breve. Puedes cambiar las palabras para que suenen a ti.",
    } as const
  if (state.pending)
    return {
      kind: "wait",
      label: "Ver mi ensayo",
      why: "Ya has ensayado. Si surge la ocasión, pruébalo a tu manera. Podrás revisarlo desde mañana.",
    } as const
  if (state.lastReview === "Me costó" || state.lastFeedback === "No me sirvió")
    return {
      kind: "practice",
      simplify: true,
      label: "Probar una versión más sencilla",
      why: "La última vez fue difícil. Elige un momento sin prisa y prueba solo el primer paso.",
    } as const
  if (state.lastReview === "No se dio la ocasión")
    return {
      kind: "practice",
      label: "Ensayar otra situación",
      why: "No se dio la ocasión. Prueba a cambiar de contexto o espera a que surja de forma natural.",
    } as const
  if (pace === "profundo" && state.tried > 0)
    return {
      kind: "challenge",
      label: "Probar un reto",
      why: "Ya lo has llevado a una situación real. Si te apetece, prueba con un desafío diferente.",
    } as const
  return {
    kind: "practice",
    label: "Volver a ensayar",
    why: "Puedes repetir la práctica o cambiar de situación. No hay fechas límite.",
  } as const
}

const keywords: Record<Skill, RegExp> = {
  tiempo: /\b(limites?|asertiv\w*|decir no|poner freno|priorizar)\b/,
  apoyo: /\b(apoyo|escucha\w*|comunicaci\w*|pedir ayuda|vinculos?)\b/,
  pausa: /\b(pausa\w*|presente|respira\w*|atencion plena|regulaci\w*|calma)\b/,
  celebrar: /\b(alegria|gratitud|agradecer|celebra\w*|disfrut\w*|saborear)\b/,
}
export type LessonOption = {
  title: string
  course: string
  courseId: string
  enrolled: boolean
  slug: string
  id: string
  seconds: number
  started: boolean
}
function matches(text: string, skill: Skill) {
  return keywords[skill].test(
    text
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
  )
}
export function chooseLesson(skill: Skill, options: LessonOption[]) {
  // Only previously authorized, published and incomplete candidates may reach this function.
  const ranked = options.map((item) => ({
    item,
    rank: matches(item.title, skill) ? 4 : matches(item.course, skill) ? 2 : 0,
  }))
  return (
    ranked
      .filter((x) => x.rank > 0)
      .sort(
        (a, b) =>
          b.rank - a.rank ||
          Number(b.item.started) - Number(a.item.started) ||
          a.item.seconds - b.item.seconds
      )[0]?.item ?? null
  )
}
