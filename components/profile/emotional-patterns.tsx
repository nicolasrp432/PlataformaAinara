import Image from "next/image"
import Link from "next/link"
import { CompareBars } from "@/components/ui/compare-bars"
import { ArrowRight, ChevronDown, Fingerprint, MapPin, Sprout } from "lucide-react"
import * as vocabulary from "@/lib/emotional/moments"
import { compareMoments, type Sample } from "@/lib/emotional/patterns"
import { skills } from "@/lib/practice"

type Summary = ReturnType<typeof compareMoments>

/** Color de cada personaje de fieltro, para que barra e imagen se lean juntas. */
const MOOD_COLORS = ["#6E9E94", "#EDB63C", "#E58295", "#7FA3D9", "#A796CE", "#E0714F", "#C9C1AF"]

function Distribution({ group, label }: { group: Summary["mood"]; label: string }) {
  return (
    <div>
      <h3 className="mb-3 font-semibold">{label}</h3>
      <CompareBars rows={group.rows.map((row) => ({ label: row.label, now: row.current, before: row.previous }))} />
    </div>
  )
}

export function MoodBars({ group }: { group: Summary["mood"] }) {
  return (
    <CompareBars
      color="#6E9E94"
      rows={group.rows.map((row) => {
        const index = vocabulary.moods.indexOf(row.label)
        return {
          label: row.label,
          now: row.current,
          before: row.previous,
          color: MOOD_COLORS[index],
          icon: index >= 0 && index < 6 ? (
            <Image unoptimized src={`/mitra/${index}.webp`} alt="" width={44} height={44} className="size-11 shrink-0 object-contain mix-blend-multiply" />
          ) : (
            <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-secondary text-lg text-muted-foreground">?</span>
          ),
        }
      })}
    />
  )
}

const dimensions = [
  ["context", "Situaciones"],
  ["zone", "Zonas del cuerpo"],
  ["sensation", "Sensaciones"],
  ["need", "Necesidades"],
] as const

export function EmotionalPatterns({
  current,
  previous,
}: {
  current: Sample[]
  previous: Sample[]
}) {
  const report = compareMoments(current, previous, vocabulary)
  const { mood, situation, body, repeatedNeed } = report
  const details = dimensions.filter(([key]) => report[key].rows.length)
  const skill = repeatedNeed && vocabulary.suggestPractice(repeatedNeed.value)
  return (
    <section
      id="patrones"
      aria-labelledby="patrones-title"
      className="ainara-panel scroll-mt-24 text-forest [overflow-wrap:anywhere]"
    >
      <h2 id="patrones-title" className="mb-5 font-display text-2xl font-medium">
        Cómo te has sentido
      </h2>
      <div className="space-y-5">
        <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
          {mood.rows.length ? (
            <MoodBars group={mood} />
          ) : (
            <p>
              Aquí podrás comparar las emociones de dos semanas. Para empezar, registra cómo te
              sientes en un momento del día.
            </p>
          )}
          <div className="space-y-3 rounded-xl bg-[#F3EFFB] p-5 text-sm">
            <h3 className="font-display text-xl font-medium">Lo que se repite</h3>
            {situation && (
              <p>
                <MapPin size={16} aria-hidden className="mr-1 inline" />«{situation.left}» y «
                {situation.right}» coincidieron en {situation.count} de {situation.total}{" "}
                registros con contexto.
              </p>
            )}
            {body && (
              <p>
                <Fingerprint size={16} aria-hidden className="mr-1 inline" />«{body.left}» y «
                {body.right}» coincidieron en {body.count} de {body.total} registros con sensación y
                zona corporal.
              </p>
            )}
            {body || situation ? (
              <p>¿En qué se parecían esos momentos? ¿Recuerdas alguna excepción?</p>
            ) : !mood.current ? (
              <p>Sin momentos emocionales en estos días.</p>
            ) : (
              <p>
                Puedes anotar la emoción y su contexto, o la sensación y la zona del cuerpo.
                A partir de tres registros con ambos datos, verás si una pareja de respuestas
                se repite más que las demás.
              </p>
            )}
            <Link
              href="/momento"
              className="inline-flex min-h-11 items-center gap-2 font-semibold hover:underline"
            >
              Registrar un momento <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
        </div>
        {details.length > 0 && (
          <details className="group border-t border-hairline pt-2">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 font-semibold">
              Comparar contexto, cuerpo y necesidades
              <ChevronDown size={18} aria-hidden className="shrink-0 group-open:rotate-180" />
            </summary>
            <p className="my-2 text-sm">
              Cada gráfica cuenta solo los momentos en los que elegiste una respuesta a esa pregunta.
            </p>
            <div className="grid items-start gap-5 pt-3 lg:grid-cols-2">
              {details.map(([key, label]) => (
                <Distribution key={key} label={label} group={report[key]} />
              ))}
            </div>
          </details>
        )}
        {repeatedNeed && skill && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-forest-soft p-4">
            <p className="max-w-md text-sm">
              <Sprout className="mr-1 inline" size={18} aria-hidden />
              En la semana elegida marcaste «{repeatedNeed.value}» en {repeatedNeed.count} de{" "}
              {repeatedNeed.total} registros con una necesidad. Si aún te sirve, puedes explorar esta
              práctica.
            </p>
            <Link
              prefetch={false}
              href={"/itinerario?habilidad=" + skill}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-forest px-4 py-2 text-sm font-semibold text-white hover:bg-[#26594e]"
            >
              {skills[skill].theme} <ArrowRight size={16} className="shrink-0" aria-hidden />
            </Link>
          </div>
        )}
      </div>
    </section>
  )
}
