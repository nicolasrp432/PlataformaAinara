"use client"
import { useState, useEffect } from "react"
import Link from "next/link"
import Image from "next/image"
import { LockKeyhole, ChartNoAxesCombined } from "lucide-react"
import { field, type EmotionalRecord } from "@/lib/emotional/records"
import { weeklyPattern, moods } from "@/lib/emotional/moments"
import { deleteEmotionalRecord, saveEmotionalRecord } from "@/lib/emotional/actions"

function Entry({ record }: { record: EmotionalRecord }) {
  const [mode, change] = useState<"read" | "edit" | "delete">("read")
  const [text, write] = useState(field(record.payload, "note"))
  const [error, warn] = useState("")
  const [busy, wait] = useState(false)
  const [zone, setZone] = useState("UTC")
  useEffect(() => setZone(Intl.DateTimeFormat().resolvedOptions().timeZone), [])
  const value = (key: string) => field(record.payload, key)
  const art = moods.indexOf(value("mood"))
  const when = new Date(record.created_at).toLocaleString("es-ES", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: zone,
  })
  async function submit() {
    wait(true)
    warn("")
    try {
      const rev = { id: record.id, updated_at: record.updated_at }
      const result =
        mode === "edit"
          ? await saveEmotionalRecord(
              record.user_id,
              "moment",
              { ...record.payload, note: text.trim() },
              rev
            )
          : await deleteEmotionalRecord(record.user_id, rev)
      if (result.error) warn(result.error)
      else change("read")
    } catch {
      warn("No pudimos confirmar el cambio. Revisa tu conexión.")
    } finally {
      wait(false)
    }
  }
  return (
    <details className="rounded-2xl border bg-[#fffdf9] px-4 py-2">
      <summary className="flex min-h-14 cursor-pointer items-center gap-3">
        <Image
          unoptimized
          src={"/mitra/" + (art < 0 ? 6 : art) + ".webp"}
          alt=""
          width={50}
          height={50}
          className="mix-blend-multiply"
        />
        <span className="grow">
          <strong className="block">{value("word") || value("mood") || "Reflexión"}</strong>
          <time className="text-sm" dateTime={record.created_at}>
            {when}
          </time>
        </span>
        <span className="text-sm font-bold">Detalles</span>
      </summary>
      <fieldset disabled={busy} className="min-w-0 space-y-3 pb-2 pt-4">
        <p className="text-sm font-bold">
          {["mood", "intensity", "zone", "sensation", "context", "need"]
            .map(value)
            .filter(Boolean)
            .join(" · ")}
        </p>
        {mode === "read" ? (
          <>
            {value("note") && <p className="whitespace-pre-wrap">{value("note")}</p>}
            <div className="flex flex-wrap gap-5 text-sm font-bold">
              <button className="min-h-11 underline" onClick={() => change("edit")}>
                Editar nota
              </button>
              <button className="min-h-11 text-red-800" onClick={() => change("delete")}>
                Eliminar momento
              </button>
            </div>
          </>
        ) : (
          <>
            {mode === "edit" ? (
              <label className="block font-semibold">
                Nota privada
                <textarea
                  className="mt-2 block w-full rounded-xl border p-3 font-normal"
                  rows={4}
                  maxLength={2000}
                  value={text}
                  onChange={(e) => write(e.target.value)}
                />
              </label>
            ) : (
              <p>¿Eliminar este momento y su nota? No se podrá recuperar.</p>
            )}
            <div className="flex flex-wrap gap-4 text-sm font-bold">
              <button
                className="min-h-11 rounded-full bg-[#1d5144] px-4 text-white"
                onClick={submit}
              >
                {busy ? "Un momento…" : mode === "edit" ? "Guardar cambios" : "Sí, eliminar"}
              </button>
              <button
                className="min-h-11"
                onClick={() => {
                  write(value("note"))
                  change("read")
                  warn("")
                }}
              >
                Cancelar
              </button>
            </div>
          </>
        )}
        {error && (
          <p role="alert" className="text-red-800">
            {error}
          </p>
        )}
      </fieldset>
    </details>
  )
}

export function MomentJournal({
  records,
  now,
}: {
  records: EmotionalRecord[] | null
  now: number
}) {
  const [limit, more] = useState(3)
  const pattern = weeklyPattern(records || [], now)
  const ex = pattern.example
  return (
    <section
      id="momentos"
      className="col-span-full min-w-0 scroll-mt-20 space-y-4 text-[#193f38] [overflow-wrap:anywhere]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-display text-3xl">
          <LockKeyhole size={19} /> Mis momentos
        </h2>
        <div className="flex flex-wrap items-center gap-x-4 text-sm font-bold">
          <a className="py-3 underline" href="#today-editor">
            Reflexión del día
          </a>
          <Link className="rounded-full bg-[#ffdc68] px-4 py-3" href="/momento?modo=rapido">
            ＋ Registro rápido
          </Link>
        </div>
      </div>
      {!records ? (
        <p role="alert">No se han podido consultar tus momentos. Vuelve a cargar la página.</p>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[1.4fr_1fr]">
          <div className="min-w-0 space-y-2">
            {!records.length && (
              <p className="rounded-2xl border bg-[#fffdf9] p-5">
                Puedes guardar varios momentos en un día. Cada uno tendrá su propia nota privada.
              </p>
            )}
            {records.slice(0, limit).map((r) => (
              <Entry key={r.id + r.updated_at} record={r} />
            ))}
            <div className="flex flex-wrap gap-4 text-sm font-bold">
              <Link className="py-3 hover:underline" href="/momento">
                Registro guiado →
              </Link>
              {limit < records.length && (
                <button className="min-h-11 underline" onClick={() => more(limit + 10)}>
                  Ver anteriores
                </button>
              )}
            </div>
          </div>
          <div id="patrones" className="scroll-mt-20 space-y-3 rounded-3xl bg-[#e1efe2] p-5">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest">
              <ChartNoAxesCombined size={17} /> Últimos 7 días
            </p>
            <h3 className="font-display text-2xl">
              {pattern.total === 1
                ? "1 momento emocional"
                : pattern.total + " momentos emocionales"}
            </h3>
            <p>
              {ex ? (
                <>
                  En {ex.entries} de tus {pattern.withContext} registros con contexto elegiste «
                  {ex.context}». En {ex.count} de esos {ex.entries} apareció «{ex.mood}».
                </>
              ) : pattern.withContext ? (
                "Podrás comparar cuando tengas al menos tres registros con contexto y se repita alguna situación."
              ) : (
                "Añade la situación en el registro guiado para explorar qué emociones aparecen en cada contexto."
              )}
            </p>
            {ex && (
              <p className="text-sm">
                Es una coincidencia, no una causa. ¿Qué cambió de una ocasión a otra?
              </p>
            )}
            <a className="inline-block py-2 font-bold hover:underline" href="/mi-mapa/evolucion#patrones">
              Comparar mis semanas →
            </a>
            {records.length === 200 && (
              <p className="text-xs">Resumen e historial de los últimos 200 momentos.</p>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
