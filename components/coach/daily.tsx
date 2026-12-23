"use client"
import { useState } from "react"
import { Check, ChevronDown, Flag, Trash2 } from "lucide-react"
import { changeChallenge } from "@/app/(platform)/entrenador/actions"
import {
  challengeText,
  nextVariant,
  outcomes,
  type Challenge,
  type ChallengeStatus,
} from "@/lib/emotional/coach"
import { skills, type Skill } from "@/lib/practice"

const control =
  "min-h-11 rounded-full bg-white px-4 py-2 text-sm font-semibold ring-1 ring-[#194d42]/20 hover:bg-[#ffedaa] disabled:opacity-60"
const primary =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#194d42] px-5 py-3 font-semibold text-white hover:bg-[#236c58] disabled:opacity-60"
type Change = Parameters<typeof changeChallenge>[1]

export function DailyChallenge({
  owner,
  day,
  skill,
  brief,
  history,
  record,
}: {
  owner: string
  day: string
  skill: Skill
  brief: boolean
  history: Challenge[]
  record?: Challenge
}) {
  const [pending, setPending] = useState(false)
  const [confirm, remove] = useState(false)
  const [editing, edit] = useState(false)
  const [error, warn] = useState("")
  const [small, shorten] = useState(brief)
  const plan = record ?? { skill, brief: small, variant: nextVariant(day, skill, history) }
  const review = record && record.status !== "planned"
  async function submit(action: Change) {
    if (pending) return
    setPending(true)
    warn("")
    try {
      const result = await changeChallenge(owner, action)
      if (result.error) {
        setPending(false)
        warn(result.error)
        return
      }
      // The session, the week and the active challenge all depend on the same saved result.
      window.location.reload()
    } catch {
      warn("No pudimos comprobar el cambio. Revisa tu reto antes de intentarlo otra vez.")
      setPending(false)
    }
  }
  return (
    <div className="space-y-4">
      <p className="text-sm font-semibold">
        {skills[plan.skill].theme} · {plan.brief ? "Paso pequeño" : "Paso completo"}
      </p>
      <p className="text-lg leading-relaxed">{challengeText(plan)}</p>
      {!record ? (
        <div className="flex flex-wrap items-center gap-3">
          <button
            className={primary}
            disabled={pending}
            onClick={() =>
              submit({ op: "plan", day, skill, variant: plan.variant, brief: plan.brief })
            }
          >
            <Flag size={17} aria-hidden />
            Elegir este reto
          </button>
          <button
            className="min-h-11 text-sm font-semibold underline"
            disabled={pending}
            onClick={() => shorten(!small)}
          >
            {small ? "Ampliar el reto" : "Hacerlo más pequeño"}
          </button>
        </div>
      ) : (
        <>
          {review && (
            <p role="status" className="flex items-center gap-2 text-sm font-semibold">
              <Check size={18} aria-hidden />
              {outcomes[record.status]} · Respuesta guardada
            </p>
          )}
          {confirm ? (
            <div role="group" aria-label="Confirmar eliminación" className="space-y-3">
              <p>¿Eliminar el reto y su respuesta? Conservarás los ensayos de Mi jardín.</p>
              <div className="flex flex-wrap gap-2">
                <button
                  disabled={pending}
                  className={primary}
                  onClick={() => submit({ op: "delete", version: record })}
                >
                  Sí, eliminar reto
                </button>
                <button disabled={pending} className={control} onClick={() => remove(false)}>
                  Cancelar
                </button>
              </div>
            </div>
          ) : (
            <>
              {(!review || editing) && (
                <fieldset disabled={pending} className="min-w-0 space-y-3">
                  <legend className="font-semibold">¿Cómo te fue fuera de Mitra?</legend>
                  <div className="flex flex-wrap gap-2">
                    {(["tried", "difficult", "skipped"] as ChallengeStatus[]).map((status) => (
                      <button
                        key={status}
                        aria-pressed={status === record.status}
                        className={control + " aria-pressed:bg-[#f6d25c]"}
                        onClick={() => submit({ op: "update", version: record, status })}
                      >
                        {outcomes[status]}
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}
              <div className="flex flex-wrap items-center gap-x-4 text-sm">
                {review && (
                  <button
                    className="min-h-11 font-semibold underline"
                    disabled={pending}
                    onClick={() => edit(!editing)}
                  >
                    {editing ? "Cancelar" : "Cambiar respuesta"}
                  </button>
                )}
                <button
                  className="inline-flex min-h-11 items-center gap-1 underline"
                  disabled={pending}
                  onClick={() => remove(true)}
                >
                  <Trash2 size={15} aria-hidden />
                  Eliminar reto
                </button>
              </div>
            </>
          )}
        </>
      )}
      {pending && <p role="status">Guardando…</p>}
      {error && (
        <p role="alert">
          {error}{" "}
          <button className="min-h-11 underline" onClick={() => window.location.reload()}>
            Actualizar
          </button>
        </p>
      )}
    </div>
  )
}
export function PastChallenge({ record, owner }: { record: Challenge; owner: string }) {
  return (
    <details className="border-t py-2">
      <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-2 text-sm">
        <span>
          <strong>
            {new Date(record.day).toLocaleDateString("es-ES", { timeZone: "UTC" })} ·{" "}
            {skills[record.skill].theme}
          </strong>
          <br />
          {outcomes[record.status]}
        </span>
        <ChevronDown size={18} aria-hidden />
      </summary>
      <DailyChallenge
        owner={owner}
        day={record.day}
        skill={record.skill}
        history={[]}
        brief={record.brief}
        record={record}
      />
    </details>
  )
}
