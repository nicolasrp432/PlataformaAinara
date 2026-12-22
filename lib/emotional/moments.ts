export const moods = ["Calma", "Alegría", "Ilusión", "Tristeza", "Miedo", "Enfado", "Aún no lo sé"]
export const nuances = [
  ["En paz", "Alivio", "Confianza", "Serenidad"],
  ["Gratitud", "Orgullo", "Diversión", "Entusiasmo"],
  ["Curiosidad", "Esperanza", "Inspiración", "Sorpresa"],
  ["Soledad", "Desánimo", "Nostalgia", "Decepción"],
  ["Agobio", "Inquietud", "Inseguridad", "Preocupación"],
  ["Frustración", "Rabia", "Irritación", "Indignación"],
  ["Confusión", "Cansancio", "Vacío"],
]
export const zones = ["Cabeza", "Mandíbula", "Garganta", "Hombros", "Pecho", "Abdomen", "Piernas"]
export const sensations = ["Tensión", "Calor", "Ligereza", "Frío", "Cosquilleo", "Pesadez"]
export const contexts = ["Trabajo", "En casa", "Relaciones", "Estudio", "A solas", "Otra situación"]
export const needs = [
  "Tiempo",
  "Espacio",
  "Descanso",
  "Compañía",
  "Claridad",
  "Celebrar",
  "No lo sé",
]
export function suggestPractice(need: string) {
  switch (need) {
    case "Tiempo":
    case "Espacio":
      return "tiempo"
    case "Compañía":
      return "apoyo"
    case "Celebrar":
      return "celebrar"
    default:
      return "pausa"
  }
}

type Sample = { created_at: string; payload: Record<string, unknown> }
export function weeklyPattern(records: Sample[], now: number) {
  const week = records.filter(({ created_at, payload }) => {
    const age = now - Date.parse(created_at)
    return (
      age >= 0 &&
      age < 7 * 86400000 &&
      typeof payload.mood === "string" &&
      moods.includes(payload.mood)
    )
  })
  const valid = week.filter(
    ({ payload }) => typeof payload.context === "string" && contexts.includes(payload.context)
  )
  const top = contexts
    .map((context) => ({ context, rows: valid.filter((r) => r.payload.context === context) }))
    .sort((a, b) => b.rows.length - a.rows.length)[0]
  const frequent = moods
    .map((mood) => ({ mood, count: top.rows.filter((row) => row.payload.mood === mood).length }))
    .sort((a, b) => b.count - a.count)[0]
  return {
    total: week.length,
    withContext: valid.length,
    example:
      valid.length >= 3 && top.rows.length >= 2
        ? { context: top.context, entries: top.rows.length, ...frequent }
        : null,
  }
}
