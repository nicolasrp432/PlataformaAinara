"use client"

import { useEffect, useRef } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import styles from "./sales.module.css"

gsap.registerPlugin(ScrollTrigger)

/**
 * Orchestrates GSAP + ScrollTrigger choreography across the landing page:
 *  - Scrubbed top gold progress bar
 *  - Sticky glass header elevation state + mobile drawer escape/outside-click
 *  - Staggered editorial reveals on scroll (`[data-gsap="reveal-group"]` & `[data-gsap="reveal"]`)
 *  - Scrubbed vertical gold progress lines (`[data-gsap="spine"]`)
 *  - Subtle editorial parallax depth (`[data-gsap="parallax"]`)
 *
 * Respects `prefers-reduced-motion: reduce` and keeps SSR content visible by default.
 */
export function LandingScroll() {
  const progressRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const header = document.querySelector<HTMLElement>("[data-landing-header]")
    const menu = header?.querySelector<HTMLDetailsElement>("details")

    function onScroll() {
      if (header) {
        header.dataset.scrolled = window.scrollY > 32 ? "true" : "false"
      }
    }

    function onClickDocument(event: MouseEvent) {
      if (
        menu?.open &&
        event.target instanceof Element &&
        (!menu.contains(event.target) || event.target.closest("a"))
      ) {
        menu.open = false
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (menu?.open && event.key === "Escape") {
        menu.open = false
        menu.querySelector("summary")?.focus()
      }
    }

    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("keydown", onKeyDown)
    document.addEventListener("click", onClickDocument)

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches

    const ctx = gsap.context(() => {
      if (progressRef.current) {
        gsap.to(progressRef.current, {
          scaleX: 1,
          ease: "none",
          scrollTrigger: {
            trigger: document.documentElement,
            start: "top top",
            end: "bottom bottom",
            scrub: reducedMotion ? 0 : 0.15,
          },
        })
      }

      if (reducedMotion) return

      // Hero optical entrance sequence (gentle lift + crisp focus without hiding SSR)
      const heroItems = gsap.utils.toArray<HTMLElement>("[data-gsap='hero-stagger']")
      if (heroItems.length > 0) {
        gsap.from(heroItems, {
          y: 22,
          opacity: 0,
          duration: 0.85,
          stagger: 0.09,
          ease: "power3.out",
          clearProps: "transform,opacity",
        })
      }

      // Single-element scroll reveals
      gsap.utils.toArray<HTMLElement>("[data-gsap='reveal']").forEach((el) => {
        gsap.from(el, {
          y: 28,
          opacity: 0,
          duration: 0.8,
          ease: "power3.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: el,
            start: "top 86%",
            once: true,
          },
        })
      })

      // Staggered card groups (Problem Mirror, Bento, Courses, Pricing)
      gsap.utils
        .toArray<HTMLElement>("[data-gsap='reveal-group']")
        .forEach((group) => {
          const items = group.querySelectorAll<HTMLElement>(
            "[data-gsap='reveal-item']",
          )
          if (items.length === 0) return
          gsap.from(items, {
            y: 30,
            opacity: 0,
            duration: 0.78,
            stagger: 0.1,
            ease: "power3.out",
            clearProps: "transform,opacity",
            scrollTrigger: {
              trigger: group,
              start: "top 84%",
              once: true,
            },
          })
        })

      // Scrubbed vertical golden progress spine (Mentor timeline)
      gsap.utils.toArray<HTMLElement>("[data-gsap='spine']").forEach((spine) => {
        gsap.fromTo(
          spine,
          { scaleY: 0 },
          {
            scaleY: 1,
            ease: "none",
            scrollTrigger: {
              trigger: spine.parentElement ?? spine,
              start: "top 75%",
              end: "bottom 55%",
              scrub: 0.4,
            },
          },
        )
      })

      // Scrubbed horizontal golden progress rail (3-Pillar Method)
      gsap.utils.toArray<HTMLElement>("[data-gsap='rail-x']").forEach((rail) => {
        gsap.fromTo(
          rail,
          { scaleX: 0 },
          {
            scaleX: 1,
            ease: "none",
            scrollTrigger: {
              trigger: rail.parentElement ?? rail,
              start: "top 82%",
              end: "bottom 50%",
              scrub: 0.35,
            },
          },
        )
      })

      // Subtle vertical parallax on portrait & ambient aura
      gsap.utils.toArray<HTMLElement>("[data-gsap='parallax']").forEach((el) => {
        gsap.to(el, {
          yPercent: -6,
          ease: "none",
          scrollTrigger: {
            trigger: el,
            start: "top bottom",
            end: "bottom top",
            scrub: true,
          },
        })
      })
    })

    return () => {
      ctx.revert()
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("keydown", onKeyDown)
      document.removeEventListener("click", onClickDocument)
    }
  }, [])

  return (
    <div
      ref={progressRef}
      className={styles.scrollProgress}
      aria-hidden="true"
    />
  )
}
