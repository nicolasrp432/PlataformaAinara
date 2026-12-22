import Link from "next/link"
import { ChevronRight } from "lucide-react"
import { GardenLink, PracticeArt } from "@/components/practice/skill-links"
import { weeklyPractice } from "@/lib/emotional/weekly-practice"
import type { Sample } from "@/lib/emotional/weeks"
import { gardenLinks } from "@/lib/garden"
import { reviewChoices, skillKeys, skills } from "@/lib/practice"

const measures = [
  ["days", "Días de práctica"],
  ["attempts", "Ensayos guardados"],
  ["tried", "Intentos fuera de Mitra"],
  ["noOccasion", "Sin ocasión de probarlo"],
  ["pending", "Seguimientos pendientes"],
] as const

export function WeeklyPractice({
  current,
  previous,
}: {
  current: Sample[]
  previous: Sample[]
}) {
  const week = weeklyPractice(current, skillKeys, reviewChoices)
  const before = weeklyPractice(previous, skillKeys, reviewChoices)
  const hasData = week.attempts > 0 || before.attempts > 0

  return (
    <section
      id="practica"
      aria-labelledby="practica-titulo"
      className="scroll-mt-24 space-y-5 rounded-3xl border border-[#dee5da] bg-[#fffdf9] p-4 text-[#193f38] [overflow-wrap:anywhere] sm:p-6"
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="practica-titulo" className="font-display text-3xl">
          Práctica semanal
        </h2>
        <GardenLink />
      </header>
      {hasData ? (
        <div className="space-y-3">
          <p className="text-sm">
            Cada seguimiento cuenta en la fecha del ensayo (UTC), aunque respondas después. Tanto
            «Pude probarlo» como «Me costó» cuentan como intentos fuera de Mitra.
          </p>
          <table className="w-full table-fixed text-sm tabular-nums">
            <caption className="sr-only">Comparación de prácticas por semana</caption>
            <thead>
              <tr>
                <th scope="col" className="w-[44%] py-2 text-left">
                  Actividad
                </th>
                <th scope="col" className="py-2">
                  Semana anterior
                </th>
                <th scope="col" className="rounded-t-xl bg-[#dfeee0] py-2">
                  Semana elegida
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#193f38]/10">
              {measures.map(([metric, label], index) => (
                <tr key={metric}>
                  <th scope="row" className="py-2 pr-2 text-left font-medium">
                    {label}
                  </th>
                  <td className="text-center text-base">{before[metric]}</td>
                  <td
                    className={`bg-[#dfeee0] text-center text-base font-bold ${index === measures.length - 1 ? "rounded-b-xl" : ""}`}
                  >
                    {week[metric]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {week.pending > 0 && (
            <p className="text-sm">
              En Mi jardín puedes revisar tus ensayos a partir del día siguiente o dejarlos para más
              adelante.
            </p>
          )}
        </div>
      ) : (
        <p>
          En estas dos semanas no hay ensayos guardados. Puedes elegir una práctica breve y volver
          a la semana actual para ver tu recorrido.
        </p>
      )}
      <div className="space-y-2">
        <h3 className="font-display text-2xl">¿Qué te gustaría practicar?</h3>
        <p className="text-sm">
          {week.attempts > 0 && "Aquí ves los ensayos de la semana elegida. "}
          Elige una habilidad para abrir su itinerario.
        </p>
        <ul className="grid gap-2 pt-1 md:grid-cols-2">
          {week.bySkill.map(({ skill, attempts, tried }) => (
            <li key={skill}>
              <Link
                href={gardenLinks(skill).journey}
                prefetch={false}
                className="flex h-full items-center gap-2 rounded-2xl border border-[#d8dfd3] p-3 hover:bg-[#edf5eb] sm:gap-3"
              >
                <PracticeArt index={skills[skill].art} size={44} />
                <span className="min-w-0 flex-1">
                  <strong className="block leading-tight">{skills[skill].theme}</strong>
                  <span className="mt-1 block text-sm">
                    {attempts
                      ? `${attempts} ${attempts === 1 ? "ensayo" : "ensayos"} · ${tried} ${tried === 1 ? "intento real" : "intentos reales"}`
                      : `${skills[skill].title} · ${skills[skill].minutes} min`}
                  </span>
                </span>
                <ChevronRight className="size-5 shrink-0" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
