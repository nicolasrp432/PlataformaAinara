"use client"

import Image from "next/image"
import Link from "next/link"
import { useState, useRef, useEffect } from "react"
import {
  ArrowRight,
  ChevronLeft,
  LockKeyhole,
  Wind,
  Check,
  Plus,
  ChevronRight,
  LifeBuoy,
} from "lucide-react"
import { saveEmotionalRecord } from "@/lib/emotional/actions"
import {
  moods,
  nuances,
  zones,
  sensations,
  needs,
  contexts,
  suggestPractice,
} from "@/lib/emotional/moments"
import { skills, practiceURL } from "@/lib/practice"

const points = [
  [80, 23],
  [91, 49],
  [80, 67],
  [114, 86],
  [78, 112],
  [82, 162],
  [101, 243],
]
const primary =
  "flex w-full min-h-12 items-center justify-center gap-2 rounded-full bg-[#f6d25c] px-4 py-3 font-semibold text-forest hover:bg-[#f6d25c] disabled:opacity-60"
const moodTints = [
  "bg-[#dfeee0]",
  "bg-[#fff3ce]",
  "bg-[#ffebe9]",
  "bg-[#e9f2fc]",
  "bg-[#f1ebfa]",
  "bg-[#ffebe0]",
]
const panel = "rounded-3xl bg-white p-4 sm:p-6 space-y-4"
const titles = [
  "¿Cómo te sientes ahora?",
  "¿Qué palabra encaja mejor?",
  "¿Dónde lo notas?",
  "¿Qué necesitas ahora?",
  "Momento guardado",
]

function Choices({
  items,
  value,
  change,
  label,
}: {
  items: string[]
  value: string
  change: (v: string) => void
  label: string
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {items.map((item) => (
        <button
          type="button"
          key={item}
          aria-pressed={value === item}
          onClick={() => change(item === value ? "" : item)}
          className="relative min-h-11 rounded-full border border-[#a5bdb0] px-4 text-sm font-semibold hover:border-[#1e5649] aria-pressed:bg-[#194d42] aria-pressed:text-white"
        >
          {item === value && (
            <Check size={12} className="absolute left-0.5 top-1/2 -translate-y-1/2" aria-hidden />
          )}
          {item}
        </button>
      ))}
    </div>
  )
}

