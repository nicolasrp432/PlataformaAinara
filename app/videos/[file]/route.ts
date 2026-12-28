import { NextResponse } from "next/server"
import { canWatchLessonVideo } from "@/lib/data-access"
import { r2Config, videoFile, watchUrl } from "@/lib/r2"
import { createClient } from "@/lib/supabase/server"
import { isPublicVideo } from "@/lib/videos"

/**
 * `/videos/<id>.mp4` cuando el archivo vive en Cloudflare y no en `public/`.
 * Los de la portada y las herramientas son para cualquiera; los de una clase
 * pasan por el mismo candado que la clase. El vídeo no atraviesa este servidor:
 * se redirige a un enlace firmado que caduca.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const file = videoFile((await params).file)
  if (!file) return new NextResponse(null, { status: 404 })

  const open = isPublicVideo(file.id)
  if (!open) {
    const { data: { user } } = await (await createClient()).auth.getUser()
    if (!user) return new NextResponse(null, { status: 401 })
    if (!(await canWatchLessonVideo(user.id, `/videos/${file.id}.mp4`))) return new NextResponse(null, { status: 403 })
  }

  const config = r2Config()
  if (!config) {
    console.error("[videos] Falta la configuración de R2.")
    return new NextResponse(null, { status: 503 })
  }
  const url = watchUrl(config, `${file.id}.${file.type}`)
  const cache = open ? "public, max-age=3600" : "private, no-store"

  // Los subtítulos tienen que salir de nuestro dominio para que el navegador los acepte.
  if (file.type === "vtt") {
    const captions = await fetch(url, { cache: "no-store" })
    if (!captions.ok) return new NextResponse(null, { status: captions.status === 404 ? 404 : 502 })
    return new NextResponse(await captions.text(), { headers: { "Content-Type": "text/vtt; charset=utf-8", "Cache-Control": cache } })
  }
  return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": cache } })
}
