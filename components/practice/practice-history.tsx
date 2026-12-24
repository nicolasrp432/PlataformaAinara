"use client"

import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { ArrowRight, Sparkles, History } from "lucide-react"
import { deleteEmotionalRecord, saveEmotionalRecord } from "@/lib/emotional/actions"
import type { SkillProgress } from "@/lib/emotional/progress"
import { useZone } from "@/components/layout/zone"
import { gardenLinks, recentSkillProgress } from "@/lib/garden"
import { GardenBadges, GardenPlant } from "./garden"
import type { EmotionalRecord } from "@/lib/emotional/records"
import {
  feedbackChoices,
  isPracticeDue,
  isSkill,
  practiceCalendar,
  practiceURL,
  reviewChoices,
  skillKeys,
  skills,
  type Skill,
} from "@/lib/practice"
import {
  card,
  Choices,
  eyebrow,
  heading,
  primary,
  secondary,
  subheading,
  textButton,
} from "./controls"
import { GardenLink, PracticeArt, SkillLinks } from "./skill-links"

type Attempt = EmotionalRecord & { payload: { type: Skill; intention: string } }

function dateLabel(record: Attempt) {
  return practiceCalendar(record.payload.timezone, "medium").format(new Date(record.created_at))
}

function Intention({ record }: { record: Attempt }) {
  const { intention, phrase } = record.payload
  return (
    <div className="space-y-2 rounded-2xl bg-[#fff0ce] p-5">
      <p className={eyebrow}>Mi intención</p>
      <p className="whitespace-pre-wrap">{intention}</p>
      {typeof phrase === "string" && phrase && (
        <blockquote className="whitespace-pre-wrap font-display text-xl">«{phrase}»</blockquote>
      )}
    </div>
  )
}

function RemoveAttempt({ record }: { record: Attempt }) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function remove() {
    if (busy) return
    setBusy(true)
    setError("")
    try {
      const result = await deleteEmotionalRecord(record.user_id, {
        id: record.id,
        updated_at: record.updated_at,
      })
      if (result.error) setError(result.error)
      else setConfirming(false)
    } catch {
      setError("No pudimos confirmar el borrado. Vuelve a abrir el jardín.")
    } finally {
      setBusy(false)
    }
  }

  return confirming ? (
    <fieldset disabled={busy} className="space-y-2 rounded-2xl bg-[#ffeadc] p-4">
      <p>¿Eliminar este ensayo y su seguimiento? No podrás recuperarlos.</p>
      {error && <p role="alert">{error}</p>}
      <div className="flex flex-wrap gap-4">
        <button type="button" className={secondary} onClick={() => setConfirming(false)}>
          Cancelar
        </button>
        <button type="button" className={textButton} onClick={remove}>
          {busy ? "Eliminando…" : "Sí, eliminar ensayo"}
        </button>
      </div>
    </fieldset>
  ) : (
    <button type="button" className={textButton} onClick={() => setConfirming(true)}>
      Eliminar ensayo
    </button>
  )
}

