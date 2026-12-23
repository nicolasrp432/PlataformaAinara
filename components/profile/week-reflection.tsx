"use client"
import { useState } from "react"
import Link from "next/link"
import { ArrowRight, PenLine, Check } from "lucide-react"
import { saveEmotionalRecord } from "@/lib/emotional/actions"

const prompts = [
  ["Un cambio", "¿En qué situación reaccioné de otra manera esta semana?"],
  ["Mi cuerpo", "¿Qué noté en el cuerpo y qué necesitaba en ese momento?"],
  ["Una excepción", "¿Cuándo fue diferente de lo que suelo esperar de mí?"],
  ["Próximo paso", "¿Qué quiero volver a probar y en qué momento?"],
]
export function WeekReflection({ owner, period }: { owner: string; period: string }) {
  const [index, choose] = useState(0)
  const [drafts, set] = useState<Record<number, string>>({})
  const [saving, pending] = useState(false)
  const [error, warn] = useState("")
  const [saved, confirm] = useState(false)
  const text = drafts[index] ?? ""
  async function save() {
    if (saved || saving || !text.trim()) return
    pending(true)
    warn("")
    try {
      const result = await saveEmotionalRecord(owner, "moment", {
        word: "Revisión semanal · " + period,
        context: "Diario",
        note: prompts[index][1] + "\n" + text.trim(),
      })
      if (result.record) {
        confirm(true)
        set((current) => ({ ...current, [index]: "" }))
      } else warn(result.error || "Revisa el diario antes de volver a intentarlo.")
    } catch {
      warn("No se pudo confirmar. Comprueba el diario antes de repetir el guardado.")
    } finally {
      pending(false)
    }
  }
  return (
    <section id="revision" className="scroll-mt-24 space-y-4 rounded-3xl bg-[#eee9f9] p-5 sm:p-7">
      <h2 className="flex items-center gap-2 font-display text-3xl">
        <PenLine size={22} aria-hidden />
        Mi reflexión semanal
      </h2>
      <p className="text-sm">
        {period} · Elige una pregunta. Se guardará en el diario solo con tu respuesta, en privado.
      </p>
      {saved ? (
        <div role="status" className="space-y-3">
          <p className="flex items-center gap-2 font-semibold">
            <Check size={18} aria-hidden />
            Revisión guardada en tu diario.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#194d42] px-4 font-semibold text-white"
              href="/reflexion#momentos"
            >
              Ver mi diario <ArrowRight size={17} aria-hidden />
            </Link>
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
          <legend className="sr-only">En qué quiero fijarme</legend>
          <div className="flex flex-wrap gap-2">
            {prompts.map(([title], i) => (
              <button
                type="button"
                key={title}
                aria-pressed={i === index}
                onClick={() => {
                  choose(i)
                  warn("")
                }}
                className="min-h-11 rounded-full bg-white px-4 text-sm font-semibold aria-pressed:bg-[#194d42] aria-pressed:text-white"
              >
                {title}
                {drafts[i]?.trim() ? " · borrador" : ""}
              </button>
            ))}
          </div>
          <label className="block font-semibold">
            {prompts[index][1]}
            <textarea
              className="mt-2 block w-full resize-y rounded-xl border border-forest/25 bg-[#fffdf9] p-4 font-normal"
              value={text}
              onChange={(e) => set({ ...drafts, [index]: e.target.value })}
              rows={3}
              maxLength={1500}
              placeholder="Algo que quiero recordar…"
            />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm">Los borradores se pierden al salir o cambiar de semana.</span>
            <button
              type="button"
              disabled={!text.trim() || saving}
              onClick={save}
              className="min-h-12 rounded-full bg-[#194d42] px-5 font-semibold text-white disabled:opacity-60"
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
