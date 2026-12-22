"use client"

import { useMemo, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, Feather, Moon, Sun } from "lucide-react"
import { saveEmotionalRecord } from "@/lib/emotional/actions"
import type { NatalChartRecord } from "@/types"
import { practices, practicePath, themes, questionMoment, type Theme } from "./map-content"
import { ChartWheel } from "./chart-wheel"
import { explore, explanation, type Group } from "./chart-exploration"

export function ChartReflection({ chart, owner }: { chart: NatalChartRecord | null; owner: string }) {
  const groups = useMemo(() => explore(chart), [chart])
  const [active, setActive] = useState<Group>("Símbolos")
  const [index, setIndex] = useState(0)
  const [saved, setSaved] = useState<Theme[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const categories = (Object.keys(groups) as Group[]).filter(key => groups[key].length)
  const group = groups[active].length ? active : categories[0]
  const entries = groups[group]
  const current = entries?.[index] ?? entries?.[0]
  if (!current) return <p role="status">No hay posiciones para mostrar. Puedes volver a calcular tu carta.</p>
  const selected = current.theme
  const prompt = themes[selected]
  const added = saved.includes(selected)
  const nextPrompt = entries.findIndex((entry, i) => i > index && entry.theme !== selected)
  const alternate = nextPrompt === -1 ? entries.findIndex(entry => entry.theme !== selected) : nextPrompt

  function choose(key: Group, position: number) {
    setActive(key)
    setIndex(position)
    setError("")
  }

  async function saveQuestion() {
    if (busy || added) return
    setBusy(true)
    setError("")
    try {
      const result = await saveEmotionalRecord(owner, "moment", questionMoment(selected))
      if (result.record) setSaved(previous => [...previous, selected])
      else setError(result.error || "No se pudo guardar la pregunta. Vuelve a intentarlo.")
    } catch {
      setError("Se interrumpió la conexión. Comprueba tu diario antes de reintentar.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="grid overflow-hidden rounded-3xl bg-[#eee9f9] text-[#193f38] md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <div className="relative grid min-h-40 place-items-center overflow-hidden bg-[#1a2945] p-4 text-white">
        <Image src="/mitra/noche.webp" alt="" fill sizes="(max-width: 760px) 100vw, 460px" className="object-cover" />
        {chart?.planets?.length ? (
          <figure className="relative w-full max-w-[390px] rounded-3xl bg-[#131e37]/85 p-2 text-center">
            <ChartWheel chart={chart} selected={current} />
            <figcaption className="px-3 pb-3 text-sm text-[#fff5cc]">
              {current.title} · {current.detail}
            </figcaption>
          </figure>
        ) : (
          <p className="relative self-end rounded-2xl bg-[#131e37]/85 p-4 text-sm">
            Si desconoces la hora de nacimiento, puedes explorar las preguntas sin calcular tu carta.
          </p>
        )}
      </div>
      <div className="space-y-4 p-5 sm:p-6">
        <h3 className="font-serif text-2xl">{chart ? "Explorar mi carta" : "Elige un símbolo"}</h3>
        {chart && (
          <div className="flex flex-wrap gap-1" role="group" aria-label="Explorar por">
            {categories.map(key => <button type="button" key={key} disabled={busy} aria-pressed={group === key}
              onClick={() => choose(key, 0)}
              className={`min-h-11 rounded-xl px-3 text-sm font-semibold hover:underline ${group === key ? "bg-[#193f38] text-white" : "bg-white"}`}>
              {key}
            </button>)}
          </div>
        )}
        {group === "Símbolos" ? (
          <div className="flex flex-wrap gap-2">
            {entries.map((item, i) => {
              const Icon = item.theme === "Sol" ? Sun : item.theme === "Luna" ? Moon : ArrowUpRight
              return (
                <button type="button" key={item.theme} disabled={busy} aria-pressed={item === current}
                  onClick={() => choose(group, i)}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-full border border-[#193f38]/20 px-3 text-sm font-medium hover:border-[#193f38] ${item === current ? "bg-[#193f38] text-white" : "bg-white"}`}>
                  <Icon size={17} aria-hidden /> {item.title}
                </button>
              )
            })}
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-sm">{explanation[group]}</p>
            <select className="block min-h-12 w-full rounded-xl border border-[#193f38]/20 bg-white px-2 font-semibold"
              value={entries.indexOf(current)} aria-label={group} disabled={busy}
              onChange={event => choose(group, Number(event.target.value))}>
              {entries.map((item, i) => <option key={i} value={i}>{item.title}</option>)}
            </select>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <button type="button" className="flex min-h-11 items-center gap-1 font-semibold hover:underline disabled:opacity-50"
                onClick={() => choose(group, index - 1)} disabled={busy || index === 0}>
                <ChevronLeft size={16} aria-hidden /> Anterior
              </button>
              <span>{index + 1} de {entries.length}</span>
              <button type="button" className="flex min-h-11 items-center gap-1 font-semibold hover:underline disabled:opacity-50"
                onClick={() => choose(group, index + 1)} disabled={busy || index >= entries.length - 1}>
                Siguiente <ChevronRight size={16} aria-hidden />
              </button>
            </div>
            <div role="status" className="text-sm">
              <span className="font-semibold">{current.title}</span> · {current.detail}
            </div>
          </div>
        )}
        <div aria-live="polite" className="space-y-2">
          <p className="flex items-center gap-2 font-semibold"><Feather size={17} aria-hidden /> {prompt.focus}</p>
          <p className="font-serif text-2xl leading-snug">{prompt.question}</p>
        </div>
        <p className="text-sm">Puedes llevar esta pregunta al diario sin compartir la carta, el signo ni tus datos de nacimiento.</p>
        {added ? (
          <div role="status">
            <Link href="/reflexion#momentos" className="inline-flex min-h-11 items-center gap-2 font-semibold underline">
              Pregunta guardada · Abrir el diario <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
        ) : (
          <button type="button" onClick={saveQuestion} disabled={busy}
            className="min-h-12 rounded-full bg-[#ffda64] px-5 font-semibold hover:bg-[#ffce37] disabled:opacity-70">
            {busy ? "Guardando…" : "Guardar solo la pregunta"}
          </button>
        )}
        <div className="flex flex-wrap gap-x-4 text-sm">
          <Link href={practicePath(selected)} className="inline-flex min-h-11 items-center gap-2 font-semibold underline">
            {practices[prompt.skill]} <ArrowRight size={16} aria-hidden />
          </Link>
          {alternate !== -1 && <button type="button" className="min-h-11 underline" disabled={busy}
            onClick={() => choose(group, alternate)}>
            Ver otra pregunta
          </button>}
        </div>
        {error && <p role="alert">{error}</p>}
      </div>
    </section>
  )
}
