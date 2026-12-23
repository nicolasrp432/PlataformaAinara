"use client"
import { useState } from "react"
import { ArrowRight, PenLine, Check } from "lucide-react"
import { saveEmotionalRecord } from "@/lib/emotional/actions"

const prompts = [
  ["Emociones", "¿Qué emoción se repitió este mes y qué necesitaba en ese momento?"],
  ["Retos", "¿Qué probé en mi día a día y qué me facilitó dar ese paso?"],
  ["Mi rueda", "¿Qué área de mi vida quiero cuidar y cómo sabré que le di espacio?"],
  ["Próximo mes", "¿Qué me gustaría mantener, cambiar o dejar descansar el próximo mes?"],
]

export function MonthReflection({ owner, period }: { owner: string; period: string }) {
  const [index, choose] = useState(0)
  const [drafts, write] = useState<Record<number, string>>({})
  const [saving, setSaving] = useState(false)
  const [error, warn] = useState("")
  const [saved, confirm] = useState(false)
  const text = drafts[index] ?? ""
  async function save() {
    if (saving || saved || !text.trim()) return
    setSaving(true)
    warn("")
    try {
      // Like WeekReflection, this is a private journal entry without a mood.
      const result = await saveEmotionalRecord(owner, "moment", {
        word: "Revisión mensual · " + period,
        context: "Diario",
        note: prompts[index][1] + "\n" + text.trim(),
      })
      if (result.record) {
        confirm(true)
        write((previous) => ({ ...previous, [index]: "" }))
      } else warn(result.error || "Comprueba el diario antes de volver a guardar.")
    } catch {
      warn("No se pudo confirmar. Comprueba el diario antes de repetir el guardado.")
    } finally {
      setSaving(false)
    }
  }
  return (
    <section id="revision" className="scroll-mt-24 space-y-4 rounded-xl bg-[#eee9f9] p-5 sm:p-7">
      <h2 className="flex items-center gap-2 font-display text-2xl sm:text-3xl">
        <PenLine size={22} aria-hidden />
        Mi reflexión mensual
      </h2>
      <p className="text-sm">
        {period} · La pregunta que elijas y tu respuesta se guardan en privado con la fecha de hoy.
        Solo tú puedes verlas en el diario.
      </p>
      {saved ? (
        <div className="space-y-3">
          <p role="status" className="flex items-center gap-2 font-semibold">
            <Check size={18} aria-hidden />
            Reflexión mensual guardada.
          </p>
          <div className="flex flex-wrap gap-3">
            <a
              href="/reflexion#momentos"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#194d42] px-4 font-semibold text-white"
            >
              Ver mi diario <ArrowRight size={17} aria-hidden />
            </a>
            <button
              type="button"
              className="min-h-11 font-semibold underline"
              onClick={() => confirm(false)}
            >
              Escribir otra reflexión
            </button>
          </div>
        </div>
      ) : (
        <fieldset disabled={saving} className="min-w-0 space-y-4">
          <legend className="sr-only">Elige una pregunta</legend>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {prompts.map(([title], i) => (
              <button
                type="button"
                key={title}
                aria-pressed={i === index}
                onClick={() => {
                  choose(i)
                  warn("")
                }}
                className="min-h-11 rounded-[18px] bg-white px-2 py-2 text-sm font-semibold sm:px-4 aria-pressed:bg-[#194d42] aria-pressed:text-white"
              >
                {title}
                {drafts[i]?.trim() ? " · borrador" : ""}
              </button>
            ))}
          </div>
          <label className="block font-semibold">
            {prompts[index][1]}
            <textarea
              rows={4}
              maxLength={1500}
              placeholder="Quiero recordar…"
              value={text}
              onChange={(e) => write({ ...drafts, [index]: e.target.value })}
              className="mt-2 block w-full resize-y rounded-xl border border-forest/25 bg-[#fffdf9] p-4 font-normal"
            />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm">Los borradores se pierden al salir o cambiar de mes.</span>
            <button
              type="button"
              disabled={saving || !text.trim()}
              onClick={save}
              className="min-h-12 w-full rounded-full bg-[#194d42] px-4 py-2 text-sm font-semibold sm:w-auto text-white disabled:opacity-60"
            >
              {saving ? "Guardando…" : "Guardar reflexión en el diario"}
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
        </fieldset>
      )}
    </section>
  )
}
