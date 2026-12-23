"use client"

import { useState, useRef, useEffect, useCallback } from "react"
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Settings,
  SkipBack,
  SkipForward,
  Captions,
  CheckCircle2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { VideoScrubber } from "@/components/video/video-scrubber"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import { ownVideo } from "@/lib/videos"

// ─── YouTube IFrame API types ────────────────────────────────────────────────

declare global {
  interface Window {
    YT: {
      Player: new (
        element: HTMLElement | string,
        config: {
          videoId: string
          /** Dominio desde el que se sirve el reproductor (youtube-nocookie.com). */
          host?: string
          playerVars?: Record<string, unknown>
          events?: {
            onReady?: () => void
            onStateChange?: (event: { data: number }) => void
          }
        }
      ) => YTPlayerInstance
      PlayerState: { ENDED: 0; PLAYING: 1; PAUSED: 2; BUFFERING: 3; CUED: 5 }
    }
    onYouTubeIframeAPIReady?: () => void
    _ytApiPromise?: Promise<void>
  }
}

interface YTPlayerInstance {
  getCurrentTime: () => number
  getDuration: () => number
  getPlayerState: () => number
  seekTo: (seconds: number, allowSeekAhead: boolean) => void
  destroy: () => void
}

// ─── Shared props ─────────────────────────────────────────────────────────────

interface VideoPlayerProps {
  src: string
  poster?: string
  title?: string
  lessonId?: string
  onProgress?: (currentTime: number, duration: number, immediate?: boolean) => void
  onComplete?: () => void
  initialProgress?: number
  autoTrackProgress?: boolean
  className?: string
}

// ─── Constants ────────────────────────────────────────────────────────────────

const PLAYBACK_SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2]
const COMPLETION_THRESHOLD = 0.9
const TRACK_INTERVAL_MS = 10_000

/**
 * El script de la IFrame API **solo** se sirve desde `youtube.com`. En
 * `youtube-nocookie.com` esa ruta no existe: devuelve 404, el callback
 * `onYouTubeIframeAPIReady` no llega nunca y la lección se quedaba con el
 * spinner girando para siempre.
 *
 * La privacidad no se pierde por cargarlo desde aquí: lo que instala cookies es
 * el reproductor, y ese se sigue sirviendo desde `youtube-nocookie.com` gracias
 * a la opción `host` del constructor (ver abajo).
 */
const YT_API_SRC = "https://www.youtube.com/iframe_api"
const YT_PLAYER_HOST = "https://www.youtube-nocookie.com"

/** Pasado este tiempo sin respuesta, se da la carga por fallida y se ofrece reintentar. */
const YT_API_TIMEOUT_MS = 12_000

// ─── URL detection ────────────────────────────────────────────────────────────

type VideoType = "youtube" | "vimeo" | "native"

function detectVideoType(src: string): VideoType {
  if (!src) return "native"
  const lower = src.toLowerCase()
  if (lower.includes("youtube.com") || lower.includes("youtu.be")) return "youtube"
  if (lower.includes("vimeo.com")) return "vimeo"
  return "native" // covers Cloudflare Stream, MP4, WebM, HLS, etc.
}

