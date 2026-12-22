import Link from "next/link"
import {
  ArrowRight,
  Bean,
  Check,
  Flower2,
  Footprints,
  LockKeyhole,
  MessagesSquare,
  Route,
  Sprout,
  Trees,
} from "lucide-react"
import type { SkillProgress } from "@/lib/emotional/progress"
import { challenges, gardenLinks, gardenSummary, skillStep } from "@/lib/garden"
import { practiceURL, skills, type Skill } from "@/lib/practice"
import { GardenLink, PracticeArt } from "./skill-links"
import { eyebrow, primary, secondary, subheading, textButton } from "./controls"

const symbols = [Sprout, Flower2, Footprints, Trees]

export function GardenBadges({ progress }: { progress: SkillProgress[] }) {
  const { badges } = gardenSummary(progress)
  return (
    <section
      aria-label="Distintivos privados"
      className="space-y-4 rounded-xl bg-[#eee9f9] p-5 text-[#193f38] sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={subheading}>Distintivos privados</h2>
        <span className="flex items-center gap-1.5 text-sm font-bold">
          <LockKeyhole size={15} aria-hidden /> {badges.filter((item) => item.earned).length} de{" "}
          {badges.length}
        </span>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {badges.map(({ title, text, earned }, index) => {
          const Icon = symbols[index]
          return (
            <li key={title} className="flex items-center gap-3">
              <span
                className={`relative grid size-12 shrink-0 place-items-center rounded-full ${
                  earned
                    ? "bg-[#ffda64] shadow-sm ring-2 ring-white"
                    : "border border-dashed border-[#786992] bg-white/70"
                }`}
              >
                <Icon size={24} strokeWidth={1.7} aria-hidden />
                {earned && (
                  <Check
                    size={18}
                    strokeWidth={3}
                    className="absolute -bottom-0.5 -right-0.5 rounded-full bg-[#193f38] p-0.5 text-white"
                    aria-hidden
                  />
                )}
              </span>
              <div>
                <span className="sr-only">{earned ? "Conseguido" : "Por explorar"} · </span>
                <strong className="text-sm">{title}</strong>
                <p className="text-sm leading-snug">{text}</p>
              </div>
            </li>
          )
        })}
      </ul>
      <p className="text-sm">
        Los días se cuentan en UTC y pueden estar separados. Puedes descansar sin perder lo
        aprendido.
      </p>
    </section>
  )
}

export function GardenDestinations({ type }: { type: Skill }) {
  const { journey, community } = gardenLinks(type)
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3">
      <Link href={journey} className={textButton} prefetch={false}>
        <Route size={16} aria-hidden /> Ver itinerario
      </Link>
      <Link href={community} className={textButton} prefetch={false}>
        <MessagesSquare size={16} aria-hidden /> Ir a Círculos
      </Link>
    </div>
  )
}

const guidance = {
  review: "Tu seguimiento está listo. Puedes contar qué ocurrió o dejarlo para otro día.",
  tomorrow: "Mañana podrás revisar lo que pasó. Hoy puedes probarlo si se presenta la ocasión.",
  start: "Empieza con un ensayo breve. Si te sirve, guarda tu intención.",
  try: "Busca una ocasión pequeña fuera de Mitra. Puedes revisar tu próximo ensayo aunque te cueste.",
  return: "Vuelve a practicar otro día para descubrir qué cambia según la situación.",
  extend: "Intenta adaptar lo aprendido a otra situación, a tu ritmo.",
}

export function GardenPlant({
  row,
  due,
  pending,
}: {
  row: SkillProgress
  due: boolean
  pending: boolean
}) {
  const { skill: type, attempts, tried, practice_days: days } = row
  const skill = skills[type]
  const links = gardenLinks(type)
  const Plant = tried ? Flower2 : attempts ? Sprout : Bean
  const step = skillStep(row, due, pending)
  const milestones = [
    { label: "Ensayo", done: attempts > 0 },
    { label: "Intento real", done: tried > 0 },
    { label: days >= 3 ? "Tres días" : `${days}/3 días`, done: days >= 3 },
  ]
  return (
    <article
      aria-label={skill.theme}
      className="flex min-w-0 flex-col gap-4 rounded-xl bg-white p-5 ring-1 ring-[#193f38]/[.07] sm:p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-1">
          <span className={eyebrow}>
            <Plant className="mr-1 inline" size={16} aria-hidden />
            {tried ? "En flor" : attempts ? "Brote" : "Semilla"}
          </span>
          <h2 className={subheading}>{skill.theme}</h2>
        </div>
        <PracticeArt index={skill.art} size={70} />
      </div>
      <ul className="grid grid-cols-3 gap-1.5" aria-label="Hitos">
        {milestones.map(({ label, done }) => (
          <li key={label} className="space-y-2 text-center text-xs font-semibold">
            <div className={`h-1.5 rounded-full ${done ? "bg-[#27765e]" : "bg-[#e2e8df]"}`} />
            <span className="sr-only">{done ? "Conseguido" : "Pendiente"} · </span>
            {done && <Check size={14} className="mr-0.5 inline" aria-hidden />}
            {label}
          </li>
        ))}
      </ul>
      <div className="grow space-y-2">
        {attempts > 0 && (
          <p className="text-sm font-bold">
            {attempts} {attempts === 1 ? "ensayo" : "ensayos"} · {tried}{" "}
            {tried === 1 ? "intento real" : "intentos reales"}
          </p>
        )}
        <p className="text-sm">{guidance[step]}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {due && (
          <Link href={links.review} className={primary}>
            Revisar esta práctica
          </Link>
        )}
        <Link href={practiceURL(type)} className={due ? secondary : primary} prefetch={false}>
          {skill.title} <ArrowRight size={16} className="shrink-0" aria-hidden />
        </Link>
      </div>
      <div className="rounded-[18px] bg-[#edf5eb] px-4 pt-3">
        <p className={eyebrow}>Reto opcional</p>
        <p className="mt-1 text-sm">{challenges[type]}</p>
        <Link href={links.challenge} className={textButton} prefetch={false}>
          Probar reto <ArrowRight size={16} aria-hidden />
        </Link>
      </div>
      <GardenDestinations type={type} />
    </article>
  )
}

export function QuestGarden({ progress }: { progress: SkillProgress[] | null }) {
  const { started, blooming, reviewed } = gardenSummary(progress ?? [])
  return (
    <section className="space-y-3 rounded-3xl border border-[#dee5da] bg-[#fffdf9] p-5 text-[#193f38]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className={subheading}>Tu jardín de habilidades</h2>
          <p className="mt-1 text-sm">
            {progress === null
              ? "No pudimos consultar los totales. Abre tu jardín para ver los ensayos recientes."
              : started
                ? `${started} de 4 habilidades en práctica · ${blooming} en flor · ${reviewed} ${reviewed === 1 ? "revisión" : "revisiones"}`
                : "Elige un reto breve en tu jardín cuando quieras empezar."}
          </p>
        </div>
        <GardenLink />
      </div>
      {progress && <GardenBadges progress={progress} />}
    </section>
  )
}
