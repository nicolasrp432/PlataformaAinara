"use client"

import Image from "next/image"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { Check, ChevronDown, Sprout } from "lucide-react"
import { type EmotionalRecord, field } from "@/lib/emotional/records"
import { saveEmotionalRecord } from "@/lib/emotional/actions"
import { goalBySkill } from "@/lib/itinerary"

const goals = Object.values(goalBySkill)
function TodayDate() {
  const [date, setDate] = useState("Hoy")
  useEffect(() => {
    const update = () =>
      setDate(
        new Date().toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })
      )
    update()
    window.addEventListener("focus", update)
    return () => window.removeEventListener("focus", update)
  }, [])
  return (
    <p className="text-xs font-semibold text-[#405948] first-letter:uppercase sm:text-sm">{date}</p>
  )
}

export function FocusCard({
  name,
  owner,
  latest,
  children,
}: {
  name: string
  owner: string
  latest: EmotionalRecord | null | undefined
  children: ReactNode
}) {
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")
  const [current, setCurrent] = useState(latest)
  const goal = current ? field(current.payload, "text") : ""
  async function save(text: string) {
    if (pending) return
    setError("")
    setPending(true)
    try {
      const result = await saveEmotionalRecord(
        owner,
        "intention",
        text && current ? { ...current.payload, text } : { text },
        current || undefined
      )
      if (result.record) {
        setCurrent(result.record)
        setOpen(false)
        trigger.current?.focus()
      } else setError(result.error || "Revisa tu conexión.")
    } catch {
      setError("No se pudo confirmar el cambio. Vuelve a intentarlo.")
    } finally {
      setPending(false)
    }
  }
  return (
    <div className="grid min-w-0 items-start gap-4 text-forest lg:grid-cols-2 lg:gap-5">
      <div className="min-w-0 space-y-3">
        <header
          data-tour="dashboard-header"
          className="relative isolate flex min-h-40 flex-col items-start justify-center overflow-hidden rounded-3xl bg-[#fff1d2] p-5 sm:min-h-56 sm:p-7"
        >
          <Image
            priority
            unoptimized
            src="/mitra/colinas.webp"
            alt=""
            fill
            className="-z-20 object-cover object-[75%_60%]"
          />
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-[linear-gradient(100deg,#fff1d2_8%,#fff1d2ed_37%,#fff1d2b8_52%,transparent_73%)]"
          />
          <div className="w-2/3 sm:w-3/5">
            <TodayDate />
            <h1 className="mt-1 font-display text-3xl leading-tight tracking-tight text-forest sm:text-4xl xl:text-5xl">
              Hola{name ? ", " + name : ""}.
            </h1>
          </div>
          {latest === null ? (
            <p role="status" className="mt-4 rounded-xl bg-white px-3 py-2 text-sm">
              No se pudo cargar tu intención.
            </p>
          ) : (
            <button
              ref={trigger}
              aria-expanded={open}
              aria-controls={open ? "intenciones" : undefined}
              onClick={() => setOpen(!open)}
              className="mt-4 flex min-h-11 max-w-[72%] items-center gap-2 rounded-3xl bg-[#194d42] px-3 py-2 text-left text-xs font-semibold text-white hover:bg-[#10382f] sm:px-4 sm:text-sm"
            >
              <Sprout className="shrink-0 text-[#ffe088]" size={17} aria-hidden />
              {goal ? "Tu intención · " + goal : "Elige tu intención"}
              <ChevronDown
                className={open ? "shrink-0 rotate-180" : "shrink-0"}
                size={15}
                aria-hidden
              />
            </button>
          )}
        </header>
        {open && (
          <fieldset id="intenciones" disabled={pending} className="rounded-3xl bg-white p-4">
            <legend className="rounded-full bg-white px-2 text-sm font-semibold">
              ¿Qué te gustaría entrenar?
            </legend>
            <div className="grid grid-cols-2 gap-2">
              {goals.map((item) => (
                <button
                  key={item}
                  aria-pressed={item === goal}
                  onClick={() => save(item)}
                  className="flex min-h-11 items-center gap-1 rounded-xl bg-[#eff5eb] px-3 text-left text-sm hover:bg-[#dfecdc] aria-pressed:bg-[#f6d25c]"
                >
                  {item === goal && <Check size={16} aria-hidden />}
                  {item}
                </button>
              ))}
            </div>
            {goal && (
              <button onClick={() => save("")} className="mt-2 min-h-11 text-sm underline">
                Quitar intención
              </button>
            )}
            {pending && (
              <p role="status" className="mt-2 text-sm">
                Guardando…
              </p>
            )}
            {error && (
              <p role="alert" className="mt-2 text-sm text-red-800">
                {error}
              </p>
            )}
          </fieldset>
        )}
      </div>
      {children}
    </div>
  )
}
