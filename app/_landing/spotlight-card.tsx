"use client"

import { type PointerEvent, type ReactNode, useRef } from "react"
import { cn } from "@/lib/utils"
import styles from "./sales.module.css"

interface SpotlightCardProps {
  children: ReactNode
  className?: string
  tone?: "light" | "dark"
}

/**
 * 21st.dev-inspired SpotlightCard: tracks cursor position to cast a warm
 * Mitra-gold radial sheen across the card surface without layout thrash.
 */
export function SpotlightCard({
  children,
  className,
  tone = "light",
}: SpotlightCardProps) {
  const ref = useRef<HTMLDivElement>(null)

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const el = ref.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    el.style.setProperty("--mx", `${event.clientX - rect.left}px`)
    el.style.setProperty("--my", `${event.clientY - rect.top}px`)
  }

  return (
    <div
      ref={ref}
      onPointerMove={handlePointerMove}
      className={cn(
        styles.spotlightCard,
        tone === "dark" && styles.spotlightCardDark,
        className,
      )}
    >
      {children}
    </div>
  )
}
