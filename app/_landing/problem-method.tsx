import Image from "next/image"
import { ArrowDown } from "lucide-react"
import { METHOD_PILLARS, PROBLEM_SIGNALS } from "@/lib/landing-content"
import styles from "./sales.module.css"

// Ilustraciones de la plataforma: libro, conversación y constancia.
const PILLAR_ART = [6, 10, 11]

export function ProblemMethodSection() {
  return (
    <section id="metodo" className={styles.section} aria-labelledby="mirror-title">
      <div className={styles.container}>
        <div className={styles.mirrorSplit}>
          <div className={styles.mirrorSticky} data-gsap="reveal">
            <h2 id="mirror-title" className={styles.displayTitle}>
              No te falta información. <em>Te falta un lugar donde practicarla.</em>
            </h2>
            <a href="#practica" className={`${styles.ctaText} mt-6`}>
              Probar un ensayo ahora
              <ArrowDown size={16} aria-hidden="true" />
            </a>
          </div>
          <ul className={styles.signalList} data-gsap="reveal-group">
            {PROBLEM_SIGNALS.map((signal) => (
              <li key={signal.title} data-gsap="reveal-item">
                <h3>{signal.title}</h3>
                <p>{signal.body}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className={styles.methodBand}>
          <h2 className={`${styles.displayTitle} max-w-2xl`} data-gsap="reveal">
            De entenderlo <em>a vivirlo.</em>
          </h2>
          <div className={styles.methodTrack} data-gsap="reveal-group">
            {METHOD_PILLARS.map((pillar, index) => (
              <div key={pillar.step} data-gsap="reveal-item">
                <Image
                  src={`/mitra/${PILLAR_ART[index]}.webp`}
                  alt=""
                  width={180}
                  height={180}
                  className="mb-5 size-28 object-contain mix-blend-multiply"
                />
                <h3 className="font-display text-2xl tracking-tight">{pillar.title}</h3>
                <p className="mt-3 max-w-sm leading-relaxed text-[#535D59]">{pillar.body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
