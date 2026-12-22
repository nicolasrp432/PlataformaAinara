"use client"

import { useEffect, useRef, useState } from "react"
import { ArrowLeft, ArrowRight, Check, LockKeyhole, Sprout } from "lucide-react"
import { PracticeArt } from "@/components/practice/skill-links"
import {
  card,
  Choices,
  eyebrow,
  heading,
  input,
  primary,
  secondary,
  subheading,
  textButton,
} from "@/components/practice/controls"
import { saveEmotionalRecord } from "@/lib/emotional/actions"
import { coachExercises, coachRecord, coachScene } from "@/lib/emotional/coach-exercise"
import { skills, type Skill } from "@/lib/practice"

type Props = { owner: string; skill: Skill; brief: boolean; context: string }

export function CoachExercise(props: Props) {
  return <Session key={JSON.stringify([props.owner, props.skill, props.brief])} {...props} />
}

function Session({ owner, skill, brief, context }: Props) {
  const { setting, scene } = coachScene(skill, context)
  const exercise = coachExercises[skill]
  const [step, move] = useState(0)
  const [path, choose] = useState("")
  const [response, reply] = useState("")
  const [notes, note] = useState<Record<string, string>>({})
  const [drafts, write] = useState<Record<string, string>>({})
  const [followup, setFollowup] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, warn] = useState("")
  const [saved, finish] = useState(false)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const last = brief ? 2 : 3
  const closing = step === last
  const first = exercise.paths.find((p) => p.label === path)
  const answer = exercise.alternatives.find((p) => p.label === response)
  const draftKey = JSON.stringify([path, response])
  const intention = drafts[draftKey] ?? answer?.intention ?? first?.intention ?? ""
  const skillInfo = skills[skill]
  const title = closing
    ? "Llévalo a tu día"
    : step === 1
      ? "Ensaya a tu manera"
      : step === 2
        ? "Si algo se complica"
        : skillInfo.title

  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true })
    titleRef.current?.scrollIntoView({ block: "nearest" })
  }, [step, saved])

  async function save() {
    const payload = coachRecord(skill, brief, intention, followup)
    if (!payload || busy || saved || !first || (!brief && !answer)) return
    setBusy(true)
    warn("")
    try {
      const result = await saveEmotionalRecord(owner, "practice", payload)
      if (result.record) finish(true)
      else warn(result.error ?? "No pudimos guardar tu intención. Puedes volver a intentarlo.")
    } catch {
      warn("No pudimos confirmar el guardado. Comprueba Mi jardín antes de repetirlo.")
    } finally {
      setBusy(false)
    }
  }

  if (saved)
    return (
      <section
        className={card + " mx-auto max-w-lg text-center text-[#193f38] [overflow-wrap:anywhere]"}
      >
        <div className="flex justify-center">
          <PracticeArt index={11} size={104} />
        </div>
        <p className={eyebrow}>{skillInfo.theme}</p>
        <h1 className={heading} ref={titleRef} tabIndex={-1}>
          Ensayo guardado
        </h1>
        <p className="whitespace-pre-wrap rounded-2xl bg-[#dfeee0] p-4">{intention.trim()}</p>
        <p>
          {followup
            ? "Desde mañana podrás contar cómo te fue en Mi jardín."
            : "Tu intención queda en Mi jardín sin seguimiento."}{" "}
          El reto de hoy es opcional.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <a href={"/entrenador?habilidad=" + skill + "#reto"} className={primary}>
            Ver mi reto <ArrowRight size={17} aria-hidden />
          </a>
          <a href="/practicar" className={secondary}>
            <Sprout size={17} aria-hidden /> Ver mi jardín
          </a>
        </div>
      </section>
    )
  return (
    <div className="mx-auto max-w-4xl space-y-3 pb-8 sm:space-y-4 text-[#193f38] [overflow-wrap:anywhere]">
      <div className="flex items-center justify-between gap-2 text-sm font-bold dark:text-foreground">
        <span>
          <span className="block text-xs font-medium sm:inline sm:text-sm">
            {brief ? "Práctica breve" : "Práctica completa"}
            <span className="hidden sm:inline"> · </span>
          </span>
          Paso {step + 1} de {last + 1}
        </span>
        {!busy && (
          <a className={textButton + " shrink-0"} href={"/entrenador?habilidad=" + skill}>
            Salir sin guardar
          </a>
        )}
      </div>
      <div aria-hidden className="flex gap-2">
        {Array.from({ length: last + 1 }, (_, i) => (
          <span
            key={i}
            className={"h-1.5 flex-1 rounded-full " + (i <= step ? "bg-[#32745c]" : "bg-[#d6e0d6]")}
          />
        ))}
      </div>
      <div className="grid items-start gap-3 sm:gap-5 lg:grid-cols-2">
        <section className="space-y-3 rounded-xl bg-gradient-to-br from-[#ddf0e5] to-[#f4f3d9] p-4 text-sm leading-relaxed sm:space-y-4 sm:p-6 sm:text-base">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 space-y-2">
              <p className={eyebrow}>{setting}</p>
              <h1 tabIndex={-1} ref={titleRef} className={heading}>
                {title}
              </h1>
            </div>
            <PracticeArt index={skillInfo.art} size={64} />
          </div>
          {closing ? (
            <>
              <p className="font-semibold">
                {skillInfo.theme} · {answer?.label ?? path}
              </p>
              <p>{answer?.insight ?? first?.insight}</p>
            </>
          ) : step === 2 ? (
            <>
              <p className="text-sm">
                {path} · {scene}
              </p>
              <p className={subheading}>{exercise.obstacle}</p>
            </>
          ) : (
            <>
              <p>{scene}</p>
              {step === 1 && <p className={subheading}>{first?.example}</p>}
            </>
          )}
        </section>
        <section className={card}>
          {closing ? (
            <fieldset disabled={busy} className="min-w-0 space-y-4">
              <p>Ajusta el ejemplo con tus palabras. Prueba a incluir cuándo lo harás.</p>
              <div>
                <label htmlFor="coach-intention" className="block font-semibold">
                  Mi intención
                </label>
                <textarea
                  id="coach-intention"
                  className={input}
                  value={intention}
                  rows={4}
                  maxLength={500}
                  onChange={(event) => write({ ...drafts, [draftKey]: event.target.value })}
                />
              </div>
              <label className="flex min-h-11 items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-[#193f38]"
                  checked={followup}
                  onChange={(e) => setFollowup(e.target.checked)}
                />
                Revisar en Mi jardín cómo me fue a partir de mañana
              </label>
              <p className="text-sm">
                <LockKeyhole className="mr-1 inline" aria-hidden size={15} />
                Tu intención es privada. Tus apuntes de ensayo se descartan al salir.
              </p>
              {error && (
                <p role="alert" className="text-sm text-red-800">
                  {error}{" "}
                  <a className="underline" href="/practicar">
                    Consultar Mi jardín
                  </a>
                </p>
              )}
              <button
                type="button"
                className={primary + " w-full"}
                disabled={!intention.trim() || busy}
                onClick={save}
              >
                {busy ? "Guardando…" : "Guardar mi ensayo"} <Check size={17} aria-hidden />
              </button>
            </fieldset>
          ) : (
            <>
              {step === 0 ? (
                <>
                  <Choices
                    label={exercise.prompt}
                    options={exercise.paths.map((p) => p.label)}
                    selected={path}
                    onSelect={(choice) => {
                      if (choice !== path) {
                        choose(choice)
                        reply("")
                      }
                    }}
                  />
                  <div role="status">
                    {first && (
                      <p className="rounded-[16px] bg-[#f0ecfa] p-3 text-sm leading-relaxed">
                        {first.insight}
                      </p>
                    )}
                  </div>
                </>
              ) : step === 1 ? (
                <>
                  <p>{exercise.rehearsal}</p>
                  <label className="block font-semibold">
                    Mis apuntes de ensayo (opcional)
                    <textarea
                      className={input}
                      rows={3}
                      maxLength={500}
                      placeholder="Solo para este ejercicio"
                      value={notes[path] ?? ""}
                      onChange={(e) => note({ ...notes, [path]: e.target.value })}
                    />
                  </label>
                  <p className="text-sm text-[#49695e]">
                    Estos apuntes se quedan en esta pantalla. La intención se elige al final.
                  </p>
                </>
              ) : (
                <>
                  <Choices
                    label="¿Qué probarías ahora?"
                    options={exercise.alternatives.map((p) => p.label)}
                    selected={response}
                    onSelect={reply}
                  />
                  <div role="status">
                    {answer && (
                      <div className="space-y-2 rounded-[16px] bg-[#f0ecfa] p-3 text-sm leading-relaxed">
                        <p className="font-display text-xl">{answer.example}</p>
                        <p>{answer.insight}</p>
                      </div>
                    )}
                  </div>
                </>
              )}
              <button
                type="button"
                className={primary + " w-full"}
                disabled={!first || (step === 2 && !answer)}
                onClick={() => move(step + 1)}
              >
                {step === 0
                  ? "Ensayar este paso"
                  : step === last - 1
                    ? "Preparar mi intención"
                    : "Probar con un obstáculo"}{" "}
                <ArrowRight size={17} aria-hidden className="shrink-0" />
              </button>
            </>
          )}
          {step > 0 && (
            <button
              type="button"
              className={textButton}
              disabled={busy}
              onClick={() => {
                warn("")
                move(step - 1)
              }}
            >
              <ArrowLeft size={17} aria-hidden /> Volver al paso anterior
            </button>
          )}
        </section>
      </div>
    </div>
  )
}
