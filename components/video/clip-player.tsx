"use client"

import { useState } from "react"
import { videoFiles, type MitraVideo } from "@/lib/videos"

/**
 * Reproductor para los vídeos propios: controles nativos, subtítulos y un
 * aviso claro si el archivo no carga. No descarga nada hasta que se monta.
 */
export function ClipPlayer({ video, autoPlay }: { video: MitraVideo; autoPlay?: boolean }) {
  const [failed, setFailed] = useState(false)
  const files = videoFiles(video.id)
  if (failed)
    return (
      <p role="status" className="grid aspect-video place-items-center rounded-2xl bg-stage p-6 text-center text-sm text-white">
        No hemos podido cargar el vídeo. Comprueba tu conexión y vuelve a abrirlo.
      </p>
    )
  return (
    <video
      controls
      playsInline
      autoPlay={autoPlay}
      preload="metadata"
      poster={files.poster}
      src={files.src}
      aria-label={video.title}
      onError={() => setFailed(true)}
      className="block aspect-video w-full rounded-2xl bg-stage"
    >
      <track kind="captions" src={files.captions} srcLang="es" label="Español" default />
    </video>
  )
}

export function ClipSources({ video, className }: { video: MitraVideo; className?: string }) {
  return (
    <p className={className ?? "text-sm text-muted-foreground"}>
      {video.sources.length > 1 ? "Fuentes" : "Fuente"}:{" "}
      {video.sources.map((source, index) => (
        <span key={source.url}>
          {index > 0 && " · "}
          <a
            href={source.url}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-4 hover:text-foreground"
          >
            {source.label}
          </a>
        </span>
      ))}
    </p>
  )
}