function extractYouTubeId(url: string): string {
  const patterns = [
    /[?&]v=([^&]+)/,
    /youtu\.be\/([^?#]+)/,
    /youtube\.com\/embed\/([^?#]+)/,
    /youtube\.com\/shorts\/([^?#]+)/,
  ]
  for (const re of patterns) {
    const m = url.match(re)
    if (m) return m[1]
  }
  return ""
}

function extractVimeoId(url: string): string {
  const m = url.match(/vimeo\.com\/(\d+)/)
  return m ? m[1] : ""
}

// ─── Load YouTube IFrame API (singleton) ─────────────────────────────────────

function loadYouTubeAPI(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve()
  if (window.YT?.Player) return Promise.resolve()
  if (window._ytApiPromise) return window._ytApiPromise

  window._ytApiPromise = new Promise<void>((resolve, reject) => {
    let settled = false

    const succeed = () => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve()
    }

    /**
     * Ante un fallo se descarta la promesa cacheada: si no, el primer error
     * dejaría el reproductor roto durante toda la sesión y el botón de
     * reintentar no serviría de nada.
     */
    const fail = (reason: string) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      delete window._ytApiPromise
      reject(new Error(reason))
    }

    const timer = setTimeout(() => fail("timeout"), YT_API_TIMEOUT_MS)

    const prev = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      prev?.()
      succeed()
    }

    let script = document.querySelector<HTMLScriptElement>(
      `script[src="${YT_API_SRC}"]`
    )
    if (!script) {
      script = document.createElement("script")
      script.src = YT_API_SRC
      script.async = true
      document.head.appendChild(script)
    }
    // Bloqueadores de anuncios y cortes de red hacen que el script no cargue.
    // Sin esto la promesa quedaba pendiente y el usuario veía el spinner eterno.
    script.addEventListener("error", () => fail("network"))
  })

  return window._ytApiPromise
}

// ─── YouTube Player ───────────────────────────────────────────────────────────

function YouTubePlayer({
  src,
  onProgress,
  onComplete,
  initialProgress = 0,
  autoTrackProgress = true,
  className,
}: Omit<VideoPlayerProps, "poster" | "title" | "lessonId">) {
  const containerRef = useRef<HTMLDivElement>(null)
  const playerRef = useRef<YTPlayerInstance | null>(null)
  const intervalRef = useRef<NodeJS.Timeout | null>(null)
  const hasCompletedRef = useRef(false)
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading")
  const [retryCount, setRetryCount] = useState(0)

  const videoId = extractYouTubeId(src)

  // Stable callbacks via refs so we don't re-run the effect on every render
  const onProgressRef = useRef(onProgress)
  const onCompleteRef = useRef(onComplete)
  useEffect(() => { onProgressRef.current = onProgress }, [onProgress])
  useEffect(() => { onCompleteRef.current = onComplete }, [onComplete])

  /**
   * El punto de reanudación solo importa al crear el reproductor. Si estuviera
   * en las dependencias del efecto, cada `router.refresh()` del visor de
   * lecciones (al comentar o al completar) llegaría con un `watchedSeconds`
   * nuevo y destruiría y recrearía el player en mitad de la reproducción.
   *
   * Se mantiene al día en un efecto declarado **antes** que el de creación,
   * para que al cambiar de lección el player ya lea el minuto de la nueva.
   */
  const initialProgressRef = useRef(initialProgress)
  useEffect(() => { initialProgressRef.current = initialProgress }, [initialProgress])

  useEffect(() => {
    if (!containerRef.current || !videoId) return
    const container = containerRef.current
    let destroyed = false

    setStatus("loading")
    // Cada vídeo arranca con su propio marcador: sin esto, al pasar de una
    // lección terminada a la siguiente el ref seguía en `true` y la nueva no
    // se marcaba nunca como completada.
    hasCompletedRef.current = false

    loadYouTubeAPI()
      .then(() => {
        if (destroyed || !containerRef.current) return

        // YT.Player **reemplaza** el nodo que se le pasa por su propio <iframe>,
        // y `destroy()` lo borra. Si se le entregara el div de React, al cambiar
        // de lección el player se montaría sobre un nodo ya huérfano y no se
        // vería nada. Con un hijo desechable, React solo gobierna el contenedor,
        // que YouTube nunca toca.
        const mount = document.createElement("div")
        mount.className = "w-full h-full"
        containerRef.current.replaceChildren(mount)

        playerRef.current = new window.YT.Player(mount, {
          videoId,
          // El reproductor sí se sirve desde el dominio sin cookies: es lo que
          // evita que YouTube instale cookies de seguimiento publicitario.
          host: YT_PLAYER_HOST,
          playerVars: {
            start: Math.floor(initialProgressRef.current),
            rel: 0,
            modestbranding: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: () => {
              if (!destroyed) setStatus("ready")
            },
            onStateChange: (event) => {
              if (destroyed) return
              if (event.data === 2 && autoTrackProgress && playerRef.current) {
                const player = playerRef.current
                onProgressRef.current?.(player.getCurrentTime(), player.getDuration(), true)
              }
              // Video ended → trigger completion
              if (event.data === 0 && !hasCompletedRef.current) {
                hasCompletedRef.current = true
                onCompleteRef.current?.()
              }
            },
          },
        })
      })
      .catch((err) => {
        if (destroyed) return
        console.error("No se pudo cargar el reproductor de YouTube:", err)
        setStatus("error")
      })

    return () => {
      destroyed = true
      if (intervalRef.current) clearInterval(intervalRef.current)
      try {
        playerRef.current?.destroy()
      } catch {
        // destroy() revienta si el iframe ya se fue con la navegación; da igual,
        // el contenedor se vacía a continuación.
      }
      playerRef.current = null
      container.replaceChildren()
    }
  }, [videoId, retryCount, autoTrackProgress])

  // Progress tracking — starts only after player is ready
  useEffect(() => {
    if (status !== "ready" || !autoTrackProgress) return

    intervalRef.current = setInterval(() => {
      const p = playerRef.current
      if (!p || p.getPlayerState() !== 1) return // 1 = playing

      const currentTime = p.getCurrentTime()
      const duration = p.getDuration()
      onProgressRef.current?.(currentTime, duration)

      if (!hasCompletedRef.current && duration > 0 && currentTime / duration >= COMPLETION_THRESHOLD) {
        hasCompletedRef.current = true
        onCompleteRef.current?.()
      }
    }, TRACK_INTERVAL_MS)

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [status, autoTrackProgress])

  return (
    // aspect-video aquí porque el <iframe> que crea YT.Player no hereda las
    // clases CSS — sin aspect-video en el outer div el contenedor colapsa y
    // queda área negra debajo del iframe.
    // [&_iframe]:* fuerza al iframe generado por YT a llenar el contenedor.
    <div className={cn(
      "relative aspect-video w-full overflow-hidden",
      "[&_iframe]:absolute [&_iframe]:inset-0 [&_iframe]:w-full [&_iframe]:h-full",
      className
    )}>
      {/* Contenedor estable: el player se monta en un hijo desechable (ver efecto) */}
      <div ref={containerRef} className="w-full h-full" />
      {!videoId ? (
        // Sin este caso, una URL mal formada dejaba el spinner girando para
        // siempre porque el efecto sale antes de crear el player.
        <div className="absolute inset-0 flex items-center justify-center bg-black px-6 text-center">
          <div className="space-y-1">
            <p className="text-white/80 text-sm font-medium">
              No se pudo cargar el vídeo
            </p>
            <p className="text-white/50 text-xs">
              El enlace de YouTube de esta lección no es válido.
            </p>
          </div>
        </div>
      ) : status === "error" ? (
        <div className="absolute inset-0 flex items-center justify-center bg-black px-6 text-center">
          <div className="space-y-3">
            <div className="space-y-1">
              <p className="text-white/80 text-sm font-medium">
                El vídeo está tardando demasiado
              </p>
              <p className="text-white/50 text-xs">
                Revisa tu conexión o desactiva el bloqueador de anuncios para
                esta página.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="border-white/25 bg-transparent text-white hover:bg-white/10 hover:text-white"
              onClick={() => setRetryCount((n) => n + 1)}
            >
              Reintentar
            </Button>
          </div>
        </div>
      ) : (
        status === "loading" && (
          <div className="absolute inset-0 flex items-center justify-center bg-black">
            <div className="flex flex-col items-center gap-3">
              <div className="animate-spin rounded-full h-12 w-12 border-4 border-white/20 border-t-white" />
              <p className="text-white/60 text-sm">Cargando video...</p>
            </div>
          </div>
        )
      )}
    </div>
  )
}

// ─── Vimeo Player ─────────────────────────────────────────────────────────────

function VimeoPlayer({
  src,
  className,
}: Pick<VideoPlayerProps, "src" | "className">) {
  const videoId = extractVimeoId(src)

  return (
    <div className={cn("relative aspect-video w-full overflow-hidden", className)}>
      <iframe
        src={`https://player.vimeo.com/video/${videoId}?badge=0&autopause=0&player_id=0`}
        className="absolute inset-0 h-full w-full"
        allow="autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media"
        allowFullScreen
        title="Vimeo video player"
      />
    </div>
  )
}

// ─── Native Video Player (Cloudflare Stream, MP4, WebM, HLS) ─────────────────

function NativePlayer({
  src,
  poster,
  title,
  onProgress,
  onComplete,
  initialProgress = 0,
  autoTrackProgress = true,
  className,
}: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const own = ownVideo(src)
  const [captions, setCaptions] = useState(true)
  const containerRef = useRef<HTMLDivElement>(null)
  const progressInterval = useRef<NodeJS.Timeout | null>(null)

  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(1)
  const [isMuted, setIsMuted] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [showControls, setShowControls] = useState(true)
  const [playbackSpeed, setPlaybackSpeed] = useState(1)
  const [isBuffering, setIsBuffering] = useState(false)
  const [buffered, setBuffered] = useState(0)
  const [hasCompleted, setHasCompleted] = useState(false)
  const hasCompletedRef = useRef(false)
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  const onProgressRef = useRef(onProgress)
  const onCompleteRef = useRef(onComplete)
  const initialProgressRef = useRef(initialProgress)
  const volumeRef = useRef(volume)
  const durationRef = useRef(duration)
  const isMutedRef = useRef(isMuted)
  const isFullscreenRef = useRef(isFullscreen)

  useEffect(() => { onProgressRef.current = onProgress }, [onProgress])
  useEffect(() => { onCompleteRef.current = onComplete }, [onComplete])
  useEffect(() => { initialProgressRef.current = initialProgress }, [initialProgress])
  useEffect(() => { volumeRef.current = volume }, [volume])
  useEffect(() => { durationRef.current = duration }, [duration])
  useEffect(() => { isMutedRef.current = isMuted }, [isMuted])
  useEffect(() => { isFullscreenRef.current = isFullscreen }, [isFullscreen])

  // Reiniciar estado de completado si cambia la fuente del vídeo
  useEffect(() => {
    hasCompletedRef.current = false
    setHasCompleted(false)
  }, [src])

  // Limpiar temporizador de controles al desmontar
  useEffect(() => {
    return () => {
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current)
    }
  }, [])

  const formatTime = (seconds: number) => {
    if (isNaN(seconds)) return "0:00"
    const h = Math.floor(seconds / 3600)
    const m = Math.floor((seconds % 3600) / 60)
    const s = Math.floor(seconds % 60)
    if (h > 0) {
      return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`
    }
    return `${m}:${s.toString().padStart(2, "0")}`
  }

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    const onLoaded = () => {
      setDuration(video.duration)
      const startAt = initialProgressRef.current
      if (startAt > 0 && startAt < video.duration) {
        video.currentTime = startAt
      }
    }
    const onBufferedChange = () => {
      if (video.buffered.length > 0) {
        setBuffered(video.buffered.end(video.buffered.length - 1))
      }
    }

    const onTimeUpdate = () => {
      setCurrentTime(video.currentTime)
      onBufferedChange()
      if (!hasCompletedRef.current && video.duration > 0 && video.currentTime / video.duration >= COMPLETION_THRESHOLD) {
        hasCompletedRef.current = true
        setHasCompleted(true)
        onCompleteRef.current?.()
      }
    }
    const onPlay = () => setIsPlaying(true)
    const onPause = () => {
      setIsPlaying(false)
      if (autoTrackProgress && !video.ended) onProgressRef.current?.(video.currentTime, video.duration, true)
    }
    const onWaiting = () => setIsBuffering(true)
    const onCanPlay = () => setIsBuffering(false)

    video.addEventListener("loadedmetadata", onLoaded)
    // El <video> llega en el HTML: los metadatos pueden cargar antes que React.
    if (video.readyState >= HTMLMediaElement.HAVE_METADATA) onLoaded()
    video.addEventListener("timeupdate", onTimeUpdate)
    video.addEventListener("play", onPlay)
    video.addEventListener("pause", onPause)
    video.addEventListener("waiting", onWaiting)
    video.addEventListener("canplay", onCanPlay)
    video.addEventListener("progress", onBufferedChange)

    return () => {
      video.removeEventListener("loadedmetadata", onLoaded)
      video.removeEventListener("timeupdate", onTimeUpdate)
      video.removeEventListener("progress", onBufferedChange)
      video.removeEventListener("play", onPlay)
      video.removeEventListener("pause", onPause)
      video.removeEventListener("waiting", onWaiting)
      video.removeEventListener("canplay", onCanPlay)
    }
  }, [src, autoTrackProgress])

  useEffect(() => {
    if (autoTrackProgress && isPlaying) {
      progressInterval.current = setInterval(() => {
        if (videoRef.current) {
          onProgressRef.current?.(videoRef.current.currentTime, videoRef.current.duration)
        }
      }, TRACK_INTERVAL_MS)
    }
    return () => {
      if (progressInterval.current) clearInterval(progressInterval.current)
    }
  }, [autoTrackProgress, isPlaying])

  useEffect(() => {
    const onFSChange = () => setIsFullscreen(!!document.fullscreenElement)
    document.addEventListener("fullscreenchange", onFSChange)
    return () => document.removeEventListener("fullscreenchange", onFSChange)
  }, [])

  const togglePlay = useCallback(() => {
    const v = videoRef.current
    if (!v) return
    if (v.paused) {
      void v.play()
    } else {
      v.pause()
    }
  }, [])

  const toggleMute = useCallback(() => {
    const v = videoRef.current
    if (!v) return
    const nextMuted = !isMutedRef.current
    v.muted = nextMuted
    setIsMuted(nextMuted)
  }, [])

  const toggleFullscreen = useCallback(async () => {
    if (!containerRef.current) return
    if (isFullscreenRef.current) await document.exitFullscreen()
    else await containerRef.current.requestFullscreen()
  }, [])

  const skip = useCallback((seconds: number) => {
    const v = videoRef.current
    if (!v) return
    const maxDur = durationRef.current || v.duration || 0
    v.currentTime = Math.max(0, Math.min(maxDur, v.currentTime + seconds))
  }, [])

  const handleSeek = useCallback((time: number) => {
    const v = videoRef.current
    if (!v) return
    v.currentTime = time
    setCurrentTime(time)
  }, [])

  const handleVolumeChange = useCallback((value: number[]) => {
    const newVol = value[0]
    setVolume(newVol)
    setIsMuted(newVol === 0)
    const v = videoRef.current
    if (!v) return
    v.volume = newVol
    v.muted = newVol === 0
  }, [])

  const handleSpeedChange = useCallback((speed: number) => {
    setPlaybackSpeed(speed)
    const v = videoRef.current
    if (v) v.playbackRate = speed
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!containerRef.current?.contains(document.activeElement)) return
      switch (e.key) {
        case " ":
        case "k":
          e.preventDefault()
          togglePlay()
          break
        case "ArrowLeft":
          e.preventDefault()
          skip(-10)
          break
        case "ArrowRight":
          e.preventDefault()
          skip(10)
          break
        case "ArrowUp":
          e.preventDefault()
          handleVolumeChange([Math.min(1, volumeRef.current + 0.1)])
          break
        case "ArrowDown":
          e.preventDefault()
          handleVolumeChange([Math.max(0, volumeRef.current - 0.1)])
          break
        case "m":
          e.preventDefault()
          toggleMute()
          break
        case "f":
          e.preventDefault()
          void toggleFullscreen()
          break
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [togglePlay, skip, handleVolumeChange, toggleMute, toggleFullscreen])

  // Con los controles a la vista, los subtítulos suben para no quedar debajo.
  const controlsVisible = showControls || !isPlaying
  const liftCaptions = useCallback(() => {
    const cues = videoRef.current?.textTracks?.[0]?.cues
    if (!cues) return
    const lifted = (videoRef.current?.clientHeight ?? 0) < 300 ? 40 : 64
    for (const cue of Array.from(cues) as VTTCue[]) {
      cue.snapToLines = !controlsVisible
      cue.line = controlsVisible ? lifted : "auto"
    }
  }, [controlsVisible])
  // isPlaying: si la pista cargó antes que React, el primer play los coloca.
  useEffect(liftCaptions, [liftCaptions, isPlaying])

  const showControlsTemporarily = useCallback(() => {
    setShowControls(true)
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current)
    controlsTimeoutRef.current = setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) setShowControls(false)
    }, 3000)
  }, [])

  // Al empezar a reproducir también se esconden: en táctil no hay ratón que lo dispare.
  useEffect(() => {
    if (isPlaying) showControlsTemporarily()
  }, [isPlaying, showControlsTemporarily])

  return (
    <div
      ref={containerRef}
      className={cn(
        "group relative aspect-video w-full overflow-hidden",
        isFullscreen && "fixed inset-0 z-50 aspect-auto h-screen w-screen bg-black",
        className
      )}
      onMouseMove={showControlsTemporarily}
      onMouseLeave={() => isPlaying && setShowControls(false)}
      tabIndex={0}
    >
      <video
        ref={videoRef}
        src={own?.src ?? src}
        poster={poster ?? own?.poster}
        className="h-full w-full object-cover"
        onClick={togglePlay}
        playsInline
      >
        {own && <track kind="captions" src={own.captions} srcLang="es" label="Español" default onLoad={liftCaptions} />}
      </video>

      {isBuffering && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/20">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-white/20 border-t-white" />
        </div>
      )}

      {!isPlaying && !isBuffering && (
        <button
          type="button"
          aria-label="Reproducir"
          className="absolute inset-0 flex items-center justify-center bg-black/20 pb-14 sm:pb-0"
          onClick={togglePlay}
        >
          <div className="grid size-14 place-items-center sm:size-20 rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105">
            <Play className="ml-0.5 h-6 w-6 sm:ml-1 sm:h-8 sm:w-8" fill="currentColor" />
          </div>
        </button>
      )}

      {hasCompleted && (
        <div className="absolute top-4 right-4 flex items-center gap-2 bg-success/20 text-white px-3 py-1.5 rounded-full text-sm font-medium">
          <CheckCircle2 className="h-4 w-4" />
          Completado
        </div>
      )}

      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent pt-10 sm:pt-16 pb-3 sm:pb-4 px-3 sm:px-4 transition-opacity duration-300",
          showControls || !isPlaying ? "opacity-100" : "opacity-0"
        )}
      >
        {/* Time display — above slider on mobile so controls row fits */}
        <div className="flex items-center justify-between mb-1 sm:hidden">
          <span className="text-white text-xs tabular-nums opacity-80">
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>
          {title && <p className="text-white text-xs truncate opacity-75 ml-2 max-w-[55%]">{title}</p>}
        </div>

        <div className="pointer-events-auto -my-2 mb-1 sm:mb-2">
          <VideoScrubber
            currentTime={currentTime}
            duration={duration}
            buffered={buffered}
            onSeek={handleSeek}
            // Mientras se arrastra, los controles no se esconden solos.
            onScrubStart={() => setShowControls(true)}
            onScrubEnd={showControlsTemporarily}
            formatTime={formatTime}
          />
        </div>

        <div className="pointer-events-auto flex items-center justify-between">
          {/* Left controls */}
          <div className="flex items-center gap-1 sm:gap-2">
            <Button variant="ghost" size="icon" className="text-white hover:bg-white/20 h-8 w-8 sm:h-10 sm:w-10" onClick={togglePlay} aria-label={isPlaying ? "Pausar" : "Reproducir"}>
              {isPlaying ? <Pause className="h-4 w-4 sm:h-5 sm:w-5" /> : <Play className="h-4 w-4 sm:h-5 sm:w-5" />}
            </Button>
            <Button variant="ghost" size="icon" className="text-white hover:bg-white/20 h-8 w-8 sm:h-10 sm:w-10" onClick={() => skip(-10)} aria-label="Retroceder 10 segundos">
              <SkipBack className="h-4 w-4 sm:h-5 sm:w-5" />
            </Button>
            <Button variant="ghost" size="icon" className="text-white hover:bg-white/20 h-8 w-8 sm:h-10 sm:w-10" onClick={() => skip(10)} aria-label="Avanzar 10 segundos">
              <SkipForward className="h-4 w-4 sm:h-5 sm:w-5" />
            </Button>

            {/* Volume — hidden on mobile (use hardware volume) */}
            <div className="hidden sm:flex items-center gap-2 group/volume">
              <Button variant="ghost" size="icon" className="text-white hover:bg-white/20" onClick={toggleMute} aria-label={isMuted || volume === 0 ? "Activar sonido" : "Silenciar"}>
                {isMuted || volume === 0 ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
              </Button>
              <div className="w-0 overflow-hidden transition-[width] duration-200 ease-out group-hover/volume:w-24 group-focus-within/volume:w-24">
                <Slider
                  value={[isMuted ? 0 : volume]}
                  max={1}
                  step={0.01}
                  onValueChange={handleVolumeChange}
                  className="cursor-pointer"
                />
              </div>
            </div>

            {/* Time — visible only on sm+ (shown above slider on mobile) */}
            <span className="hidden sm:inline text-white text-sm tabular-nums ml-1">
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>
          </div>

          {/* Right controls */}
          <div className="flex items-center gap-1 sm:gap-2">
            {own && (
              <Button
                variant="ghost"
                size="icon"
                className={cn(
                  "h-8 w-8 text-white hover:bg-white/20 sm:h-10 sm:w-10",
                  !captions && "opacity-50"
                )}
                aria-label="Subtítulos"
                aria-pressed={captions}
                onClick={() => {
                  const track = videoRef.current?.textTracks?.[0]
                  if (track) track.mode = captions ? "hidden" : "showing"
                  setCaptions(!captions)
                }}
              >
                <Captions className="h-4 w-4 sm:h-5 sm:w-5" />
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="text-white hover:bg-white/20 text-xs sm:text-sm px-2 sm:px-3 h-8 sm:h-9">
                  {playbackSpeed}x
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {PLAYBACK_SPEEDS.map((speed) => (
                  <DropdownMenuItem
                    key={speed}
                    onClick={() => handleSpeedChange(speed)}
                    className={cn(playbackSpeed === speed && "bg-accent")}
                  >
                    {speed}x
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Settings — hidden on mobile to save horizontal space */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="hidden sm:inline-flex text-white hover:bg-white/20">
                  <Settings className="h-5 w-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem>Calidad: Auto</DropdownMenuItem>
                <DropdownMenuItem>Subtítulos: Off</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Button variant="ghost" size="icon" className="text-white hover:bg-white/20 h-8 w-8 sm:h-10 sm:w-10" onClick={toggleFullscreen}>
              {isFullscreen ? <Minimize className="h-4 w-4 sm:h-5 sm:w-5" /> : <Maximize className="h-4 w-4 sm:h-5 sm:w-5" />}
            </Button>
          </div>
        </div>

        {/* Title — desktop only (shown inline with time on mobile) */}
        {title && (
          <p className="hidden sm:block text-white text-sm mt-2 truncate opacity-75">{title}</p>
        )}
      </div>
    </div>
  )
}

// ─── Main VideoPlayer (router) ────────────────────────────────────────────────

export function VideoPlayer(props: VideoPlayerProps) {
  const type = detectVideoType(props.src)

  if (type === "youtube") {
    return <YouTubePlayer {...props} />
  }

  if (type === "vimeo") {
    return <VimeoPlayer src={props.src} className={props.className} />
  }

  // Native: Cloudflare Stream, MP4, WebM, HLS — mantiene el player completo
  return <NativePlayer {...props} />
}
