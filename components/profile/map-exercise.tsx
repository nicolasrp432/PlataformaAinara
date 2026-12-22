"use client"

import { useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowRight, Check, History, Lightbulb, LockKeyhole } from "lucide-react"
import { deleteEmotionalRecord, saveEmotionalRecord } from "@/lib/emotional/actions"
import type { EmotionalRecord } from "@/lib/emotional/records"
import { exercises, mapAnswers, type MapSection } from "./map-content"

export function MapExercise({ owner, section, history }: {
  owner: string
  section: MapSection
  history: EmotionalRecord[] | null
}) {
  const exercise = exercises[section]
  const [values, setValues] = useState<Record<string, string>>({})
  const [recent, setRecent] = useState(history ?? [])
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState("")
  const [error, setError] = useState("")
  const answers = mapAnswers(section, values)
  const hasAnswers = Object.keys(answers).length > 0

  function change(id: string, value: string) {
    setValues(current => ({ ...current, [id]: value }))
    setSaved("")
    setError("")
  }

  async function save() {
    if (!history || busy || !hasAnswers || saved) return
    setBusy(true)
    setError("")
    try {
      const { record, error } = await saveEmotionalRecord(owner, "map", { section, ...answers })
      if (!record) {
        setError(error || "No se pudo guardar. Vuelve a intentarlo.")
        return
      }
      setRecent(current => [record, ...current.filter(row => row.id !== record.id)])
      setSaved(record.id)
    } catch {
      setError("Se interrumpió la conexión. Comprueba tus observaciones antes de reintentar.")
    } finally {
      setBusy(false)
    }
  }

  function removeFromHistory(id: string) {
    setRecent(current => current.filter(row => row.id !== id))
    if (saved === id) {
      setSaved("")
      setValues({})
    }
  }

  return (
    <div className="space-y-5">
      <header className="max-w-2xl space-y-2">
        <p className="text-xs font-bold uppercase tracking-[.15em]">{section}</p>
        <h1 className="font-serif text-4xl sm:text-5xl">{exercise.title}</h1>
        <p>{exercise.guide}</p>
        <p className="text-sm">Puedes omitir preguntas o volver a pulsar una respuesta para quitarla.</p>
      </header>

      <div className="grid items-start gap-5 text-[#193f38] lg:grid-cols-[1.25fr_1fr]">
        <div className={`divide-y divide-[#193f38]/15 rounded-3xl px-5 sm:px-7 ${section === "temperamento" ? "bg-[#eee9f9]" : "bg-[#dfeee0]"}`}>
          {exercise.fields.map(({ id, label, question, choices }) => (
            <div key={id} className="py-5">
              <fieldset disabled={busy} className="min-w-0">
                <legend className="mb-3">
                  <span className="mb-1 block text-xs font-bold uppercase tracking-wider">{label}</span>
                  <span className="font-medium">{question}</span>
                </legend>
                <div className="flex flex-wrap gap-2">
                  {choices.map(choice => {
                    const active = answers[id] === choice
                    return (
                      <button key={choice} type="button" aria-pressed={active}
                        onClick={() => change(id, active ? "" : choice)}
                        className={`inline-flex min-h-11 items-center gap-1 rounded-full border border-[#193f38]/20 px-4 text-sm font-medium hover:border-[#193f38] ${active ? "bg-[#193f38] text-white" : "bg-white/90"}`}>
                        {active && <Check size={15} aria-hidden />}{choice}
                      </button>
                    )
                  })}
                </div>
              </fieldset>
            </div>
          ))}
        </div>

        <div className="space-y-4">
          <section className="space-y-4 rounded-3xl bg-[#fff1bf] p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <Image src={`/mitra/${exercise.art}.webp`} width={72} height={72} alt="" className="size-16 object-contain mix-blend-multiply" />
              <label htmlFor="observation" className="font-serif text-2xl">{exercise.note}</label>
            </div>
            {section === "temperamento" && answers.recovery && answers.recovery !== "No lo sé" && (
              <p className="flex items-center gap-2 font-semibold"><Lightbulb size={18} aria-hidden /> Quiero probar «{answers.recovery}».</p>
            )}
            <p className="text-sm" id="observation-hint">{exercise.hint}</p>
            <textarea id="observation" aria-describedby="observation-hint" rows={4} maxLength={1000}
              value={values.note ?? ""} onChange={event => change("note", event.target.value)}
              placeholder="Escribe si te apetece…" disabled={busy}
              className="block w-full resize-y rounded-2xl border border-[#193f38]/30 bg-[#fffdf9] p-3 placeholder:text-[#56665f]" />
            <p className="flex items-start gap-2 text-sm"><LockKeyhole className="mt-0.5 shrink-0" size={16} aria-hidden />Cada vez que guardes se añadirá una observación privada a Mi mapa.</p>
            {!history ? <p role="alert">No se pudo abrir tu historial. Puedes explorar las preguntas, pero tendrás que recargar la página para poder guardar.</p> :
              <button type="button" disabled={busy || !hasAnswers || Boolean(saved)} onClick={save}
                className="min-h-12 w-full rounded-full bg-[#193f38] px-4 font-semibold text-white hover:bg-[#26594e] disabled:opacity-60">
                {busy ? "Guardando…" : saved ? "Observación guardada" : "Guardar observación"}
              </button>}
            <div role="status" className="empty:hidden">
              {saved && <>
                <p>Guardado en Mi mapa. Puedes revisar tus respuestas en las observaciones recientes.</p>
                <a href="/acompanamiento#recorrido" className="flex min-h-11 items-center gap-1 font-semibold underline">Continuar mi recorrido <ArrowRight size={16} aria-hidden /></a>
                <a href="/mi-mapa/evolucion#observaciones" className="flex min-h-11 items-center gap-1 font-semibold underline">Comparar mis semanas <ArrowRight size={16} aria-hidden /></a>
                <button type="button" className="min-h-11 font-semibold underline" onClick={() => { setSaved(""); setValues({}) }}>
                  Empezar otra observación
                </button>
              </>}
            </div>
            {error && <p role="alert">{error}</p>}
          </section>

          <p className="text-sm dark:text-foreground">{exercise.privacy}</p>
          <Link href={exercise.next.href} className="inline-flex min-h-11 items-center gap-2 font-semibold hover:underline dark:text-foreground">
            {exercise.next.label} <ArrowRight size={17} className="shrink-0" aria-hidden />
          </Link>
          {recent.length > 0 && (
            <section className="rounded-3xl border border-[#193f38]/15 bg-[#fffdf9] p-5">
              <h2 className="mb-2 flex items-center gap-2 font-serif text-xl"><History size={18} aria-hidden /> Observaciones recientes</h2>
              {recent.map(entry => {
                const previous = mapAnswers(section, entry.payload)
                return (
                  <details key={entry.id} className="border-t border-[#193f38]/10">
                    <summary className="cursor-pointer py-3 text-sm font-semibold">
                      <time dateTime={entry.created_at} suppressHydrationWarning>
                        {new Date(entry.created_at).toLocaleString("es", { dateStyle: "long", timeStyle: "short" })}
                      </time>
                    </summary>
                    <dl className="space-y-1 pb-3 text-sm">
                      {exercise.fields.map(field => previous[field.id] && (
                        <div key={field.id} className="flex flex-wrap justify-between gap-1">
                          <dt>{field.label}</dt><dd className="font-medium">{previous[field.id]}</dd>
                        </div>
                      ))}
                      {previous.note && <div><dt className="sr-only">{exercise.note}</dt><dd className="whitespace-pre-line pt-2">{previous.note}</dd></div>}
                    </dl>
                    <RemoveObservation owner={owner} entry={entry} onDelete={removeFromHistory} />
                  </details>
                )
              })}
            </section>
          )}
        </div>
      </div>
    </div>
  )
}

function RemoveObservation({ owner, entry, onDelete }: {
  owner: string
  entry: EmotionalRecord
  onDelete: (id: string) => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function remove() {
    if (busy || !window.confirm("¿Eliminar esta observación privada de Mi mapa? La eliminación es permanente.")) return
    setBusy(true)
    setError("")
    try {
      const { error } = await deleteEmotionalRecord(owner, { id: entry.id, updated_at: entry.updated_at })
      if (error) setError(error)
      else onDelete(entry.id)
    } catch {
      setError("No se pudo confirmar la eliminación. Revisa tu historial.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <button type="button" className="min-h-11 text-sm font-semibold text-[#9b372b] underline" disabled={busy} onClick={remove}>
        {busy ? "Eliminando…" : "Eliminar observación"}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
