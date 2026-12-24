import type { SkillProgress } from "./emotional/progress"
import type { Skill } from "./practice"
import { localDay } from "./local-day.ts"

export const challenges: Record<Skill, string> = {
  tiempo: "Ante una petición pequeña, darme un minuto y decir cuándo responderé.",
  pausa: "Al cambiar de actividad, parar y encontrar tres colores alrededor.",
  celebrar: "Antes de dormir, recordar un detalle agradable de hoy, si lo hubo.",
  apoyo: "Preguntar a alguien de confianza si tiene cinco minutos para escucharme.",
}

export function gardenLinks(skill: Skill) {
  return {
    journey: `/itinerario?habilidad=${skill}`,
    community: `/taberna?habilidad=${skill}`,
    challenge: `/practicar?tipo=${skill}&reto=1`,
    review: `/practicar?tipo=seguimiento&habilidad=${skill}`,
  }
}

type Sample = { created_at: string; payload: Record<string, unknown> }

// Inputs are the current user's practice records. Match the aggregate's
// local dates without drawing any conclusions from mood, notes, or private wording.
export function recentSkillProgress(
  skill: Skill,
  attempts: Sample[],
  reviews: readonly string[],
  zone: string
): SkillProgress {
  const dates = new Set<string>()
  let count = 0, reviewed = 0, tried = 0
  let latest: string | null = null
  for (const { payload, created_at } of attempts) {
    if (payload.type !== skill || typeof payload.intention !== "string" || !payload.intention.trim()) continue
    const timestamp = Date.parse(created_at)
    if (!Number.isFinite(timestamp)) continue
    const iso = new Date(timestamp).toISOString()
    dates.add(localDay(timestamp, zone))
    if (latest === null || iso > latest) latest = iso
    count++
    const review = typeof payload.review === "string" ? reviews.indexOf(payload.review) : -1
    if (review >= 0) reviewed++
    if (review === 0 || review === 1) tried++
  }
  return { skill, attempts: count, reviewed, tried, practice_days: dates.size, last_attempt: latest }
}

export function gardenSummary(progress: SkillProgress[]) {
  const started = progress.filter(row => row.attempts > 0).length
  const blooming = progress.filter(row => row.tried > 0).length
  const reviewed = progress.reduce((sum, row) => sum + row.reviewed, 0)
  const days = Math.max(0, ...progress.map(row => row.practice_days))
  return {
    started,
    blooming,
    reviewed,
    badges: [
      { title: "Primer brote", text: "Guardar un ensayo", earned: started >= 1 },
      { title: "En flor", text: "Revisar un intento real", earned: blooming >= 1 },
      { title: "Nuevos caminos", text: "Ensayar dos habilidades", earned: started >= 2 },
      { title: "Raíces", text: "Una habilidad en tres días distintos", earned: days >= 3 },
    ],
  }
}

export function skillStep(row: SkillProgress, due: boolean, pending: boolean) {
  if (due) return "review"
  if (pending) return "tomorrow"
  if (!row.attempts) return "start"
  if (!row.tried) return "try"
  if (row.practice_days < 3) return "return"
  return "extend"
}
