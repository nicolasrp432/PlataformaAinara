import type { wheelSteps, wheelGoalHref } from "../wheel-steps"
import type { LIFE_AREAS, LifeAreaKey } from "../life-wheel"
import type { Skill, isPracticeDue, skills } from "../practice"
import type { smallerStep } from "../itinerary"
import type { Sample } from "./weeks"
import { dayStart, localDay, shiftDay } from "../local-day.ts"
import type { compareMoments } from "./patterns"
import type { compareTraits } from "./traits"
import type { exercises, MapSection } from "../../components/profile/map-content"

type Week = { practice: Sample[]; moment: Sample[]; map: Sample[] }
export type GuidanceGoal = { skill: Skill; area: LifeAreaKey; target: number; startedAt: string }
export type GuidanceInput = {
  current: Week
  previous: Week
  goal: GuidanceGoal | null
  wheel: { focus: LifeAreaKey; created_at: string } | null
  now: number
  zone: string
}

type Tools = {
  skills: typeof skills
  smallerStep: typeof smallerStep
  wheelSteps: typeof wheelSteps
  wheelGoalHref: typeof wheelGoalHref
  areas: typeof LIFE_AREAS
  isPracticeDue: typeof isPracticeDue
  moments: typeof import("./moments")
  compareMoments: typeof compareMoments
  compareTraits: typeof compareTraits
  exercises: typeof exercises
}

function days(practice: Sample[], skill: Skill, start: number, now: number, zone: string) {
  const dates = new Set<string>()
  for (const { created_at, payload } of practice) {
    if (
      payload.type !== skill ||
      typeof payload.intention !== "string" ||
      !payload.intention.trim()
    )
      continue
    const time = Date.parse(created_at)
    if (time >= start && time <= now) dates.add(localDay(time, zone))
  }
  return dates.size
}

// Like Mi evolución, use the person's own calendar days. Nothing before the user chose this goal counts.
export function goalDays(practice: Sample[], goal: GuidanceGoal, now: number, zone: string) {
  const start = Math.max(Date.parse(goal.startedAt), dayStart(shiftDay(localDay(now, zone), -6), zone))
  return days(practice, goal.skill, start, now, zone)
}

type Tip = {
  kind:
    "review" | "simplify" | "reflect" | "adapt" | "practice" | "need" | "wheel" | "map" | "start"
  title: string
  reason: string
  step: string
  href: string
  action: string
  art: number
}

const dayCount = (n: number) => (n === 1 ? "1 día" : n + " días")

