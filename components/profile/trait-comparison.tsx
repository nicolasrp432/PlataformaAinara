import Image from "next/image"
import Link from "next/link"
import { ArrowRight, ChevronDown } from "lucide-react"
import { compareTraits, type Sample, type TraitRow } from "../../lib/emotional/traits"
import { exercises, type MapSection } from "./map-content"

const sections = {
  personalidad: {
    title: "Personalidad",
    context: "Tus tendencias en un entorno concreto",
    invitation: "Piensa en casa o en el trabajo. ¿Cómo sueles actuar allí?",
    color: "bg-forest-soft",
  },
  temperamento: {
    title: "Temperamento",
    context: "Tu reacción al conversar en un lugar ruidoso",
    invitation: "Recuerda una conversación con ruido. ¿Cómo reaccionaste?",
    color: "bg-[#F3EFFB]",
  },
  cuerpo: {
    title: "Cuerpo",
    context: "Descanso, energía y sensaciones físicas",
    invitation: "Dedica un momento a notar cómo te sientes físicamente.",
    color: "bg-[#FFF6DF]",
  },
} satisfies Record<MapSection, Record<string, string>>

function Answer({ label, answer, zone }: { label: string; answer?: TraitRow["current"]; zone: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs">{label}</dt>
      <dd className="mt-1">
        {answer ? (
          <>
            <strong className="block font-semibold">{answer.value}</strong>
            <time className="text-xs" dateTime={answer.date}>
              {new Date(answer.date).toLocaleDateString("es", { day: "numeric", month: "short", timeZone: zone })}
            </time>
          </>
        ) : (
          <span className="text-sm">Sin respuesta</span>
        )}
      </dd>
    </div>
  )
}

function Comparison({ row, zone }: { row: TraitRow; zone: string }) {
  return (
    <div className="space-y-2 rounded-2xl bg-[#fffdf9] p-4 text-sm">
      <h4 className="font-semibold">{row.label}</h4>
      <p>{row.question}</p>
      <dl className="grid grid-cols-2 gap-3 border-t border-forest/15 pt-3">
        <Answer label="Semana anterior" answer={row.previous} zone={zone} />
        <Answer label="Semana elegida" answer={row.current} zone={zone} />
      </dl>
      {row.previous && row.current && (
        <p className="text-sm font-medium">
          {row.previous.value === row.current.value
            ? "Elegiste la misma respuesta. ¿En qué se parecían las dos situaciones?"
            : "Tu respuesta cambió. ¿Qué fue distinto esa vez?"}
        </p>
      )}
    </div>
  )
}

export function TraitComparison({ current, previous, zone }: { current: Sample[]; previous: Sample[]; zone: string }) {
  return (
    <section id="observaciones" aria-labelledby="observaciones-title" className="ainara-panel space-y-5 text-forest">
      <div className="space-y-2 dark:text-foreground">
        <h2 id="observaciones-title" className="font-display text-2xl font-medium">
          Lo que he observado
        </h2>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Tu última respuesta a cada pregunta, en cada semana. Tus notas se quedan en cada ejercicio.
        </p>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] gap-4 [overflow-wrap:anywhere]">
        {(Object.keys(sections) as MapSection[]).map((section) => {
          const { title, context, invitation, color } = sections[section]
          const [first, ...more] = compareTraits(section, exercises, current, previous)
          return (
            <section key={section} className={`flex h-full flex-col gap-4 rounded-xl p-4 sm:p-5 ${color}`}>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-xl font-medium">{title}</h3>
                  <p className="mt-1 text-sm">{context}</p>
                </div>
                <Image
                  src={`/mitra/${exercises[section].art}.webp`}
                  alt=""
                  width={64}
                  height={64}
                  className="size-14 shrink-0 object-contain mix-blend-multiply"
                />
              </div>
              {first ? (
                <Comparison row={first} zone={zone} />
              ) : (
                <p className="text-sm">{invitation}</p>
              )}
              {more.length > 0 && (
                <details className="group">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                    {more.length === 1 ? "Otra pregunta" : `Otras ${more.length} preguntas`}
                    <span className="sr-only"> de {title}</span>
                    <ChevronDown size={18} aria-hidden className="group-open:rotate-180" />
                  </summary>
                  <div className="space-y-3">
                    {more.map((row) => (
                      <Comparison key={row.id} row={row} zone={zone} />
                    ))}
                  </div>
                </details>
              )}
              <Link
                href={`/mi-mapa?vista=${section}`}
                className="mt-auto flex min-h-11 items-center justify-center gap-2 rounded-full bg-white/70 border border-transparent px-3 py-2 text-center text-sm font-semibold hover:bg-white"
              >
                {section === "cuerpo" ? "Observar mi cuerpo" : `Explorar mi ${section}`}
                <ArrowRight size={16} aria-hidden className="shrink-0" />
              </Link>
            </section>
          )
        })}
      </div>
    </section>
  )
}
