import type { Skill } from "../practice"
import type { Sample } from "./weeks"

export type ChallengeStatus = "planned" | "tried" | "difficult" | "skipped"
export type Challenge = {
  id: string
  day: string
  skill: Skill
  variant: number
  brief: boolean
  status: ChallengeStatus
  updated_at: string
}

export const outcomes: Record<ChallengeStatus, string> = {
  planned: "Por probar",
  tried: "Lo probé",
  difficult: "Me costó",
  skipped: "No hubo ocasión",
}

// Each pair starts with a small, independent action. The second sentence extends it.
const prompts: Record<Skill, [string, string][]> = {
  tiempo: [
    [
      "Antes de responder a un mensaje, haz una pausa.",
      "Decide cuándo puedes contestar y comunica ese plazo.",
    ],
    [
      "Mira tu agenda antes de aceptar una tarea.",
      "Si necesitas margen, propone una hora para confirmar.",
    ],
    [
      "Identifica una petición que puede esperar.",
      "Prueba a decir «Te lo confirmo mañana» si el plazo encaja.",
    ],
    ["Reserva cinco minutos para algo tuyo.", "Si surge otra tarea, decide qué vas a posponer."],
    [
      "Ante una invitación, fíjate en si quieres ir.",
      "Date un momento para elegir antes de responder.",
    ],
    [
      "Elige una hora para dejar de mirar mensajes.",
      "Si alguien espera respuesta, avisa de cuándo volverás.",
    ],
    [
      "Revisa un compromiso de mañana.",
      "Si necesitas cambiarlo, plantea una alternativa concreta.",
    ],
  ],
  pausa: [
    [
      "Al abrir una puerta, nota el contacto de tu mano.",
      "Antes de seguir, encuentra dos colores a tu alrededor.",
    ],
    ["Entre dos tareas, observa un objeto cercano.", "Busca tres detalles que no habías visto."],
    [
      "Al sentarte, nota el apoyo de la silla.",
      "Ajusta tu posición si te apetece y elige qué harás después.",
    ],
    ["Al beber algo, percibe su temperatura.", "Deja el vaso y escucha un sonido de tu entorno."],
    ["Antes de desbloquear el móvil, mira a lo lejos.", "Decide para qué quieres abrirlo ahora."],
    [
      "Mientras esperas, observa una forma a tu alrededor.",
      "Encuentra otra parecida y una diferente.",
    ],
    [
      "Al cerrar una tarea, aparta la vista un momento.",
      "Nombra algo que ya está hecho y algo que puede esperar.",
    ],
  ],
  apoyo: [
    [
      "Elige a alguien de confianza con quien te gustaría hablar.",
      "Pregúntale si le viene bien escucharte un rato.",
    ],
    [
      "Identifica una tarea para la que te vendría bien ayuda.",
      "Pide algo concreto dejando espacio para que la otra persona decida.",
    ],
    [
      "Aclara si hoy quieres ideas o compañía.",
      "Si hay ocasión, explica tu preferencia antes de empezar a hablar.",
    ],
    [
      "Piensa en una persona con quien darías un paseo.",
      "Si te apetece, proponle un momento que pueda cambiar.",
    ],
    [
      "Elige una forma cómoda de pedir compañía.",
      "Prueba a preguntar «¿Te viene bien hablar un momento?».",
    ],
    [
      "Recuerda un gesto de apoyo que te sirvió.",
      "Si quieres, agradece ese gesto y explica qué te ayudó.",
    ],
    [
      "Elige una conversación que quieras retomar.",
      "Propón un momento y pregunta si le encaja a la otra persona.",
    ],
  ],
  celebrar: [
    [
      "Al terminar algo, nombra una parte que hiciste bien.",
      "Detente un instante en el esfuerzo que te llevó.",
    ],
    [
      "Busca un detalle agradable en un lugar habitual.",
      "Si aparece, elige una palabra para recordarlo.",
    ],
    [
      "Al escuchar música, nota qué parte te gusta.",
      "Si te apetece, repite ese fragmento sin hacer otra tarea.",
    ],
    ["Recuerda algo pequeño que te facilitó el día.", "Piensa cómo podrías repetirlo esta semana."],
    ["Elige unos minutos para algo que disfrutas.", "Reserva un espacio para hacerlo sin prisas."],
    ["Observa un gesto amable si aparece hoy.", "Si te nace, dile a esa persona qué apreciaste."],
    [
      "Al cerrar el día, reconoce algo que quieras conservar.",
      "Anota una pista para volver a encontrarlo mañana.",
    ],
  ],
}
export function challengeText(plan: Pick<Challenge, "skill" | "variant" | "brief">) {
  const pair = prompts[plan.skill][plan.variant]
  return plan.brief ? pair[0] : pair.join(" ")
}
export function nextVariant(day: string, skill: Skill, history: Challenge[]) {
  const last = history.find((c) => c.skill === skill)
  return last ? (last.variant + 1) % 7 : new Date(day + "T00:00:00Z").getUTCDay()
}

export type Focus = { skill: Skill; reason: string }
export function chooseFocus(input: {
  override?: Skill
  today?: Challenge
  goal?: Skill
  need?: Focus
  intention?: Skill
  wheel?: Focus
}): Focus {
  if (input.override)
    return { skill: input.override, reason: "Elegiste esta habilidad para practicar ahora." }
  if (input.today) return { skill: input.today.skill, reason: "Es la habilidad de tu reto de hoy." }
  if (input.goal)
    return { skill: input.goal, reason: "Es la habilidad que elegiste en tu objetivo semanal." }
  if (input.need) return input.need
  if (input.intention)
    return { skill: input.intention, reason: "Es la habilidad de tu última intención." }
  if (input.wheel) return input.wheel
  return { skill: "pausa", reason: "Una pausa breve para empezar a observar lo que te rodea." }
}

// Both inputs are newest first, from the last 14 UTC days. A planned challenge isn't a result.
export function coachPace(skill: Skill, attempts: Sample[], history: Challenge[]) {
  const practices = attempts.filter((r) => r.payload.type === skill && r.payload.intention)
  const last = practices[0]?.payload
  const outcome = history.find((c) => c.skill === skill && c.status !== "planned")
  if (
    outcome?.status === "difficult" ||
    last?.review === "Me costó" ||
    last?.feedback === "No me sirvió"
  )
    return {
      brief: true,
      label: "Un paso pequeño",
      reason: "Marcaste que te costó o que no te sirvió. Hoy puedes ensayar solo la primera parte.",
    }
  if (outcome?.status === "skipped" || last?.review === "No se dio la ocasión")
    return {
      brief: true,
      label: "Otra oportunidad",
      reason: "La última vez faltó la ocasión. Prueba en una situación más sencilla.",
    }
  if (
    outcome?.status === "tried" ||
    last?.review === "Pude probarlo" ||
    new Set(practices.map((p) => p.created_at.slice(0, 10))).size >= 2
  )
    return {
      brief: false,
      label: "Con un obstáculo",
      reason:
        "Ya lo probaste o ensayaste en días distintos. Puedes explorar qué hacer si algo cambia.",
    }
  return {
    brief: true,
    label: "Ensayo breve",
    reason: "Empieza con una decisión sencilla. Puedes cambiar de ritmo cuando quieras.",
  }
}
