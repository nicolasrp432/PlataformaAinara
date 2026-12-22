"use client"

import Image from "next/image"
import styles from "./sales.module.css"

interface MentorVisualProps {
  portrait: string
  alt: string
  experienceLabel: string
}

/**
 * Refined editorial portrait mount for Ainara:
 * warm golden hairline framing, soft botanical ambient light, and subtle
 * GSAP scroll parallax — removing earlier cyber/glitch motifs to stay
 * 100% faithful to Mitra's grounded luxury identity.
 */
export function MentorVisual({
  portrait,
  alt,
  experienceLabel,
}: MentorVisualProps) {
  return (
    <div className="relative select-none" data-gsap="parallax">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 -z-10 rounded-full bg-[radial-gradient(circle,rgba(246,210,92,0.22),transparent_68%)] blur-2xl"
      />
      <figure className={styles.mentorPortraitFrame}>
        <div className={styles.mentorPortraitInner}>
          <Image
            src={portrait}
            alt={alt}
            fill
            sizes="(max-width: 1023px) 100vw, 34vw"
            className="object-cover object-top transition-transform duration-700 ease-out hover:scale-[1.03]"
            priority={false}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#0A211E]/85 via-[#0A211E]/25 to-transparent"
          />
          <figcaption className="absolute inset-x-4 bottom-4 flex items-center justify-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#F6D25C]/40 bg-[#0E2E2A]/82 px-4 py-1.5 text-xs font-semibold text-[#FFF4D6] backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-[#F6D25C]" aria-hidden="true" />
              {experienceLabel}
            </span>
          </figcaption>
        </div>
      </figure>
    </div>
  )
}
