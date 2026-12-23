"use client"

import { CirclePlay } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import { toolVideo, videoLength, type ToolVideoId } from "@/lib/videos"
import { ClipPlayer, ClipSources } from "./clip-player"

/** Entrada discreta al vídeo que explica de dónde sale una herramienta. */
export function WhyVideo({ id, className }: { id: ToolVideoId; className?: string }) {
  const video = toolVideo(id)
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex min-h-11 items-center gap-2 whitespace-nowrap text-sm font-semibold text-forest underline-offset-4 hover:underline dark:text-foreground",
            className,
          )}
        >
          <CirclePlay aria-hidden className="size-5 shrink-0 text-primary-strong" strokeWidth={1.7} />
          <span>
            Por qué esta herramienta{" "}
            <span className="font-normal text-muted-foreground">{videoLength(video.seconds)}</span>
          </span>
        </button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-3xl">
        <div className="space-y-1 pr-10">
          <DialogTitle className="font-display text-2xl font-medium leading-tight text-forest dark:text-foreground">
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
