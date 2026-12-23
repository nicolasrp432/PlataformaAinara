import Link from "next/link"
import { ArrowRight, ChevronDown, Fingerprint, MapPin, Sprout } from "lucide-react"
import * as vocabulary from "@/lib/emotional/moments"
import { compareMoments, type Sample } from "@/lib/emotional/patterns"
import { skills } from "@/lib/practice"

type Summary = ReturnType<typeof compareMoments>

function Bar({ count, total, color }: { count: number; total: number; color: string }) {
  if (!total) return <span className="font-normal">Sin datos</span>
  return (
    <>
      {count} de {total}
      <span aria-hidden className="mt-1 block h-2 overflow-hidden rounded-full bg-[#edeae3]">
        <span
          className={"block h-full rounded-full " + color}
          style={{ width: (100 * count) / total + "%" }}
        />
      </span>
    </>
  )
}

function Distribution({ group, label }: { group: Summary["mood"]; label: string }) {
  return (
    <table className="w-full table-fixed text-left text-sm tabular-nums">
      <caption className="pb-2 text-left text-base font-semibold">{label}</caption>
      <thead>
        <tr className="text-xs">
          <th className="font-medium" scope="col">
            Respuesta
          </th>
          <th className="px-1 font-medium" scope="col">
            Semana anterior
          </th>
          <th className="px-1 font-medium" scope="col">
            Semana elegida
          </th>
        </tr>
      </thead>
      <tbody>
        {group.rows.map((row) => (
          <tr key={row.label}>
            <th scope="row" className="py-2 pr-1 font-medium">
              {row.label}
            </th>
            <td className="px-1 py-2">
              <Bar count={row.previous} total={group.previous} color="bg-[#806e9e]" />
            </td>
            <td className="px-1 py-2 font-semibold">
              <Bar count={row.current} total={group.current} color="bg-[#236451]" />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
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
      className="scroll-mt-24 space-y-4 text-forest [overflow-wrap:anywhere]"
    >
      <h2 id="patrones-title" className="font-display text-3xl dark:text-foreground">
        Patrones emocionales
      </h2>
      <div className="space-y-4 rounded-3xl border border-forest/15 bg-[#fffdf9] p-5 sm:p-6">
        <div className="grid items-start gap-5 lg:grid-cols-2">
          {mood.rows.length ? (
            <Distribution label="Emociones registradas" group={mood} />
          ) : (
            <p>
              Aquí podrás comparar las emociones de dos semanas. Para empezar, registra cómo te
              sientes en un momento del día.
            </p>
          )}
          <div className="space-y-3 rounded-2xl bg-[#eee9f9] p-4 text-sm">
            <h3 className="font-display text-xl">En la semana elegida</h3>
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
          <details className="group border-t border-forest/15 pt-2">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 font-semibold">
              Comparar contexto, cuerpo y necesidades
              <ChevronDown size={18} aria-hidden className="shrink-0 group-open:rotate-180" />
            </summary>
            <p className="my-2 text-sm">
              Cada tabla cuenta solo los momentos en los que elegiste una respuesta a esa pregunta.
            </p>
            <div className="grid items-start gap-5 pt-3 lg:grid-cols-2">
              {details.map(([key, label]) => (
                <Distribution key={key} label={label} group={report[key]} />
              ))}
            </div>
          </details>
        )}
        {repeatedNeed && skill && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#dfeee0] p-4">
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
