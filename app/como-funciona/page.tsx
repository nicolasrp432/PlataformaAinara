import type { Metadata } from "next"
import Link from "next/link"
import { ArrowLeft, ArrowRight } from "lucide-react"
import { ClipPlayer, ClipSources } from "@/components/video/clip-player"
import { TOOL_VIDEOS, videoLength } from "@/lib/videos"

export const metadata: Metadata = {
  title: "De dónde sale cada herramienta",
  description:
    "Siete vídeos de menos de un minuto: de dónde viene cada herramienta de Mitra, qué se ha estudiado y qué no promete.",
  alternates: { canonical: "/como-funciona" },
}

export default function HowItWorksPage() {
  return (
    <main className="mx-auto max-w-5xl px-5 pb-20 pt-6 sm:px-8">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-forest hover:underline"
      >
        <ArrowLeft size={17} aria-hidden /> Mitra
      </Link>
      <header className="max-w-2xl space-y-4 pb-12 pt-6">
        <h1 className="font-display text-4xl font-medium leading-[1.05] tracking-tight text-forest sm:text-6xl">
          De dónde sale cada herramienta
        </h1>
        <p className="text-lg text-muted-foreground">
          Siete vídeos de menos de un minuto. Qué se ha estudiado, qué no, y cómo usarlo hoy.
        </p>
      </header>
      <ol className="space-y-16 sm:space-y-24">
        {TOOL_VIDEOS.map((video) => (
          <li
            key={video.id}
            id={video.id}
            className="grid scroll-mt-8 items-center gap-6 md:grid-cols-[1.6fr_1fr] md:gap-12"
          >
            <ClipPlayer video={video} />
            <div className="space-y-3">
              <p className="text-sm font-semibold text-primary-strong">
                {video.tool} · {videoLength(video.seconds)}
              </p>
              <h2 className="font-display text-3xl font-medium leading-tight text-forest">
                {video.title}
              </h2>
              <p className="text-muted-foreground">{video.summary}</p>
              <ClipSources video={video} />
              <Link
                href={video.href}
                prefetch={false}
                className="group inline-flex min-h-11 items-center gap-2 font-semibold text-forest hover:underline"
              >
                Abrir {video.tool}
                <ArrowRight
                  size={17}
                  aria-hidden
                  className="transition-transform duration-200 group-hover:translate-x-0.5"
                />
              </Link>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-20 max-w-2xl border-t border-hairline pt-6 text-sm text-muted-foreground">
        Mitra es una herramienta educativa, no un tratamiento. Los estudios citados describen
        tendencias de grupo; no predicen lo que te pasará a ti.
      </p>
    </main>
  )
}