// Return one invitation, never a list of obligations. The only rendered labels come from
// vetted vocabularies. Notes, practice wording and wheel scores are never used as advice.
export function weeklyGuidance(
  { current, previous, goal, wheel, now, zone }: GuidanceInput,
  {
    skills,
    isPracticeDue,
    smallerStep,
    areas,
    moments,
    compareMoments,
    compareTraits,
    exercises,
    wheelSteps,
    wheelGoalHref,
  }: Tools
): Tip {
  const start = goal ? Date.parse(goal.startedAt) : -Infinity
  const attempts = [...current.practice, ...previous.practice].sort(
    (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)
  )

  const relevant = attempts.filter(({ created_at, payload }) => {
    const t = Date.parse(created_at)
    return (
      t >= start &&
      t <= now &&
      typeof payload.type === "string" &&
      Object.hasOwn(skills, payload.type) &&
      (!goal || goal.skill === payload.type) &&
      typeof payload.intention === "string" &&
      payload.intention.trim()
    )
  })
  // Only link to follow-ups still available in the garden's latest sixty records.
  const accessible = new Set(attempts.slice(0, 60))
  const due = relevant.find((row) => accessible.has(row) && isPracticeDue(row, new Date(now)))
  if (due) {
    const skill = due.payload.type as Skill
    return {
      kind: "review",
      title: "¿Cómo te fue fuera de Mitra?",
      reason: "Tienes un seguimiento pendiente para «" + skills[skill].title + "».",
      step: "Puedes contar qué pasó, marcar que no hubo ocasión o dejarlo para otro día.",
      href: "/practicar?tipo=seguimiento&habilidad=" + skill,
      action: "Revisar mi ensayo",
      art: skills[skill].art,
    }
  }

  const latest = relevant[0]
  const skill = goal?.skill ?? (latest?.payload.type as Skill | undefined)
  if (skill && Object.hasOwn(skills, skill)) {
    const { art, title, theme } = skills[skill]
    const practiced = goal ? goalDays(current.practice, goal, now, zone) : 0
    const earlier = days(previous.practice, skill, start, now, zone)
    const area = areas.find((a) => a.key === goal?.area)
    const difficult =
      latest?.payload.review === "Me costó" || latest?.payload.feedback === "No me sirvió"
    if (goal && practiced >= goal.target) {
      return {
        kind: "reflect",
        title: "¿Con qué te quedas?",
        reason:
          "Alcanzaste tu objetivo de " +
          dayCount(goal.target) +
          " de práctica para «" +
          theme +
          "».",
        step: difficult
          ? "El último ensayo fue difícil. ¿Qué te habría dado más margen?"
          : "Recuerda una situación concreta. ¿Qué conservarías y qué cambiarías la próxima vez?",
        href: "/mi-mapa/evolucion#revision",
        action: "Escribir mi reflexión",
        art,
      }
    }
    if (difficult)
      return {
        kind: "simplify",
        title: "Un paso más pequeño",
        reason:
          latest.payload.review === "Me costó"
            ? "Marcaste «Me costó» al revisar «" + title + "»."
            : "Indicaste que el ensayo «" + title + "» no te sirvió.",
        step: smallerStep[skill],
        href: "/practicar?tipo=" + skill,
        action: "Volver a ensayar",
        art,
      }
    if (latest?.payload.review === "No se dio la ocasión")
      return {
        kind: "adapt",
        title: "Prueba en otro momento",
        reason: "No hubo ocasión de probar «" + title + "».",
        step: "Piensa en una situación más cotidiana en la que te serviría. Puedes cambiar el contexto de tu itinerario o esperar.",
        href: "/itinerario?habilidad=" + skill,
        action: "Explorar otra situación",
        art,
      }
    if (latest && localDay(latest.created_at, zone) === localDay(now, zone))
      return {
        kind: "reflect",
        title: "Un momento para observar",
        reason: "Ya guardaste un ensayo de «" + theme + "» hoy.",
        step: "Si te apetece, registra cómo te sientes después. Puedes descansar y retomarlo otro día.",
        href: "/momento?modo=rapido",
        action: "Registrar cómo me siento",
        art,
      }
    if (goal && area) {
      const trend = earlier > 0 && earlier !== practiced
      return {
        kind: "practice",
        title,
        reason: trend
          ? "Desde que elegiste «" +
            theme +
            "» registraste " +
            dayCount(earlier) +
            " de práctica la semana anterior y " +
            dayCount(practiced) +
            " en los últimos siete días."
          : "Elegiste «" + theme + "» para cuidar el área «" + area.label + "».",
        step:
          trend && practiced < earlier
            ? "Si esta semana tienes menos tiempo, prueba algo breve. " + smallerStep[skill]
            : smallerStep[skill],
        href: "/practicar?tipo=" + skill,
        action: "Practicar · " + skills[skill].minutes + " min",
        art,
      }
    }
  }

  const { repeatedNeed } = compareMoments(current.moment, previous.moment, moments)
  if (repeatedNeed) {
    const key = moments.suggestPractice(repeatedNeed.value)
    return {
      kind: "need",
      title: skills[key].title,
      reason:
        "En " +
        repeatedNeed.count +
        " de " +
        repeatedNeed.total +
        " momentos con una necesidad marcada elegiste «" +
        repeatedNeed.value +
        "» esta semana.",
      step: smallerStep[key],
      href: "/itinerario?habilidad=" + key,
      action: "Explorar este itinerario",
      art: skills[key].art,
    }
  }

  const focus = areas.find((a) => a.key === wheel?.focus)
  if (focus && wheel && Date.parse(wheel.created_at) <= now)
    return {
      kind: "wheel",
      title: focus.label,
      reason: "Elegiste esta prioridad en tu última Rueda de la Vida. ¿Te sigue sirviendo?",
      step: wheelSteps[focus.key].step,
      href: wheelGoalHref(focus.key),
      action: "Preparar un objetivo",
      art: 9,
    }

  const observations = (Object.keys(exercises) as MapSection[]).map((section) => ({
    section,
    rows: compareTraits(section, exercises, current.map, previous.map),
  }))
  for (const { section, rows } of observations) {
    const pair = rows.find(
      (row) => row.current && row.previous && row.current.value !== row.previous.value
    )
    if (pair)
      return {
        kind: "map",
        title: "¿Qué era diferente?",
        reason: "En «" + pair.label + "» elegiste respuestas distintas en estas dos semanas.",
        step: "Recuerda dónde estabas y con quién. ¿En qué se parecían las situaciones?",
        href: "/mi-mapa/evolucion#observaciones",
        action: "Comparar mis respuestas",
        art: exercises[section].art,
      }
  }

  for (const { section, rows } of observations) {
    if (rows.length)
      return {
        kind: "map",
        title: exercises[section].title,
        reason: "En las últimas dos semanas respondiste a «" + rows[0].label + "».",
        step: "Vuelve a responder pensando en otra situación. ¿Qué notas esta vez?",
        href: "/mi-mapa?vista=" + section,
        action: "Volver al ejercicio",
        art: exercises[section].art,
      }
  }

  return {
    kind: "start",
    title: "Una pausa para escucharte",
    reason: "Puedes empezar por lo que notas ahora, sin tener que decidir todavía un objetivo.",
    step: "Fíjate en una zona del cuerpo. Si te sirve, anota la sensación y la emoción que la acompaña.",
    href: "/momento?paso=cuerpo",
    action: "Explorar una sensación",
    art: 8,
  }
}
