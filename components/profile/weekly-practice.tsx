import Link from "next/link"
import { ChevronRight } from "lucide-react"
import { CompareBars } from "@/components/ui/compare-bars"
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
  zone,
}: {
  current: Sample[]
  previous: Sample[]
  zone: string
}) {
  const week = weeklyPractice(current, skillKeys, reviewChoices, zone)
  const before = weeklyPractice(previous, skillKeys, reviewChoices, zone)
  const hasData = week.attempts > 0 || before.attempts > 0

  return (
    <section
      id="practica"
      aria-labelledby="practica-titulo"
      className="ainara-panel scroll-mt-24 space-y-5 text-forest [overflow-wrap:anywhere]"
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="practica-titulo" className="font-display text-2xl font-medium">
          Lo que has practicado
        </h2>
        <GardenLink />
      </header>
      {hasData ? (
        <div className="space-y-3">
          <CompareBars rows={measures.map(([metric, label]) => ({ label, now: week[metric], before: before[metric] }))} />
          <p className="text-sm text-muted-foreground">
            Cada seguimiento cuenta en la fecha del ensayo. «Pude probarlo» y «Me costó» suman por igual: los dos son intentos.
          </p>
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
        <h3 className="font-display text-xl font-medium">¿Qué te gustaría practicar?</h3>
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
                className="flex h-full items-center gap-2 rounded-lg border border-hairline p-3 transition-colors hover:bg-forest-soft sm:gap-3"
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
