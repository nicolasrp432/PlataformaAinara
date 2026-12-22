"use client"

import dynamic from "next/dynamic"
import { useState } from "react"
import { CirclePlay } from "lucide-react"

const Player = dynamic(() => import("@/components/video/video-player").then(m => m.VideoPlayer), {
  ssr: false,
  loading: () => <div role="status" className="grid aspect-video place-items-center rounded-xl bg-muted">Cargando vídeo…</div>,
})

export function TestimonialPlayer({ src, title }: { src: string; title: string }) {
  const [open, setOpen] = useState(false)
  if (open) return <Player src={src} title={title} />
  return (
    <button className="flex min-h-14 w-full items-center gap-3 rounded-xl bg-muted px-4 font-medium hover:bg-primary/20"
      onClick={() => setOpen(true)} aria-label={`Abrir vídeo de ${title}`}>
      <CirclePlay aria-hidden /> Ver vídeo
    </button>
  )
}
