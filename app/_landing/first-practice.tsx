"use client"

import { useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { ArrowRight, Check, Volume2 } from "lucide-react"
import styles from "./sales.module.css"

const EXAMPLES = [
  {
    title: "Necesito tiempo",
    line: "Déjame mirar mi agenda y te respondo mañana.",
    cue: "Respira antes de contestar. Ganar margen no es una excusa: es cuidado.",
  },
  {
    title: "Quiero decir que no",
    line: "Gracias por pensar en mí. Hoy no puedo encargarme de eso.",
    cue: "Habla despacio, relaja los hombros y sostén la pausa sin justificarte de más.",
  },
  {
    title: "Puedo ayudar un poco",
    line: "Puedo dedicarte diez minutos para empezar. ¿Te sirve?",
    cue: "Ofrece solo lo que de verdad cabe en tu día, con claridad y sin resentimiento.",
  },
] as const

export function FirstPractice() {
  const [choice, setChoice] = useState(1)
  const reduced = useReducedMotion()
  const active = EXAMPLES[choice]

  return (
    <section
      id="practica"
      className={`${styles.section} ${styles.sectionSage}`}
      aria-labelledby="practice-title"
    >
      <div className={`${styles.container} ${styles.practiceGrid}`}>
        <div data-gsap="reveal">
          <p className={styles.eyebrow}>Prueba el entrenador</p>
          <h2 id="practice-title" className={`${styles.displayTitle} mt-3`}>
            Te piden otro favor.
            <br />
            <em>¿Qué necesitas tú?</em>
          </h2>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-[#4D5E57]">
            Tienes la tarde llena y estás a punto de decir que sí por costumbre. Haz una pausa, elige tu intención y escucha cómo suena un límite claro.
          </p>

          <div
            className={styles.intentGroup}
            role="group"
            aria-label="Qué quiero expresar"
          >
            {EXAMPLES.map(({ title }, index) => (
              <button
                key={title}
                type="button"
                className={styles.intentPill}
                aria-pressed={index === choice}
                onClick={() => setChoice(index)}
              >
                <span>{title}</span>
                {choice === index && <Check size={16} aria-hidden="true" />}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.rehearsalStage} data-gsap="reveal">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#F6D25C]/35 bg-[#F6D25C]/12 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#F6D25C]">
              <Volume2 size={13} aria-hidden="true" />
              Ensaya en voz alta
            </span>
            <span className="text-xs text-[#F8F5EF]/60">
              Escenario 0{choice + 1} / 03
            </span>
          </div>

          <div className="min-h-[7.5rem] sm:min-h-[8.5rem]" aria-live="polite" aria-atomic="true">
            <AnimatePresence mode="wait">
              <motion.div
                key={active.title}
                initial={reduced ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? undefined : { opacity: 0, y: -8 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              >
                <blockquote className={styles.rehearsalQuote}>
                  «{active.line}»
                </blockquote>
                <p className="mt-4 text-sm leading-relaxed text-[#DCE5E0]/85">
                  {active.cue}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-white/12 pt-5">
            <p className="text-xs text-[#F8F5EF]/65">
              ¿Te suena natural? Cambia una palabra hasta que la frase sea tuya.
            </p>
            <a
              href="#formaciones"
              className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#F6D25C] underline decoration-[#F6D25C]/50 underline-offset-4 transition-colors hover:text-[#FFF0B8]"
            >
              <span>Ver las clases gratis</span>
              <ArrowRight size={16} aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
