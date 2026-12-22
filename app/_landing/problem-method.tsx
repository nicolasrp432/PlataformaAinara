"use client"

import { ArrowUpRight, Compass, HeartHandshake, Sparkles } from "lucide-react"
import { METHOD_PILLARS, PROBLEM_SIGNALS } from "@/lib/landing-content"
import { SpotlightCard } from "./spotlight-card"
import styles from "./sales.module.css"

const PILLAR_ICONS = [Compass, HeartHandshake, Sparkles]

export function ProblemMethodSection() {
  return (
    <section id="metodo" className={styles.section} aria-labelledby="mirror-title">
      <div className={styles.container}>
        {/* Part A: Problem Mirror (Asymmetric Sticky Editorial Spread) */}
        <div className={styles.mirrorSplit}>
          <div className={styles.mirrorSticky} data-gsap="reveal">
            <p className={styles.eyebrow}>Lo que suele pasar</p>
            <h2 id="mirror-title" className={`${styles.displayTitle} mt-3`}>
              No te falta información.{" "}
              <em>Te falta un lugar donde practicarla.</em>
            </h2>
            <p className="mt-5 max-w-md text-base leading-relaxed text-[#4D5E57]">
              Leer libros o ver vídeos te da claridad durante diez minutos. Pero cuando llega una conversación difícil o una semana intensa, el piloto automático vuelve a tomar el mando.
            </p>
            <a
              href="#practica"
              className="mt-6 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#123F39] underline decoration-[#B8902E]/70 underline-offset-4 transition-colors hover:text-[#236C58]"
            >
              <span>Probar un ensayo real ahora</span>
              <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </div>

          <div className={styles.mirrorGrid} data-gsap="reveal-group">
            {PROBLEM_SIGNALS.map((signal, index) => (
              <div key={signal.title} data-gsap="reveal-item">
                <SpotlightCard className="h-full p-6 sm:p-7">
                  <span className={styles.mirrorNum}>0{index + 1}</span>
                  <h3 className="mt-4 text-lg font-semibold tracking-tight text-[#123F39]">
                    {signal.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#4D5E57]">
                    {signal.body}
                  </p>
                </SpotlightCard>
              </div>
            ))}
          </div>
        </div>

        {/* Part B: The 3-Pillar Mitra Method */}
        <div className={styles.methodBand}>
          <div
            className="flex flex-wrap items-end justify-between gap-6"
            data-gsap="reveal"
          >
            <div className="max-w-2xl">
              <p className={styles.eyebrow}>El método Mitra</p>
              <h2 className={`${styles.displayTitle} mt-3`}>
                Tres pilares para pasar <em>de entenderlo a vivirlo.</em>
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-[#4D5E57]">
              Cada herramienta dentro de Mitra responde a uno de los bloqueos reales que frenan el cambio en el día a día.
            </p>
          </div>

          <div className="relative mt-8 hidden lg:block" aria-hidden="true">
            <div className="h-[2px] w-full overflow-hidden rounded-full bg-[#123F39]/12">
              <div
                data-gsap="rail-x"
                className="h-full w-full origin-left bg-gradient-to-r from-[#123F39] via-[#236C58] to-[#F6D25C]"
              />
            </div>
          </div>

          <div className={styles.methodTrack} data-gsap="reveal-group">
            {METHOD_PILLARS.map((pillar, index) => {
              const Icon = PILLAR_ICONS[index] ?? Sparkles
              return (
                <div key={pillar.step} data-gsap="reveal-item">
                  <SpotlightCard className="flex h-full flex-col justify-between p-6 sm:p-7">
                    <div>
                      <div className="flex items-center justify-between gap-4">
                        <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[#B8902E]/30 bg-[#FAF3DE] text-[#7A5F0C]">
                          <Icon size={20} aria-hidden="true" />
                        </span>
                        <span className="font-display text-2xl text-[#B8902E]/65">
                          {pillar.step}
                        </span>
                      </div>
                      <h3 className="mt-6 font-display text-2xl font-medium tracking-tight text-[#123F39]">
                        {pillar.title}
                      </h3>
                      <p className="mt-3 text-sm leading-relaxed text-[#4D5E57]">
                        {pillar.body}
                      </p>
                    </div>
                    <div className="mt-6 h-px w-full bg-gradient-to-r from-[#B8902E]/40 via-[#123F39]/10 to-transparent" />
                  </SpotlightCard>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
