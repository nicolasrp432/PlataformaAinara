"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { ArrowLeft, ArrowRight, Check, LockKeyhole, Sprout } from "lucide-react"
import { saveEmotionalRecord } from "@/lib/emotional/actions"
import { challenges } from "@/lib/garden"
import { GardenDestinations } from "./garden"
import { practiceURL, skills, type Skill } from "@/lib/practice"
import { PracticeArt } from "./skill-links"
import {
  card,
  Choices,
  eyebrow,
  heading,
  input,
  primary,
  secondary,
  subheading,
  textButton,
} from "./controls"

const pauses = [
  [
    "Tres colores",
    "Mira alrededor y nombra tres colores, sin prisa. También puedes recordar tres objetos familiares.",
  ],
  [
    "Dos sonidos",
    "Identifica un sonido cercano y otro lejano. Si lo prefieres, busca dos texturas diferentes.",
  ],
  [
    "Un apoyo",
    "Nota un punto de apoyo, como el suelo o la silla. Si te incomoda, vuelve a mirar un objeto cercano.",
  ],
]

const scenarios = {
  tiempo: {
    prompt: "Te piden algo cuando tu agenda está llena.",
    quote: "¿Puedes tenerlo listo para mañana?",
    lesson:
      "Escucha la petición y date tiempo para decidir. Si puedes, indica cuándo vas a contestar.",
    example: "Déjame mirar mi agenda y te confirmo esta tarde.",
    alternative: "Necesito pensarlo. Mañana te digo si puedo.",
    response: "Pero necesito saberlo ya. ¿Cuento contigo?",
    answers: [
      ["Bueno, vale. Ya veré cómo lo hago.", "¿Qué tendrías que dejar de lado si aceptas?"],
      [
        "Si necesitas decidir ahora, no cuentes conmigo esta vez.",
        "Has puesto un límite sin culpar a la otra persona. ¿Te suena natural?",
      ],
      [
        "¡Siempre haces lo mismo!",
        "La presión puede molestarte. ¿Cómo dirías lo que necesitas sin generalizar?",
      ],
    ],
    plan: "Pedir tiempo antes de aceptar otra tarea.",
  },
  apoyo: {
    prompt: "Quieres hablar con alguien de confianza tras un día difícil.",
    quote: "¿Cómo estás? Tengo un rato antes de salir.",
    lesson:
      "Elige cuánto quieres contar y pregunta si puede escuchar. Explica si buscas ideas o solo compañía.",
    example: "Hoy ha sido difícil. ¿Puedes escucharme unos minutos sin darme consejos?",
    alternative: "Me vendría bien hablar. ¿Tienes diez minutos para escucharme?",
    response: "¿Quieres que te diga lo que haría yo?",
    answers: [
      [
        "Gracias, ahora solo necesito que me escuches.",
        "Has dicho qué necesitas. ¿Te gustaría añadir cuánto tiempo?",
      ],
      [
        "Sí, pero déjame terminar de contarte primero.",
        "Puedes recibir ideas cuando te apetezca. ¿Has dejado claro cuándo?",
      ],
      [
        "Da igual, ya me apaño.",
        "Puedes parar si lo deseas. Si aún quieres hablar, ¿cómo podrías pedirlo?",
      ],
    ],
    plan: "Preguntar a una persona de confianza si tiene un rato para escucharme.",
  },
}

const clarityChoices = ["Sí", "Un poco", "Todavía no", "Prefiero dejarlo"]

