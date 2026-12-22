"use client"

import Image from "next/image"
import { useEffect, useRef, useState } from "react"
import {
  ArrowRight,
  BookOpen,
  Captions,
  ChevronDown,
  LockKeyhole,
  Play,
  ShieldCheck,
  Users,
} from "lucide-react"
import { SignupButton } from "./signup-provider"
import { Magnetic } from "./landing-motion"
import tour from "./tour.json"
import styles from "./sales.module.css"

const CHAPTER_STARTS = [0, 7, 14, 21, 28, 35]

export function VslHero() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)
  const [activeChapter, setActiveChapter] = useState(0)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const video = videoRef.current
    if (!video || !playing) return

    function handleTimeUpdate() {
      const t = video?.currentTime ?? 0
      let idx = 0
      for (let i = CHAPTER_STARTS.length - 1; i >= 0; i--) {
        if (t >= CHAPTER_STARTS[i]) {
          idx = i
          break
        }
      }
      setActiveChapter(idx)
    }

    video.addEventListener("timeupdate", handleTimeUpdate)
    return () => video.removeEventListener("timeupdate", handleTimeUpdate)
  }, [playing])

  function startPlayback(seekSeconds?: number) {
    setFailed(false)
    if (!playing) {
      setPlaying(true)
      // Allow <video> to mount and immediately start playback inside user intent
      requestAnimationFrame(() => {
        const video = videoRef.current
        if (!video) return
        if (typeof seekSeconds === "number") {
          video.currentTime = seekSeconds
        }
        if (video.textTracks?.[0]) {
          video.textTracks[0].mode = "showing"
        }
        void video.play().catch(() => {
          if (video.error) setFailed(true)
        })
      })
      return
    }

    const video = videoRef.current
    if (!video) return
    if (typeof seekSeconds === "number") {
      video.currentTime = seekSeconds
    }
    if (video.textTracks?.[0]) {
      video.textTracks[0].mode = "showing"
    }
    void video.play().catch(() => {
      if (video.error) setFailed(true)
    })
  }

  function selectChapter(index: number) {
    setActiveChapter(index)
    startPlayback(CHAPTER_STARTS[index] ?? 0)
  }

  return (
    <>
      <section
        className={styles.heroSection}
        aria-labelledby="hero-title"
        data-vsl-hero="true"
      >
        <div className={styles.heroGridBg} aria-hidden="true" />
        <div className={styles.heroAura} data-gsap="parallax" aria-hidden="true" />

        <div className={styles.container}>
          <div className={styles.heroHeader}>
            <div data-gsap="hero-stagger">
              <span className={styles.eyebrowPill}>
                <span className={styles.eyebrowDot} aria-hidden="true" />
                Academia emocional con Ainara · Desde la raíz
              </span>
            </div>

            <h1 id="hero-title" className={styles.heroTitle} data-gsap="hero-stagger">
              Entiende lo que sientes.
              <em>Elige cómo responder.</em>
            </h1>

            <p className={styles.heroSub} data-gsap="hero-stagger">
              Aprende a poner límites, pedir apoyo y transformar conversaciones difíciles antes de tenerlas. Formaciones prácticas, diario privado y acompañamiento real en un solo lugar.
            </p>
          </div>

          {/* Centerpiece Cinema VSL Stage */}
          <div className={styles.vslOuter} data-gsap="hero-stagger">
            <div className={styles.borderBeamFrame}>
              <div className={styles.vslBezel}>
                <div className={styles.vslStage}>
                  {!playing ? (
                    <button
                      type="button"
                      className={styles.vslPosterBtn}
                      onClick={() => startPlayback(0)}
                      aria-label="Ver cómo funciona Mitra en 42 segundos"
                    >
                      <Image
                        src="/mitra/colinas.webp"
                        alt="Vista introductoria de Mitra: un camino sereno entre colinas iluminadas"
                        fill
                        priority
                        unoptimized
                        className={styles.vslPosterImg}
                      />
                      <div className={styles.vslVignette} aria-hidden="true" />
                      <div className={styles.vslTopMeta} aria-hidden="true">
                        <span className="hidden sm:inline-flex">
                          <span className={styles.vslGlassBadge}>
                            <span className="h-2 w-2 rounded-full bg-[#F6D25C]" />
                            Presentación de la plataforma
                          </span>
                        </span>
                        <span className={`${styles.vslGlassBadge} ml-auto whitespace-nowrap`}>
                          <Captions size={13} />
                          Subtítulos ES
                        </span>
                      </div>
                      <div className={styles.vslPlayCenter}>
                        <span className={styles.vslPlayOrb} aria-hidden="true">
                          <Play size={28} fill="currentColor" className="translate-x-0.5" />
                        </span>
                        <span className={styles.vslPlayLabel}>
                          <span>Ver cómo funciona Mitra</span>
                          <span className={styles.vslPlayDuration}>· 0:42</span>
                        </span>
                      </div>
                    </button>
                  ) : (
                    <>
                      <video
                        ref={videoRef}
                        controls
                        playsInline
                        preload="auto"
                        src="/mitra/recorrido.mp4"
                        aria-label="Cómo funciona Mitra paso a paso"
                        className={styles.vslVideo}
                        onError={() => setFailed(true)}
                      >
                        <track
                          kind="captions"
                          src="/mitra/recorrido.vtt"
                          srcLang="es"
                          label="Español"
                          default
                        />
                      </video>
                      {failed && (
                        <div
                          role="status"
                          className="absolute inset-0 grid place-items-center bg-[#0A211E]/95 p-6 text-center text-sm text-[#F8F5EF]"
                        >
                          No se pudo reproducir el vídeo en este dispositivo. Puedes leer el recorrido completo justo debajo.
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Interactive 6-chapter VSL scrubber bar */}
                <div
                  className={styles.vslChapters}
                  role="group"
                  aria-label="Capítulos del vídeo de presentación"
                >
                  {tour.map((chapter, index) => (
                    <button
                      key={chapter.step}
                      type="button"
                      className={styles.vslChapterBtn}
                      data-active={activeChapter === index ? "true" : "false"}
                      onClick={() => selectChapter(index)}
                    >
                      <span className={styles.vslChapterNum}>0{index + 1}</span>
                      <span>{chapter.step}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <details className={styles.vslTranscript}>
              <summary>
                <span>Leer el recorrido completo (6 pasos)</span>
                <ChevronDown size={15} aria-hidden="true" />
              </summary>
              <div className={styles.vslTranscriptGrid}>
                {tour.map(({ step, title, body }, i) => (
                  <div key={step} className="space-y-1">
                    <p className="text-xs font-bold uppercase tracking-widest text-[#7A5F0C]">
                      0{i + 1} · {step}
                    </p>
                    <p className="font-display text-base font-medium text-[#123F39]">
                      {title}
                    </p>
                    <p className="text-xs leading-relaxed text-[#4D5E57]">
                      {body}
                    </p>
                  </div>
                ))}
              </div>
            </details>

            {/* Primary Dual Conversion Actions */}
            <div className={styles.heroActions} data-gsap="hero-stagger">
              <Magnetic strength={8}>
                <SignupButton className={styles.ctaPine}>
                  <span>Empezar gratis</span>
                  <ArrowRight size={17} aria-hidden="true" />
                </SignupButton>
              </Magnetic>
              <a href="#precios" className={styles.ctaOutline}>
                Ver planes y precios
              </a>
              <a
                href="#dentro"
                className="inline-flex min-h-11 items-center gap-1.5 px-2 text-sm font-semibold text-[#123F39] underline decoration-[#B8902E]/60 underline-offset-4 transition-colors hover:text-[#236C58]"
              >
                Explorar por dentro
              </a>
            </div>
            <p className={styles.heroMicro} data-gsap="hero-stagger">
              Primera clase de cada formación gratis · Sin tarjeta · A tu ritmo
            </p>
          </div>
        </div>
      </section>

      {/* Editorial Champagne Trust Bar */}
      <div className={styles.trustStrip}>
        <div className={`${styles.container} ${styles.trustGrid}`}>
          <span className={styles.trustItem}>
            <BookOpen size={17} aria-hidden="true" />
            Formaciones con práctica real
          </span>
          <span className={styles.trustItem}>
            <LockKeyhole size={17} aria-hidden="true" />
            Diario y evaluaciones 100% privados
          </span>
          <span className={styles.trustItem}>
            <Users size={17} aria-hidden="true" />
            Mentoría 1 a 1 con Ainara y comunidad
          </span>
          <span className={styles.trustItem}>
            <ShieldCheck size={17} aria-hidden="true" />
            Pago seguro Stripe · Sin permanencia
          </span>
        </div>
      </div>
    </>
  )
}
