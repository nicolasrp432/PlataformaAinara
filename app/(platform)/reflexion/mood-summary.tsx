import { MOODS } from "./moods"
import type { DailyReflectionEntry } from "@/lib/data-access"

/** Tinta de cada carita, en su versión media, para que barra e icono coincidan. */
const FILL: Record<string, string> = {
  radiante: "#F2C14E",
  en_calma: "#7DB58A",
  neutral: "#B9B2A3",
  nublado: "#86B4D8",
  tormenta: "#E8928C",
}

export function MoodSummary({ entries }: { entries: DailyReflectionEntry[] }) {
  if (entries.length === 0) return null
  const counts = MOODS.map((mood) => entries.filter((entry) => entry.mood === mood.id).length)
  const max = Math.max(1, ...counts)
  return (
    <section aria-labelledby="mood-summary" className="ainara-panel">
      <h2 id="mood-summary" className="font-display text-2xl font-medium text-forest">Tu mapa emocional</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {entries.length === 1 ? "Tu primer registro." : `Tus últimos ${entries.length} registros.`} Cada emoción tiene su lugar.
      </p>
      <ul className="mt-4 space-y-2.5">
        {MOODS.map((mood, index) => (
          <li key={mood.id} className="grid grid-cols-[1.25rem_4rem_1fr_2rem] items-center gap-2.5 text-sm text-forest">
            <mood.icon aria-hidden className="size-5" strokeWidth={1.8} />
            <span className="font-medium">{mood.label}</span>
            <span aria-hidden className="h-3 rounded-full bg-secondary">
              {counts[index] > 0 && (
                <span className="block h-full rounded-full" style={{ width: `${(counts[index] / max) * 100}%`, backgroundColor: FILL[mood.id] }} />
              )}
            </span>
            <span className="text-right font-semibold tabular-nums">{counts[index]}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