export function PracticeSession({
  owner,
  type,
  challenge = false,
}: {
  owner: string
  type: Skill
  challenge?: boolean
}) {
  const skill = skills[type]
  const scene = type === "tiempo" || type === "apoyo" ? scenarios[type] : null
  const pause = type === "pausa"
  const total = scene || pause ? 3 : 1
  const [step, setStep] = useState(0)
  const [phrase, setPhrase] = useState(scene?.example ?? "")
  const [reply, setReply] = useState(-1)
  const [clarity, setClarity] = useState("")
  const [intention, setIntention] = useState(
    challenge
      ? challenges[type]
      : (scene?.plan ??
          (pause
            ? "Tomarme un minuto antes de responder."
            : "Parar a recordar un detalle agradable al terminar el día."))
  )
  const [keepPhrase, setKeepPhrase] = useState(false)
  const [followup, setFollowup] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [saved, setSaved] = useState(false)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const router = useRouter()
  const finish = step === total

  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true })
    titleRef.current?.scrollIntoView({ block: "nearest" })
  }, [step, saved])

  async function save() {
    if (busy || saved || !intention.trim()) return
    setBusy(true)
    setError("")
    try {
      const result = await saveEmotionalRecord(owner, "practice", {
        type,
        followup,
        ...(challenge ? { challenge: true } : {}),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        intention: intention.trim(),
        ...(clarity && clarity !== "Prefiero dejarlo" ? { clarity } : {}),
        ...(scene && keepPhrase && phrase.trim() ? { phrase: phrase.trim() } : {}),
      })
      if (!result.record) {
        setError(result.error || "No se pudo guardar. Tu respuesta sigue aquí.")
        return
      }
      setSaved(true)
      router.refresh()
    } catch {
      setError("No se pudo confirmar el guardado. Comprueba tu jardín antes de repetirlo.")
    } finally {
      setBusy(false)
    }
  }

  if (saved) {
    return (
      <section className={`${card} mx-auto flex max-w-lg flex-col items-center text-center`}>
        <PracticeArt index={11} size={116} />
        <p className={eyebrow}>
          {skill.theme} · {challenge ? "Reto preparado" : "Ensayo completado"}
        </p>
        <h1 tabIndex={-1} ref={titleRef} className={heading}>
          Tu intención está guardada
        </h1>
        <p className="w-full whitespace-pre-wrap rounded-2xl bg-[#dfeee0] p-4">
          {intention.trim()}
        </p>
        <p>
          {followup
            ? "Desde mañana podrás revisar el intento en tu jardín, cuando te venga bien."
            : "Tu ensayo está en el jardín. No te preguntaremos por este intento."}
        </p>
        <Link href={practiceURL("jardin")} className={primary}>
          <Sprout size={18} aria-hidden /> Ver mi jardín
        </Link>
        <div className="w-full">
          <GardenDestinations type={type} />
          <p className="text-sm">Tu intención y tu frase se quedan aquí.</p>
        </div>
        <a href="/acompanamiento#sugerencia" className={textButton}>
          Revisar mi objetivo
        </a>
        <Link href="/dashboard" className={textButton}>
          Volver a Hoy
        </Link>
      </section>
    )
  }

  const title = finish
    ? "¿Tienes más claro qué hacer?"
    : scene && step === 2
      ? "¿Cómo responderías?"
      : skill.title
  const next = () => setStep(step + 1)

  return (
    <div className="mx-auto max-w-4xl space-y-3 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={eyebrow}>
          {skill.theme} · {finish ? "Cierre" : `${skill.minutes} min`}
        </p>
        {!busy && (
          <Link href="/dashboard" className={textButton}>
            Salir sin guardar
          </Link>
        )}
      </div>
      <div aria-label={`Paso ${step + 1} de ${total + 1}`} role="img" className="flex gap-1">
        {Array.from({ length: total + 1 }, (_, index) => (
          <span
            key={index}
            className={`h-1.5 flex-1 rounded-full ${index <= step ? "bg-[#32745c]" : "bg-[#d6e0d6]"}`}
          />
        ))}
      </div>
      <div className="grid items-start gap-3 sm:gap-5 lg:grid-cols-2">
        <section className="min-w-0 space-y-4">
          <h1 className={heading} ref={titleRef} tabIndex={-1}>
            {title}
          </h1>
          {challenge && step === 0 && (
            <div className="space-y-2 rounded-2xl bg-[#fff0bf] p-4">
              <p className={eyebrow}>Reto opcional</p>
              <p>{challenges[type]}</p>
              <p className="text-sm">Puedes ajustarlo al final o salir sin guardar.</p>
            </div>
          )}
          {finish ? (
            <div className="flex items-center gap-4 rounded-xl bg-[#dfeee0] p-5">
              <PracticeArt index={11} size={82} />
              <p>Puedes seguir sintiendo lo mismo y haber aprendido algo.</p>
            </div>
          ) : scene ? (
            <>
              <p>{scene.prompt}</p>
              {step === 2 && (
                <div className="space-y-2 rounded-xl bg-[#dfeee0] p-5">
                  <p className={eyebrow}>Tú</p>
                  <p>{phrase.trim()}</p>
                </div>
              )}
              <div className="space-y-3 rounded-xl bg-[#ffeadc] p-5">
                <p className={eyebrow}>
                  {step === 2 ? "La otra persona responde" : "Te preguntan"}
                </p>
                <p className={subheading}>«{step === 2 ? scene.response : scene.quote}»</p>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center gap-2 rounded-xl bg-gradient-to-br from-[#def0e6] to-[#f3f5e1] p-4 text-center sm:gap-4 sm:p-6">
              <PracticeArt index={skill.art} size={88} />
              <h2 className={subheading}>
                {pause ? pauses[step][0] : "Un detalle que disfrutaste"}
              </h2>
              <p>
                {pause
                  ? pauses[step][1]
                  : "Piensa en algo pequeño que te gustó hoy. ¿Qué viste, escuchaste o compartiste?"}
              </p>
            </div>
          )}
        </section>

        <section className={card}>
          {finish ? (
            <fieldset disabled={busy} className="min-w-0 space-y-4">
              <Choices
                label="Cómo me voy"
                selected={clarity}
                options={clarityChoices}
                onSelect={setClarity}
              />
              <label className="block font-semibold">
                Lo que quiero probar la próxima vez
                <textarea
                  className={input}
                  value={intention}
                  maxLength={500}
                  rows={3}
                  onChange={(event) => setIntention(event.target.value)}
                />
              </label>
              {scene && (
                <label className="flex min-h-11 items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    className="size-5 shrink-0 accent-[#193f38]"
                    checked={keepPhrase}
                    onChange={(event) => setKeepPhrase(event.target.checked)}
                  />
                  Guardar también mi frase de ensayo
                </label>
              )}
              <label className="flex min-h-11 items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-[#193f38]"
                  checked={followup}
                  onChange={(event) => setFollowup(event.target.checked)}
                />
                Preguntarme cómo me fue en Mitra a partir de mañana
              </label>
              <p className="text-sm text-[#49695e]">
                <LockKeyhole className="mr-1 inline" aria-hidden size={15} /> Solo tú verás tu
                intención y tu respuesta en el jardín.
              </p>
              {error && (
                <p role="alert" className="text-sm text-danger-strong">
                  {error}
                </p>
              )}
              <button
                type="button"
                className={`${primary} w-full`}
                disabled={busy || !intention.trim()}
                onClick={save}
              >
                {busy ? "Guardando…" : "Guardar mi intención"} <Check size={18} aria-hidden />
              </button>
              {error && (
                <Link href={practiceURL("jardin")} className={textButton}>
                  Comprobar mi jardín
                </Link>
              )}
            </fieldset>
          ) : scene && step === 0 ? (
            <>
              <div className="flex items-center gap-3">
                <PracticeArt index={skill.art} />
                <h2 className={subheading}>Una idea para practicar</h2>
              </div>
              <p>{scene.lesson}</p>
              <blockquote className="rounded-2xl bg-[#eee9f9] p-4 font-display text-xl">
                «{scene.example}»
              </blockquote>
              <button type="button" className={`${primary} w-full`} onClick={next}>
                Ensayar mi frase <ArrowRight size={17} aria-hidden />
              </button>
            </>
          ) : scene && step === 1 ? (
            <>
              <label className="block font-semibold">
                Prueba a decirlo con tus palabras
                <textarea
                  value={phrase}
                  maxLength={500}
                  rows={4}
                  className={input}
                  onChange={(event) => setPhrase(event.target.value)}
                />
              </label>
              <p>Léelo para ti. ¿Hay alguna palabra que quieras cambiar?</p>
              <button
                type="button"
                className={textButton}
                onClick={() =>
                  setPhrase(phrase === scene.alternative ? scene.example : scene.alternative)
                }
              >
                Usar otro ejemplo en su lugar
              </button>
              <button
                type="button"
                className={`${primary} w-full`}
                disabled={!phrase.trim()}
                onClick={next}
              >
                Simular una réplica <ArrowRight size={17} aria-hidden />
              </button>
            </>
          ) : scene ? (
            <>
              <fieldset className="space-y-3">
                <legend className="mb-2 font-semibold">
                  Elige una respuesta para explorar su efecto.
                </legend>
                {scene.answers.map(([answer], i) => (
                  <button
                    type="button"
                    key={answer}
                    aria-pressed={reply === i}
                    className={`${secondary} w-full justify-start rounded-2xl px-4 py-3 text-left aria-pressed:border-[#225a4d] aria-pressed:bg-[#dfeee0]`}
                    onClick={() => setReply(i)}
                  >
                    {answer}
                  </button>
                ))}
              </fieldset>
              <div role="status">
                {reply !== -1 && (
                  <p className="rounded-2xl bg-[#fff0bf] p-4">{scene.answers[reply][1]}</p>
                )}
              </div>
              <button type="button" className={`${primary} w-full`} onClick={next}>
                Cerrar la práctica
              </button>
            </>
          ) : (
            <>
              <p className={eyebrow}>{pause ? `Paso ${step + 1} de 3` : "Dedícale un minuto"}</p>
              <p>
                {pause
                  ? "Hazlo a tu ritmo, con los ojos abiertos. Puedes parar en cualquier momento."
                  : "Completa para ti la frase «Quiero recordar…». Si hoy no te sale, puedes elegir otra práctica."}
              </p>
              <button type="button" className={`${primary} w-full`} onClick={next}>
                {step + 1 === total ? "Cerrar la práctica" : "Siguiente paso"}{" "}
                <ArrowRight size={17} aria-hidden />
              </button>
            </>
          )}
          {step > 0 && (
            <button
              type="button"
              className={textButton}
              disabled={busy}
              onClick={() => {
                setError("")
                setStep(step - 1)
              }}
            >
              <ArrowLeft size={17} aria-hidden /> Volver al paso anterior
            </button>
          )}
        </section>
      </div>
    </div>
  )
}