export function MomentFlow({
  owner,
  dashboard = false,
  quick = false,
  body = false,
}: {
  owner: string
  dashboard?: boolean
  quick?: boolean
  body?: boolean
}) {
  const [step, setStep] = useState(body ? 2 : 0)
  const [mood, choose] = useState(6)
  const [word, name] = useState("")
  const [customWord, setCustomWord] = useState("")
  const feeling = customWord.trim() || word || moods[mood]
  const [intensity, rate] = useState("")
  const [zone, locate] = useState("")
  const [sensation, feel] = useState("")
  const [context, describe] = useState("")
  const [need, want] = useState("")
  const [note, write] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")
  const heading = useRef<HTMLHeadingElement>(null)
  const moved = useRef(false)
  useEffect(() => {
    if (!moved.current) return
    heading.current?.focus({ preventScroll: true })
    heading.current?.scrollIntoView({ block: "nearest" })
  }, [step])
  function go(to: number) {
    setError("")
    moved.current = true
    setStep(to)
  }
  function reset() {
    choose(6)
    name("")
    setCustomWord("")
    rate("")
    locate("")
    feel("")
    describe("")
    want("")
    write("")
    go(0)
  }
  async function save() {
    if (pending) return
    setPending(true)
    setError("")
    try {
      const result = await saveEmotionalRecord(owner, "moment", {
        mood: moods[mood],
        word: feeling,
        intensity,
        zone,
        sensation,
        context,
        need,
        note: note.trim(),
      })
      if (!result.record) setError(result.error || "No se pudo guardar.")
      else go(4)
    } catch {
      setError("No pudimos confirmar el guardado. Revisa tu diario al recuperar la conexión.")
    } finally {
      setPending(false)
    }
  }
  function selectMood(index: number) {
    if (mood !== index) {
      name("")
      setCustomWord("")
    }
    choose(index)
    go(quick ? 3 : 1)
  }
  const skill = suggestPractice(need)
  const title = (
    <h2
      tabIndex={-1}
      ref={heading}
      className={
        step
          ? "scroll-mt-32 font-display text-2xl text-forest outline-none sm:text-3xl"
          : "scroll-mt-24 text-lg font-semibold text-forest outline-none sm:text-xl"
      }
    >
      {quick && step === 3 ? "¿Quieres añadir algo?" : titles[step]}
    </h2>
  )
  return (
    <div className="min-w-0 space-y-3 text-forest [overflow-wrap:anywhere]">
      {step === 0 ? (
        <div className="rounded-3xl bg-white px-4 pb-2 pt-4 sm:px-5 sm:pt-5">
          <div className="mb-3 flex items-center justify-between gap-2 sm:mb-4">
            {title}
            <span className="flex items-center gap-1 text-xs font-medium text-[#49665b]">
              <LockKeyhole size={14} aria-hidden />
              <span className="sr-only sm:not-sr-only">Privado</span>
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {moods.slice(0, 6).map((label, i) => (
              <button
                type="button"
                key={label}
                className={
                  "group flex min-w-0 flex-col items-center rounded-2xl px-1 pb-2 pt-1 text-xs font-semibold hover:ring-2 hover:ring-[#317460] sm:pb-3 sm:text-sm " +
                  moodTints[i]
                }
                onClick={() => selectMood(i)}
              >
                <Image
                  unoptimized
                  src={"/mitra/" + i + ".webp"}
                  alt=""
                  width={100}
                  height={100}
                  className="w-full max-w-16 mix-blend-multiply motion-safe:transition-transform motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:scale-105 sm:max-w-[88px]"
                />
                {label}
              </button>
            ))}
          </div>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 text-xs font-semibold text-[#225e52] sm:mt-2 sm:text-sm">
            <button
              type="button"
              className="flex min-h-11 items-center gap-1 hover:underline"
              onClick={() => selectMood(6)}
            >
              Aún no lo sé <ChevronRight size={15} aria-hidden />
            </button>
            {!quick && (
              <Link
                className="flex min-h-11 items-center gap-1 hover:underline"
                href="/momento?modo=rapido"
              >
                Solo registrar <Plus size={15} aria-hidden />
              </Link>
            )}
          </div>
        </div>
      ) : step === 4 ? (
        <div className={panel} role="status">
          <Image
            unoptimized
            src="/mitra/6.webp"
            width={86}
            height={86}
            alt=""
            className="mix-blend-multiply"
          />
          {title}
          <p>{feeling} · Solo tú puedes verlo en tu diario.</p>
          {!quick && (
            <Link className={primary} href={practiceURL(skill)}>
              {skills[skill].title} · {skills[skill].minutes} min <ArrowRight size={17} />
            </Link>
          )}
          <div className="flex flex-wrap justify-between gap-3 font-semibold">
            <a className="py-3 underline" href="/reflexion#momentos">
              Ver mi diario
            </a>
            <button className="py-3" onClick={reset}>
              Otro momento ＋
            </button>
          </div>
        </div>
      ) : (
        <fieldset disabled={pending} className={panel + " min-w-0"}>
          <div className="flex flex-wrap items-center justify-between text-sm font-semibold">
            <button
              type="button"
              className="flex min-h-11 items-center gap-1"
              onClick={() => go(quick ? 0 : step - 1)}
            >
              <ChevronLeft size={17} aria-hidden />
              Atrás
            </button>
            <span className="flex items-center gap-1">
              <LockKeyhole size={15} aria-hidden /> Privado {quick ? "" : " · " + step + " de 3"}
            </span>
          </div>
          {!quick && (
            <div className="flex gap-1.5" aria-hidden>
              {[1, 2, 3].map((n) => (
                <span
                  key={n}
                  className={
                    "h-1 grow rounded-full " + (n <= step ? "bg-[#236c58]" : "bg-[#e3ece7]")
                  }
                />
              ))}
            </div>
          )}
          {title}
          {step === 1 && (
            <>
              <div className="flex items-center gap-2">
                <Image
                  unoptimized
                  src={"/mitra/" + mood + ".webp"}
                  alt=""
                  width={78}
                  height={78}
                  className="mix-blend-multiply"
                />
                <p className="font-semibold">{moods[mood]}</p>
              </div>
              <Choices
                items={nuances[mood]}
                value={word}
                change={(value) => {
                  name(value)
                  setCustomWord("")
                }}
                label="Matiz"
              />
              <label className="block text-sm font-semibold">
                O usa tu propia palabra
                <input
                  maxLength={70}
                  value={customWord}
                  onChange={(e) => {
                    setCustomWord(e.target.value)
                    name("")
                  }}
                  className="mt-2 block w-full rounded-2xl border bg-white p-3 text-base font-normal"
                />
              </label>
              <p>¿Con qué intensidad lo sientes?</p>
              <Choices
                items={["Leve", "Media", "Alta", "Muy alta"]}
                value={intensity}
                change={rate}
                label="Intensidad"
              />
            </>
          )}
          {step === 2 && (
            <>
              <p className="text-sm">
                Elige una zona si te resulta cómodo. Puedes saltar este paso.
              </p>
              <div className="flex items-center gap-2 rounded-2xl bg-[#edf6ee] p-2 sm:gap-4 sm:p-4">
                <svg aria-hidden className="w-1/3 max-w-36 shrink-0" viewBox="0 0 160 320">
                  <path
                    fill="#bdd8cb"
                    stroke="#629781"
                    strokeWidth="1.3"
                    d="M80 5C49 5 54 42 65 54L65 67Q31 72 30 88L12 170Q8 193 21 181L45 113 48 136Q31 178 46 220L52 294Q39 311 56 309L69 307 79 199 81 199 91 307 104 309Q121 311 108 294L114 220Q129 178 112 136L115 113 139 181Q152 193 148 170L130 88Q129 72 95 67L95 54C106 42 111 5 80 5Z"
                  />
                  {points.map(([x, y], i) => (
                    <circle
                      key={i}
                      cx={x}
                      cy={y}
                      r={zones[i] === zone ? 14 : 5}
                      fill={zones[i] === zone ? "#efad65" : "#fcfbf2"}
                      stroke="#366d5b"
                    />
                  ))}
                </svg>
                <Choices items={zones} value={zone} change={locate} label="Zona del cuerpo" />
              </div>
              <p>¿Qué sensación notas?</p>
              <Choices items={sensations} value={sensation} change={feel} label="Sensación" />
            </>
          )}
          {step === 3 && (
            <>
              <p className="rounded-2xl bg-[#eef4e9] p-3 text-sm font-semibold">
                {[feeling, intensity, zone, sensation].filter(Boolean).join(" · ")}
              </p>
              {!quick && (
                <>
                  <Choices items={needs} value={need} change={want} label="Necesidad" />
                  <p>¿En qué situación estabas?</p>
                  <Choices items={contexts} value={context} change={describe} label="Contexto" />
                </>
              )}
              <label className="block font-semibold">
                Una nota para ti <span className="font-normal">(opcional)</span>
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={note}
                  onChange={(e) => write(e.target.value)}
                  className="mt-2 block w-full rounded-2xl border bg-white p-3 font-normal"
                />
              </label>
              <p className="text-sm">
                Solo tú puedes ver este registro. Tu reflexión del día se conserva.
              </p>
            </>
          )}
          {error && (
            <p role="alert" className="text-red-800">
              {error}
            </p>
          )}
          <button
            type="button"
            className={primary}
            onClick={() => (step === 3 ? void save() : go(step + 1))}
          >
            {pending
              ? "Guardando…"
              : step === 3
                ? "Guardar en mi diario"
                : step === 2 && !zone && !sensation
                  ? "Saltar este paso"
                  : "Continuar"}{" "}
            <ArrowRight size={17} />
          </button>
        </fieldset>
      )}
      {step === 0 && !quick && (
        <Link
          className="flex min-h-20 items-center gap-3 rounded-3xl bg-[#194d42] px-4 py-3 text-white hover:bg-[#10382f] sm:min-h-24 sm:px-5"
          href="/practicar?tipo=pausa"
        >
          <Wind size={25} className="shrink-0 text-[#ffe088]" aria-hidden />
          <span className="grow">
            <strong className="block text-sm sm:text-base">Necesito una pausa</strong>
            <span className="text-xs text-[#dcf0df] sm:text-sm">Volver al presente · 1 min</span>
          </span>
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/15">
            <ArrowRight size={18} aria-hidden />
          </span>
        </Link>
      )}
      {dashboard && (
        <Link
          href="/ayuda"
          className="flex min-h-11 items-center justify-center gap-2 text-xs font-semibold hover:underline sm:text-sm"
        >
          <LifeBuoy size={16} aria-hidden />
          Necesito apoyo ahora
        </Link>
      )}
    </div>
  )
}
