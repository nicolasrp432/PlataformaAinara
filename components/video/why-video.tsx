"use client"

import Image from "next/image"
import { Play } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import { toolVideo, videoFiles, videoLength, type ToolVideoId } from "@/lib/videos"
import { ClipPlayer, ClipSources } from "./clip-player"

/** Tarjeta con el fotograma real del vídeo que explica una herramienta. */
export function WhyVideo({ id, className }: { id: ToolVideoId; className?: string }) {
  const video = toolVideo(id)
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label={`Ver el vídeo «${video.title}», ${videoLength(video.seconds)}`}
          className={cn(
            "group flex w-full max-w-md items-center gap-3.5 rounded-lg border border-hairline bg-card p-2 pr-4 text-left text-forest transition-[border-color,box-shadow,transform] duration-200 hover:border-forest/20 hover:shadow-[0_8px_24px_#1b2b2914] active:scale-[0.99]",
            className,
          )}
        >
          <span className="relative aspect-video w-32 shrink-0 overflow-hidden rounded-sm bg-stage">
            <Image
              src={videoFiles(id).poster}
              alt=""
              fill
              sizes="128px"
              className="object-cover object-right motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105"
            />
            <span aria-hidden className="absolute inset-0 grid place-items-center bg-stage/20">
              <span className="grid size-9 place-items-center rounded-full bg-primary text-primary-foreground shadow-[0_4px_14px_#0008]">
                <Play className="ml-0.5 size-4 fill-current" strokeWidth={0} />
              </span>
            </span>
          </span>
          <span className="min-w-0">
            <span className="block text-xs text-muted-foreground">
              Vídeo · {videoLength(video.seconds)}
            </span>
            <span className="mt-0.5 block text-pretty text-[0.95rem] font-semibold leading-snug">
              {video.title}
            </span>
          </span>
        </button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-3xl">
        <div className="space-y-1 pr-10">
          <DialogTitle className="font-display text-2xl font-medium leading-tight text-forest">
            {video.title}
          </DialogTitle>
          <DialogDescription>{video.summary}</DialogDescription>
        </div>
        <ClipPlayer video={video} autoPlay />
        <ClipSources video={video} />
      </DialogContent>
    </Dialog>
  )
}
