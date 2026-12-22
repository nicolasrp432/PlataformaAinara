"use client"
import { PracticeArt, SkillTileContent, skillTile } from "@/components/practice/skill-links"
import { OpenLesson } from "../formations/open-lesson"
import Link from "next/link"
import { useState } from "react"
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Clock3,
  MessagesSquare,
  Route,
  Sprout,
} from "lucide-react"
import { type Skill, skills, practiceURL } from "@/lib/practice"
import { gardenLinks } from "@/lib/garden"
import {
  type LessonOption,
  type Pace,
  type Setting,
  goalBySkill,
  settings,
  paces,
  rehearsal,
  smallerStep,
  nextStep,
} from "@/lib/itinerary"
import { saveEmotionalRecord } from "@/lib/emotional/actions"
import type { Revision } from "@/lib/emotional/records"

type Plan = { skill?: Skill; pace: Pace; setting: Setting }
type Option = Parameters<typeof nextStep>[0] & { skill: Skill; lesson: LessonOption | null }
type Props = {
  owner: string
  initial?: Skill
  current: Plan
  canSave: boolean
  canShare: boolean
  revision?: Revision
  options: Option[]
}

function Choices<T extends string>({
  label,
  items,
  selected,
  change,
}: {
  label: string
  items: Record<T, string>
  selected: T
  change: (k: T) => void
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(items) as T[]).map((k) => (
          <button
            type="button"
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-[#cbdcd1] px-3 py-2 text-sm font-semibold hover:border-[#1e5649] aria-pressed:bg-[#194d42] aria-pressed:text-white"
            key={k}
            aria-pressed={selected === k}
            onClick={() => change(k)}
          >
            <Check
              size={15}
              aria-hidden
              className={selected === k ? "shrink-0" : "invisible shrink-0"}
            />
            {items[k]}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export function Itinerary({
  owner,
  initial,
  current,
  canSave,
  canShare,
  revision,
  options,
}: Props) {
  const [skill, select] = useState<Skill | undefined>(initial)
  const [pace, setPace] = useState(current.pace)
  const [setting, setSetting] = useState(current.setting)
  const [saved, remember] = useState(current)
  const [version, setVersion] = useState(revision)
  const [busy, wait] = useState(false)
  const [error, warn] = useState("")
  const [message, notify] = useState("")
  const item = options.find((o) => o.skill === skill)
  const path = skill && gardenLinks(skill)
  const next = item && nextStep(item, pace)
  const active =
    !!skill && skill === saved.skill && pace === saved.pace && setting === saved.setting
  const focus = skill && skills[skill]
  const href =
    skill && path && next
      ? next.kind === "review"
        ? path.review
        : next.kind === "challenge"
          ? path.challenge
          : next.kind === "wait"
            ? "/practicar"
            : practiceURL(skill)
      : "/practicar"
  async function save() {
    if (!skill || busy || !canSave) return
    wait(true)
    warn("")
    notify("")
    try {
      const result = await saveEmotionalRecord(
        owner,
        "intention",
        { text: goalBySkill[skill], pace, setting },
        version
      )
      if (!result.record) {
        warn(result.error || "No se pudo guardar el itinerario.")
        return
      }
      const { id, updated_at } = result.record
      setVersion({ id, updated_at })
      remember({ skill, pace, setting })
      notify("Itinerario guardado. Puedes retomarlo desde Hoy.")
    } catch {
      warn("No se pudo confirmar el cambio. Revisa tu conexión.")
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <header className="space-y-2 rounded-xl bg-gradient-to-br from-[#e2f1e7] to-[#f7f4df] p-5 sm:p-6">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
          <Route size={17} /> Entrenamiento personal
        </p>
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <h1 className="font-display text-3xl tracking-tight sm:text-4xl">Mi itinerario</h1>
          <a
            className="inline-flex min-h-11 items-center gap-2 text-sm font-bold hover:underline"
            href="/acompanamiento#objetivo"
          >
            Revisar mi objetivo semanal <ArrowRight size={16} aria-hidden />
          </a>
        </div>
        <p className="max-w-2xl text-sm leading-relaxed sm:text-base">
          {saved.skill
            ? "Tu intención actual es «" +
              goalBySkill[saved.skill] +
              "». Puedes explorar otra antes de cambiarla."
            : "Elige una habilidad para construir tu recorrido. Puedes cambiar de idea cuando quieras."}
        </p>
      </header>
      <div role="group" aria-label="Habilidad" className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
        {options.map((o) => (
          <button
            type="button"
            key={o.skill}
            aria-pressed={skill === o.skill}
            disabled={busy}
            onClick={() => {
              select(o.skill)
              notify("")
              warn("")
            }}
            className={skillTile}
          >
            <SkillTileContent skill={o.skill} selected={skill === o.skill} />
          </button>
        ))}
      </div>
      {skill && item && focus && next && path ? (
        <div className="grid items-start gap-5 lg:grid-cols-[1fr_1.13fr]">
          <section className="space-y-5 rounded-xl bg-white ring-1 ring-[#193f38]/[.07] p-5 sm:p-6">
            <h2 className="font-display text-2xl sm:text-3xl">A tu manera</h2>
            <fieldset disabled={busy} className="min-w-0 space-y-5">
              <Choices
                label="¿Dónde quieres probarlo?"
                items={settings}
                selected={setting}
                change={(k) => {
                  setSetting(k)
                  notify("")
                }}
              />
              <Choices
                label="¿Qué te apetece hacer?"
                items={paces}
                selected={pace}
                change={(k) => {
                  setPace(k)
                  notify("")
                }}
              />
            </fieldset>
            <div className="space-y-2 rounded-2xl bg-[#eee9f9] p-4">
              <h3 className="font-bold">Una situación para ti</h3>
              <p>{rehearsal[skill][setting]}</p>
            </div>
            <p className="text-sm text-[#486156]">
              Guardar actualiza tu intención en Hoy. Tus ensayos anteriores se conservan. Solo tú
              verás estas elecciones.
            </p>
            <button
              type="button"
              onClick={save}
              disabled={busy || active || !canSave}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#194d42] px-4 py-3 font-semibold text-white disabled:bg-[#dfeee0] disabled:text-[#193f38]"
            >
              {active ? (
                <>
                  <Check size={16} />
                  Itinerario activo
                </>
              ) : busy ? (
                "Guardando…"
              ) : saved.skill ? (
                "Actualizar itinerario"
              ) : (
                "Guardar itinerario"
              )}
            </button>
            {message && (
              <p role="status" className="text-sm font-bold">
                {message}
              </p>
            )}
            {error && (
              <p role="alert" className="text-red-800">
                {error}
              </p>
            )}
          </section>
          <div className="space-y-4">
            <section className="space-y-4 rounded-xl bg-[#dfeee0] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold">
                <span>Tu siguiente paso</span>
                <span className="inline-flex items-center gap-1">
                  <Clock3 size={15} />
                  {next.kind === "review" || next.kind === "wait" ? 1 : focus.minutes} min
                </span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl">
                {next.kind === "review" ? "¿Cómo te fue?" : focus.title}
              </h2>
              <p>{next.why}</p>
              {next.kind === "practice" && next.simplify && (
                <p className="font-medium">{smallerStep[skill]}</p>
              )}
              <Link
                href={href}
                className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#ffdc68] px-4 py-3 text-center text-sm font-bold hover:bg-[#ffce37]"
              >
                {next.label}
                <ArrowRight size={17} />
              </Link>
            </section>
            <section className="space-y-4 rounded-xl bg-white ring-1 ring-[#193f38]/[.07] p-5">
              <h2 className="font-display text-2xl">Tu recorrido</h2>
              <ol className="space-y-3">
                {[
                  [active, "Elegir una intención"],
                  [item.attempts > 0, "Ensayar en privado"],
                  [item.tried > 0, "Probarlo en la vida cotidiana"],
                ].map(([done, label], i) => (
                  <li className="flex items-center gap-3 font-medium" key={i}>
                    <span
                      className={
                        "inline-flex size-8 shrink-0 items-center justify-center rounded-full " +
                        (done ? "bg-[#194d42] text-white" : "bg-[#f3efdf]")
                      }
                    >
                      {done ? (
                        <>
                          <Check size={16} />
                          <span className="sr-only">Completado</span>
                        </>
                      ) : (
                        i + 1
                      )}
                    </span>
                    {label}
                  </li>
                ))}
              </ol>
              <p className="text-sm">
                {item.attempts} {item.attempts === 1 ? "ensayo" : "ensayos"} · {item.tried}{" "}
                {item.tried === 1 ? "intento" : "intentos"} fuera de Mitra. También cuenta si te
                costó.
              </p>
            </section>
            {pace === "profundo" && (
              <section className="space-y-3 rounded-xl bg-[#fff0ce] p-5">
                <h2 className="flex items-center gap-2 font-display text-2xl">
                  <BookOpen size={20} /> Para profundizar
                </h2>
                {item.lesson ? (
                  <OpenLesson
                    className="block w-full text-left rounded-2xl bg-[#fffdf9] p-4"
                    lessonId={item.lesson.id}
                    course={{
                      slug: item.lesson.slug,
                      id: item.lesson.courseId,
                      isEnrolled: item.lesson.enrolled,
                    }}
                  >
                    <strong className="block">{item.lesson.title} →</strong>
                    {item.lesson.course}
                    {item.lesson.seconds > 0 &&
                      " · " + Math.ceil(item.lesson.seconds / 60) + " min"}
                  </OpenLesson>
                ) : (
                  <p>
                    Por ahora no encontramos una clase pendiente de esta habilidad a la que tengas
                    acceso. Puedes empezar por el reto.
                  </p>
                )}
                <Link
                  href={path.challenge}
                  className="inline-flex min-h-11 items-center gap-2 font-bold underline"
                >
                  <Sprout size={17} /> Reto opcional
                </Link>
              </section>
            )}
            {canShare && (
              <Link
                className="flex min-h-14 items-center gap-3 rounded-2xl border bg-[#fffdf9] p-4 font-bold"
                href={path.community}
              >
                <MessagesSquare size={19} /> Círculo de {focus.theme.toLowerCase()}{" "}
                <ChevronRight className="ml-auto" size={17} />
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-5 rounded-xl bg-[#dfeee0] p-6">
          <PracticeArt index={11} size={80} />
          <p className="max-w-lg">
            Después de elegir, verás una situación para practicar y un siguiente paso según tus
            ensayos. Tu diario y tu carta se mantienen al margen.
          </p>
        </div>
      )}
    </>
  )
}
