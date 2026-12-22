"use client"

import { useEffect, useState } from "react"
import { ArrowRight, X } from "lucide-react"
import { BrandMark } from "@/components/ui/brand"
import { SignupButton } from "./signup-provider"
import styles from "./sales.module.css"

/**
 * High-converting Framer-style floating bottom conversion pill:
 *  - Hidden while the user is in the VSL Hero above the fold
 *  - Appears smoothly once scrolled past the hero
 *  - Automatically tucks away when #precios or the final CTA is visible
 *  - Dismissible cleanly for the session
 */
export function StickyCtaBar() {
  const [visible, setVisible] = useState(false)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    if (dismissed) return

    function evaluate() {
      const hero = document.querySelector<HTMLElement>("[data-vsl-hero]")
      const pricing = document.getElementById("precios")
      const finale = document.getElementById("cierre-final")

      const heroPassed = hero
        ? hero.getBoundingClientRect().bottom < window.innerHeight * 0.35
        : window.scrollY > 640

      const inClosingZone = [pricing, finale].some((el) => {
        if (!el) return false
        const r = el.getBoundingClientRect()
        return r.top < window.innerHeight * 0.82 && r.bottom > 120
      })

      setVisible(heroPassed && !inClosingZone)
    }

    evaluate()
    window.addEventListener("scroll", evaluate, { passive: true })
    window.addEventListener("resize", evaluate, { passive: true })
    return () => {
      window.removeEventListener("scroll", evaluate)
      window.removeEventListener("resize", evaluate)
    }
  }, [dismissed])

  if (dismissed) return null

  return (
    <aside
      aria-label="Acceso rápido a Mitra"
      data-visible={visible ? "true" : "false"}
      className={styles.stickyCtaWrap}
    >
      <div className={styles.stickyCtaPill}>
        <div className="hidden items-center gap-3 sm:flex">
          <BrandMark size="sm" />
          <div className="leading-tight">
            <p className="text-xs font-semibold text-[#F8F5EF]">
              Empieza con tu primera clase gratis
            </p>
            <p className="text-[11px] text-[#DCE5E0]/75">
              Sin tarjeta · Diario privado y rueda de la vida incluidos
            </p>
          </div>
        </div>

        <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end">
          <a
            href="#precios"
            className="inline-flex min-h-10 items-center rounded-full px-3.5 text-xs font-semibold text-[#F8F5EF]/85 transition-colors hover:bg-white/10 hover:text-white"
          >
            Ver precios
          </a>
          <SignupButton
            size="sm"
            className={`${styles.ctaGold} !min-h-10 !px-4 !py-2 !text-xs`}
          >
            <span>Empezar gratis</span>
            <ArrowRight size={14} aria-hidden="true" />
          </SignupButton>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Ocultar barra de acceso rápido"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#DCE5E0]/70 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  )
}
