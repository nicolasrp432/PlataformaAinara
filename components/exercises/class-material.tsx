"use client"

import dynamic from "next/dynamic"
import { RichText } from "@/components/ui/rich-text"

const VideoPlayer = dynamic(() => import("@/components/video/video-player").then((mod) => mod.VideoPlayer), {
  ssr: false,
  loading: () => (
    <div className="shimmer aspect-video" role="status">
      Cargando reproductor…
    </div>
  ),
})

type MaterialProps = {
  lesson: {
    id: string
    title: string
    contentType: string
    videoUrl: string | null
    description: string | null
    transcript: string | null
    watchedSeconds?: number
  }
  onProgress?: (position: number, duration: number, immediate?: boolean) => void
  onComplete?: () => void
}

export function ClassMaterial({ lesson, onProgress, onComplete }: MaterialProps) {
  if (lesson.contentType === "text") {
    return (
      <article className="mx-auto max-w-4xl px-4 py-2">
        <RichText
          text={
            lesson.transcript || lesson.description || "El contenido de esta lectura está en preparación."
          }
          className="text-base leading-relaxed"
        />
      </article>
    )
  }
  if (!lesson.videoUrl) {
    return (
      <div className="mx-auto max-w-4xl rounded-2xl bg-muted p-6 text-center">
        <p className="font-semibold">{lesson.contentType === "audio" ? "Audio" : "Vídeo"} en preparación</p>
        <p className="mt-2 text-sm text-muted-foreground">
          Consulta los recursos disponibles o vuelve al temario.
        </p>
      </div>
    )
  }
  if (lesson.contentType === "audio") {
    return (
      <audio
        controls
        src={lesson.videoUrl}
        className="mx-auto w-full max-w-4xl"
        aria-label={lesson.title}
        onLoadedMetadata={({ currentTarget: audio }) => {
          if (lesson.watchedSeconds && lesson.watchedSeconds < audio.duration)
            audio.currentTime = lesson.watchedSeconds
        }}
        onTimeUpdate={({ currentTarget: audio }) => onProgress?.(audio.currentTime, audio.duration)}
        onPause={({ currentTarget: audio }) => onProgress?.(audio.currentTime, audio.duration, true)}
        onEnded={onComplete}
      />
    )
  }
  return (
    <div className="aspect-video min-h-48 w-full overflow-hidden">
      <VideoPlayer
        src={lesson.videoUrl}
        title={lesson.title}
        lessonId={lesson.id}
        autoTrackProgress={Boolean(onProgress)}
        initialProgress={lesson.watchedSeconds}
        onProgress={onProgress}
        onComplete={onComplete}
        className="h-full w-full"
      />
    </div>
  )
}
