"use client"

import { useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { Plus } from "lucide-react"
import { FAQ } from "@/lib/landing-content"
import styles from "./sales.module.css"

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0)
  const reduced = useReducedMotion()

  return (
    <section
      id="preguntas"
      className={`${styles.section} ${styles.sectionLinen}`}
      aria-labelledby="faq-title"
    >
      <div className={`${styles.container} ${styles.faqLayout}`}>
        <div className={styles.mirrorSticky} data-gsap="reveal">
          <h2 id="faq-title" className={styles.displayTitle}>
            Tus preguntas
            <br />
            <em>tienen espacio.</em>
          </h2>
          <p className="mt-4 max-w-sm text-base leading-relaxed text-[#535D59]">
            Respuestas claras sobre el acceso, los pagos y lo que puedes esperar de Mitra para que decidas con serenidad y sin prisas.
          </p>
        </div>

        <div className="border-t border-[#193F38]/14" data-gsap="reveal">
          {FAQ.map((item, index) => {
            const isOpen = openIndex === index
            const panelId = `faq-panel-${index}`
            const triggerId = `faq-trigger-${index}`

            return (
              <div key={item.q} className={styles.faqItem}>
                <h3>
                  <button
                    id={triggerId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    className={styles.faqTrigger}
                    onClick={() => setOpenIndex(isOpen ? null : index)}
                  >
                    <span>{item.q}</span>
                    <span className={styles.faqIcon} aria-hidden="true">
                      <Plus size={16} />
                    </span>
                  </button>
                </h3>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={panelId}
                      role="region"
                      aria-labelledby={triggerId}
                      initial={reduced ? false : { height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={reduced ? undefined : { height: 0, opacity: 0 }}
                      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <p className="pb-6 pr-8 text-sm leading-relaxed text-[#535D59] sm:text-base">
                        {item.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
