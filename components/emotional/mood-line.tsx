import { MOOD_ICONS, MOOD_LABELS, MOOD_TONES } from "@/app/(platform)/reflexion/moods"
import { cn } from "@/lib/utils"

/** De menos a más: el orden de la escala del diario. */
const LEVELS = ["tormenta", "nublado", "neutral", "en_calma", "radiante"]

export interface MoodDay {
  iso: string
  mood?: string
}

const atNoon = (iso: string) => new Date(`${iso}T12:00:00Z`)
const format = (iso: string, options: Intl.DateTimeFormatOptions) =>
  atNoon(iso).toLocaleDateString("es-ES", { timeZone: "UTC", ...options })

/** Los últimos `count` días, del más antiguo a hoy, con el ánimo de cada uno. */
export function lastMoodDays(
  entries: { entry_date: string; mood: string }[],
  today: string,
  count: number,
): MoodDay[] {
  const byDate = new Map(entries.map((e) => [e.entry_date, e.mood]))
  return Array.from({ length: count }, (_, i) => {
    const day = atNoon(today)
    day.setUTCDate(day.getUTCDate() - (count - 1 - i))
    const iso = day.toISOString().slice(0, 10)
    return { iso, mood: byDate.get(iso) }
  })
}

/**
 * Cómo han ido los días: una carita por entrada, más alta cuanto mejor.
 * Los días sin registro se quedan en blanco: no se inventa nada entre medias.
 */
export function MoodLine({ days, className }: { days: MoodDay[]; className?: string }) {
  const dense = days.length > 10
  const points = days.flatMap((day, index) => {
    const level = day.mood ? LEVELS.indexOf(day.mood) : -1
    return level < 0 ? [] : [{ ...day, x: ((index + 0.5) / days.length) * 100, y: 88 - level * 19 }]
  })
  const path = points
    .map((p, i) => {
      if (!i) return `M${p.x} ${p.y}`
      const middle = (points[i - 1].x + p.x) / 2
      return `C${middle} ${points[i - 1].y} ${middle} ${p.y} ${p.x} ${p.y}`
    })
    .join("")
  return (
    <figure className={cn("text-forest", className)}>
      <div className="flex gap-2">
        <div aria-hidden className="relative h-36 w-12 shrink-0 text-xs text-muted-foreground">
          {["Genial", "Normal", "Agobio"].map((label, i) => (
            <span key={label} className="absolute left-0 -translate-y-1/2" style={{ top: `${12 + i * 38}%` }}>{label}</span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-36" aria-hidden>
            {[12, 50, 88].map((y) => (
              <span key={y} className="absolute inset-x-0 border-t border-hairline" style={{ top: `${y}%` }} />
            ))}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
              <path d={path} fill="none" stroke="#9CCB9F" strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
            {points.map((p) => {
              const Icon = MOOD_ICONS[p.mood!]
              return (
                <span
                  key={p.iso}
                  title={`${format(p.iso, { weekday: "long", day: "numeric" })}: ${MOOD_LABELS[p.mood!]}`}
                  className={cn(
                    "absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full ring-2 ring-card",
                    dense ? "size-5" : "size-9",
                    MOOD_TONES[p.mood!],
                  )}
                  style={{ left: `${p.x}%`, top: `${p.y}%` }}
                >
                  <Icon className={dense ? "size-3.5" : "size-5"} strokeWidth={1.9} />
                </span>
              )
            })}
          </div>
          <div aria-hidden className="mt-1.5 grid text-center text-xs text-muted-foreground" style={{ gridTemplateColumns: `repeat(${days.length},minmax(0,1fr))` }}>
            {days.map((day, i) => (
              <span key={day.iso} className={cn("capitalize", i === days.length - 1 && "font-semibold text-forest")}>
                {dense
                  ? i % 7 === days.length % 7 - 1 || i === days.length - 1 || (days.length % 7 === 0 && i % 7 === 6)
                    ? format(day.iso, { day: "numeric" })
                    : ""
                  : i === days.length - 1 ? "Hoy" : format(day.iso, { weekday: "short" }).slice(0, 2)}
              </span>
            ))}
          </div>
        </div>
      </div>
      <figcaption className="sr-only">
        {points.length
          ? points.map((p) => `${format(p.iso, { weekday: "long", day: "numeric", month: "long" })}: ${MOOD_LABELS[p.mood!]}`).join(". ")
          : "Sin entradas en estos días."}
      </figcaption>
    </figure>
  )
}
