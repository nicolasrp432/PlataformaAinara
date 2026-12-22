"use client"

import Image from "next/image"
import Link from "next/link"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { ArrowRight, Check, ChevronDown, History, Sprout } from "lucide-react"
import { type EmotionalRecord, field } from "@/lib/emotional/records"
import { saveEmotionalRecord } from "@/lib/emotional/actions"
import { goalBySkill, planFrom } from "@/lib/itinerary"
import { isSkill, skills, practiceURL } from "@/lib/practice"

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
  due,
  children,
}: {
  name: string
  owner: string
  latest: EmotionalRecord | null | undefined
  due?: unknown
  children: ReactNode
}) {
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")
  const [current, setCurrent] = useState(latest)
  const goal = current ? field(current.payload, "text") : ""
  const type = planFrom(current?.payload).skill
  const review = isSkill(due)
  const practice = review ? due : type
  const destination = review ? "seguimiento" : practice || "jardin"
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
    <div className="grid min-w-0 items-start gap-4 text-[#193f38] lg:grid-cols-2 lg:gap-5">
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
            <h1 className="mt-1 font-display text-3xl font-semibold leading-tight tracking-tight text-[#193f38] sm:text-4xl xl:text-5xl">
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
                  className="flex min-h-11 items-center gap-1 rounded-xl bg-[#eff5eb] px-3 text-left text-sm hover:bg-[#dfecdc] aria-pressed:bg-[#ffdc68]"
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
      <section className="flex flex-col gap-4 rounded-3xl bg-white p-5 sm:p-6 lg:col-span-2 lg:flex-row lg:items-center lg:gap-6">
        <Image
          unoptimized
          src={"/mitra/" + (practice ? skills[practice].art : 9) + ".webp"}
          width={96}
          height={96}
          alt=""
          className="hidden shrink-0 lg:block"
        />
        <div className="min-w-0 grow">
          <div className="mb-1 flex items-center gap-2 text-xs font-bold text-[#45685a]">
            <History size={16} aria-hidden />
            {review ? "Para retomar" : "Tu próxima práctica"}
          </div>
          <h2 className="font-display text-2xl text-[#193f38] sm:text-3xl">
            {review ? "¿Cómo te fue?" : practice ? skills[practice].title : "Ensaya a tu ritmo"}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-[#486156]">
            {review
              ? "Retoma «" + skills[due].title + "». Puedes pasar si no se dio la ocasión."
              : practice
                ? "Dedica " +
                  skills[practice].minutes +
                  " min a probar tu intención en una situación cotidiana."
                : "Pide tiempo para decidir, busca apoyo o aprende a disfrutar de algo que salió bien."}
          </p>
        </div>
        <div className="flex flex-col items-center gap-1 text-sm sm:flex-row sm:gap-5 lg:shrink-0 lg:flex-col lg:gap-1">
          <Link
            href={practiceURL(destination) + (review ? "&habilidad=" + due : "")}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#ffdc68] px-5 py-3 font-bold hover:bg-[#ffce37] sm:w-auto lg:w-full"
          >
            {review ? "Contar cómo me fue" : practice ? "Empezar práctica" : "Explorar mi jardín"}
            <ArrowRight size={17} aria-hidden />
          </Link>
          <Link
            href="/itinerario"
            className="flex min-h-11 items-center font-semibold underline-offset-4 hover:underline"
          >
            {type ? "Ver mi itinerario" : "Personalizar mi itinerario"}
          </Link>
        </div>
      </section>
    </div>
  )
}
