"use client"

import Image from "next/image"
import { useEffect, useRef, useState } from "react"
import { ArrowRight, ChevronDown, Play } from "lucide-react"
import { VSL, videoFiles, videoLength } from "@/lib/videos"
import { LoginLink, SignupLink } from "./signup-link"
import { Magnetic } from "./landing-motion"
import chapters from "./vsl-chapters.json"
import styles from "./sales.module.css"

const FILES = videoFiles(VSL.id)

export function VslHero() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)
  const [active, setActive] = useState(0)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const video = videoRef.current
    if (!video || !playing) return
    const update = () => {
      const index = chapters.findLastIndex((chapter) => video.currentTime >= chapter.start)
      setActive(Math.max(0, index))
    }
    video.addEventListener("timeupdate", update)
    return () => video.removeEventListener("timeupdate", update)
  }, [playing])

  function play(at: number) {
    setFailed(false)
    setPlaying(true)
    // El <video> se monta con el primer clic: hasta entonces no se descarga nada.
    requestAnimationFrame(() => {
      const video = videoRef.current
      if (!video) return
      video.currentTime = at
      if (video.textTracks?.[0]) video.textTracks[0].mode = "showing"
      void video.play().catch(() => {
        if (video.error) setFailed(true)
      })
    })
  }

  return (
    <section className={styles.heroSection} aria-labelledby="hero-title" data-vsl-hero="true">
      <div className={styles.container}>
        <div className={styles.heroHeader}>
          <h1 id="hero-title" className={styles.heroTitle} data-gsap="hero-stagger">
            Entiende lo que sientes.
            <em>Elige cómo responder.</em>
          </h1>
          <p className={styles.heroSub} data-gsap="hero-stagger">
            Clases breves, un diario privado y un entrenador para ensayar las conversaciones
            difíciles antes de tenerlas. Con Ainara al lado.
          </p>
          <div className={styles.heroActions} data-gsap="hero-stagger">
            <Magnetic strength={8}>
              <SignupLink className={styles.ctaPine}>
                <span>Crear cuenta gratis</span>
                <ArrowRight size={17} aria-hidden="true" />
              </SignupLink>
            </Magnetic>
            <a href="#precios" className={styles.ctaText}>
              Ver planes y precios
            </a>
          </div>
          <LoginLink className={styles.heroLogin}>
            ¿Ya tienes cuenta? <strong>Entrar</strong>
          </LoginLink>
        </div>

        <div className={styles.vslOuter} data-gsap="hero-stagger">
          <div className={styles.vslStage}>
            {!playing ? (
              <button
                type="button"
                className={styles.vslPosterBtn}
                onClick={() => play(0)}
                aria-label={`Ver cómo funciona Mitra, ${videoLength(VSL.seconds)} minutos`}
              >
                <Image
                  src={FILES.poster}
                  alt=""
                  fill
                  priority
                  sizes="(max-width: 1100px) 100vw, 1060px"
                  className={styles.vslPosterImg}
                />
                <span className={styles.vslVignette} aria-hidden="true" />
                <span className={styles.vslPlayCenter}>
                  <span className={styles.vslPlayOrb} aria-hidden="true">
                    <Play size={28} fill="currentColor" className="translate-x-0.5" />
                  </span>
                  <span className={styles.vslPlayLabel}>
                    Ver cómo funciona Mitra
                    <span className={styles.vslPlayDuration}>{videoLength(VSL.seconds)}</span>
                  </span>
                </span>
              </button>
            ) : (
              <>
                <video
                  ref={videoRef}
                  controls
                  playsInline
                  preload="auto"
                  poster={FILES.poster}
                  src={FILES.src}
                  aria-label="Cómo funciona Mitra"
                  className={styles.vslVideo}
                  onError={() => setFailed(true)}
                >
                  <track kind="captions" src={FILES.captions} srcLang="es" label="Español" default />
                </video>
                {failed && (
                  <p role="status" className={styles.vslError}>
                    No se pudo reproducir el vídeo en este dispositivo. Tienes el texto completo
                    justo debajo.
                  </p>
                )}
              </>
            )}
          </div>

          <ol className={styles.vslChapters} aria-label="Capítulos del vídeo">
            {chapters.map((chapter, index) => (
              <li key={chapter.start}>
                <button
                  type="button"
                  className={styles.vslChapterBtn}
                  aria-current={playing && active === index ? "true" : undefined}
                  onClick={() => play(chapter.start)}
                >
                  {chapter.title}
                </button>
              </li>
            ))}
          </ol>

          <details className={styles.vslTranscript}>
            <summary>
              <span>Leer lo que dice el vídeo</span>
              <ChevronDown size={15} aria-hidden="true" />
            </summary>
            <div className={styles.vslTranscriptText}>
              {chapters.map(({ start, title, text }) => (
                <p key={start}>
                  <strong>{title}.</strong> {text}
                </p>
              ))}
            </div>
          </details>
        </div>
      </div>
    </section>
  )
}