function Review({ record, onSaved }: { record: Attempt; onSaved: () => void }) {
  const [review, setReview] = useState("")
  const [feedback, setFeedback] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const type = record.payload.type

  async function saveReview() {
    if (!review || busy) return
    setBusy(true)
    setError("")
    try {
      const result = await saveEmotionalRecord(
        record.user_id,
        "practice",
        {
          ...record.payload,
          review,
          ...(feedback && review === reviewChoices[0] ? { feedback } : {}),
        },
        { id: record.id, updated_at: record.updated_at }
      )
      if (result.record) onSaved()
      else setError(result.error || "No se pudo guardar. Tu respuesta sigue aquí.")
    } catch {
      setError("No pudimos confirmar el guardado. Comprueba tu jardín antes de repetirlo.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="grid items-start gap-5 lg:grid-cols-2">
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <PracticeArt index={skills[type].art} />
          <div>
            <p className={eyebrow}>{dateLabel(record)}</p>
            <h2 className={subheading}>{skills[type].title}</h2>
          </div>
        </div>
        <Intention record={record} />
        <Link href={practiceURL(type)} className={textButton}>
          Ensayar otra vez <ArrowRight size={17} aria-hidden />
        </Link>
      </div>
      <fieldset disabled={busy} className={card}>
        <Choices
          label="Qué ocurrió"
          selected={review}
          options={reviewChoices}
          onSelect={setReview}
        />
        {review === reviewChoices[0] ? (
          <Choices
            label="¿Te sirvió? (opcional)"
            selected={feedback}
            options={feedbackChoices}
            onSelect={(choice) => setFeedback(choice === feedback ? "" : choice)}
          />
        ) : review === reviewChoices[1] ? (
          <p>Lo intentaste. ¿Qué harías un poco más fácil la próxima vez?</p>
        ) : (
          review && <p>Puedes cerrar este seguimiento o volver en otro momento sin guardar.</p>
        )}
        {error && (
          <p role="alert" className="text-sm text-danger-strong">
            {error}
          </p>
        )}
        <button type="button" className={primary} onClick={saveReview} disabled={!review || busy}>
          {busy ? "Guardando…" : "Anotar cómo me fue"}
        </button>
      </fieldset>
    </article>
  )
}

export function PracticeHistory({
  owner,
  view,
  records,
  asOf,
  progress = null,
  focus,
}: {
  progress?: SkillProgress[] | null
  focus?: Skill
  owner: string
  view: "jardin" | "seguimiento"
  records: EmotionalRecord[] | null
  asOf: string
}) {
  const zone = useZone()
  const router = useRouter()
  const [saved, setSaved] = useState<string[]>([])
  if (!records) {
    return (
      <section className={card}>
        <h1 className={heading}>No pudimos abrir tu jardín</h1>
        <p>Prueba de nuevo en un momento. Mientras tanto, puedes practicar sin guardar.</p>
        <button type="button" className={secondary} onClick={() => router.refresh()}>
          Volver a intentar
        </button>
        <SkillLinks />
      </section>
    )
  }

  const attempts = records.filter(
    (record): record is Attempt =>
      record.user_id === owner &&
      record.kind === "practice" &&
      isSkill(record.payload.type) &&
      typeof record.payload.intention === "string" &&
      Number.isFinite(Date.parse(record.created_at))
  )
  const now = new Date(asOf)
  const pending = attempts.filter(
    (record) =>
      record.payload.followup !== false && !record.payload.review && !saved.includes(record.id)
  )
  const due = pending.filter((record) => isPracticeDue(record, now))
  const next = due.find((item) => item.payload.type === focus) ?? due[0]

  if (view === "seguimiento") {
    return (
      <section className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className={eyebrow}>Seguimiento privado</p>
          <GardenLink />
        </div>
        <p role="status">{saved.length > 0 && "Tu revisión está guardada en el jardín."}</p>
        {next ? (
          <>
            <h1 className={heading}>¿Pudiste probarlo?</h1>
            {due.length > 1 && (
              <p className="text-sm">
                Tienes {due.length} intentos para revisar. Hazlo a tu ritmo.
              </p>
            )}
            {[next, ...due.filter((item) => item.id !== next.id)].map((record) => (
              <details
                key={record.id}
                open={record.id === next.id}
                className="space-y-4 border-t border-hairline pt-3"
              >
                <summary className="cursor-pointer py-2 font-semibold">
                  {skills[record.payload.type].title} · {dateLabel(record)}
                </summary>
                <Review record={record} onSaved={() => setSaved((ids) => [...ids, record.id])} />
              </details>
            ))}
          </>
        ) : (
          <div className={card}>
            <PracticeArt index={11} size={86} />
            <h1 className={heading}>{pending.length ? "Vuelve mañana" : "Estás al día"}</h1>
            <p>
              {pending.length
                ? "Podrás revisar las prácticas de hoy a partir de mañana."
                : "Cuando guardes una intención, podrás volver aquí al día siguiente para contar cómo te fue."}
            </p>
            <SkillLinks />
          </div>
        )}
        <Link href="/dashboard" className={textButton}>
          Volver a Hoy
        </Link>
      </section>
    )
  }

  const garden = skillKeys.map(
    (type) =>
      progress?.find((row) => row.skill === type) ??
      recentSkillProgress(type, attempts, reviewChoices, zone)
  )

  return (
    <div className="space-y-6">
      <header className="relative isolate overflow-hidden rounded-xl bg-[#dfeee0] p-5 sm:p-8">
        <Image
          src="/mitra/colinas.webp"
          alt=""
          fill
          sizes="(max-width: 1024px) 100vw, 1024px"
          className="-z-20 object-cover object-[72%_center]"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#fff9e9] via-[#fff9e9]/95 to-[#fff9e9]/65 md:via-[#fff9e9]/85 md:to-transparent" />
        <div className="max-w-md space-y-3 text-sm leading-relaxed sm:text-base">
          <p className={eyebrow}>Academia · Mi jardín</p>
          <h1 className={heading}>Lo que estás cultivando</h1>
          <p>
            Cada habilidad brota cuando guardas un ensayo. Florece al revisar un intento real,
            incluso si te costó.
          </p>
          {!next && pending.length > 0 && (
            <p className="text-sm font-semibold">Mañana podrás revisar tus ensayos de hoy.</p>
          )}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {next ? (
              <Link href={practiceURL("seguimiento")} className={primary}>
                Revisar un intento <ArrowRight size={17} aria-hidden />
              </Link>
            ) : (
              <a href="#habilidades" className={primary}>
                <Sparkles size={16} aria-hidden /> Elegir práctica
              </a>
            )}
            {attempts.length > 0 && (
              <a href="#ensayos" className={textButton}>
                <History size={16} aria-hidden /> Mis ensayos
              </a>
            )}
          </div>
        </div>
      </header>

      {progress === null && (
        <p role="status" className="rounded-2xl bg-[#fff0ce] p-4 text-sm">
          No pudimos consultar los totales. Estos hitos reflejan hasta 60 ensayos recientes.
        </p>
      )}
      <GardenBadges progress={garden} />
      <section
        id="habilidades"
        aria-label="Habilidades"
        className="grid scroll-mt-24 gap-4 lg:grid-cols-2"
      >
        {garden.map((row) => (
          <GardenPlant
            key={row.skill}
            row={row}
            due={due.some((item) => item.payload.type === row.skill)}
            pending={pending.some((item) => item.payload.type === row.skill)}
          />
        ))}
      </section>
      <p className="text-sm">
        Los enlaces a Círculos solo llevan el nombre de la habilidad. Tus palabras se quedan aquí.
      </p>

      {attempts.length > 0 && (
        <section id="ensayos" className={card + " scroll-mt-24"}>
          <h2 className={subheading}>Mis ensayos recientes</h2>
          <p className="text-sm">
            Aquí puedes consultar hasta 60 ensayos recientes. Tus detalles son privados.
          </p>
          {attempts.map((record) => {
            const { type, review, feedback, clarity } = record.payload
            return (
              <details key={record.id} className="space-y-3 border-t border-hairline">
                <summary className="min-h-11 cursor-pointer py-3 font-semibold">
                  {skills[type].title} · {dateLabel(record)}
                  {record.payload.challenge === true && " · Reto"}
                </summary>
                <Intention record={record} />
                {typeof clarity === "string" && <p>¿Tenía más claro qué hacer? {clarity}</p>}
                {typeof review === "string" && review ? (
                  <p>
                    {review}
                    {typeof feedback === "string" && feedback && ` · ${feedback}`}
                  </p>
                ) : record.payload.followup === false ? (
                  <p>Sin seguimiento</p>
                ) : isPracticeDue(record, now) ? (
                  <Link href={gardenLinks(type).review} className={textButton}>
                    Ir a seguimientos
                  </Link>
                ) : (
                  <p>Disponible para revisar mañana</p>
                )}
                <div>
                  <RemoveAttempt record={record} />
                </div>
              </details>
            )
          })}
        </section>
      )}
    </div>
  )
}
