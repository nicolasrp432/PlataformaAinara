"use client"

import Image from "next/image"
import Link from "next/link"
import { useState } from "react"
import { ArrowRight, Play } from "lucide-react"
import { ClipPlayer, ClipSources } from "@/components/video/clip-player"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { TOOL_VIDEOS, videoFiles, videoLength } from "@/lib/videos"
import styles from "./sales.module.css"

/** Una herramienta, un vídeo corto: qué es, de dónde sale y qué no promete. */
export function ToolTheatre() {
  const [playing, setPlaying] = useState<string | null>(null)
  return (
    <Tabs
      defaultValue={TOOL_VIDEOS[0].id}
      onValueChange={() => setPlaying(null)}
      className={styles.theatre}
      data-gsap="reveal"
    >
      <TabsList aria-label="Herramientas de Mitra" className={styles.theatreList}>
        {TOOL_VIDEOS.map((video) => (
          <TabsTrigger key={video.id} value={video.id} className={styles.theatreTab}>
            {video.tool}
          </TabsTrigger>
        ))}
      </TabsList>
      {TOOL_VIDEOS.map((video) => (
        <TabsContent key={video.id} value={video.id} className={styles.theatrePanel}>
          {playing === video.id ? (
            <ClipPlayer video={video} autoPlay />
          ) : (
            <button
              type="button"
              className={styles.theatrePoster}
              onClick={() => setPlaying(video.id)}
              aria-label={`Reproducir: ${video.title}, ${video.seconds} segundos`}
            >
              <Image
                src={videoFiles(video.id).poster}
                alt=""
                fill
                sizes="(max-width: 1023px) 100vw, 820px"
                className="object-cover"
              />
              <span className={styles.vslPlayOrb} aria-hidden="true">
                <Play size={26} fill="currentColor" className="translate-x-0.5" />
              </span>
              <span className={styles.theatreTime} aria-hidden="true">
                {videoLength(video.seconds)}
              </span>
            </button>
          )}
          <div className={styles.theatreCaption}>
            <div>
              <h3 className="font-display text-2xl tracking-tight sm:text-3xl">{video.title}</h3>
              <p className="mt-1.5 text-[#535D59]">{video.summary}</p>
            </div>
            <ClipSources video={video} className="shrink-0 text-sm text-[#535D59]" />
          </div>
        </TabsContent>
      ))}
      <Link href="/como-funciona" className={`${styles.ctaText} ${styles.theatreAll}`}>
        Ver los siete vídeos <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </Tabs>
  )
}
