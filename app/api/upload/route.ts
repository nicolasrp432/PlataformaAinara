import { randomBytes } from "node:crypto"
import { createClient } from "@/lib/supabase/server"
import { NextRequest, NextResponse } from "next/server"
import { createTusUploadUrl, getVideoDetails } from "@/lib/cloudflare-stream"
import { isUploadToken, r2Config, uploadUrl, videoFile, watchUrl } from "@/lib/r2"
import { UPLOAD_PREFIX } from "@/lib/videos"

const noR2 = () => NextResponse.json({ error: "Falta la configuración de Cloudflare R2 en el servidor." }, { status: 503 })

export async function POST(request: NextRequest) {
  // `scripts/video/publicar.mjs --subir`: el nombre lo pone quien produce el vídeo.
  if (isUploadToken(request.headers.get("authorization"))) {
    const file = videoFile((await request.json().catch(() => null))?.fileName)
    if (!file) return NextResponse.json({ error: "Nombre inválido: minúsculas, números y guiones, en .mp4 o .vtt." }, { status: 400 })
    const config = r2Config()
    if (!config) return noR2()
    return NextResponse.json({ uploadUrl: uploadUrl(config, `${file.id}.${file.type}`, file.contentType), contentType: file.contentType })
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single()

  if (profile?.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const body = await request.json().catch(() => null)
  const { fileName, size, lessonId, uploadPurpose } = body ?? {}

  if (!Number.isSafeInteger(size) || size <= 0 || size > 5 * 1024 ** 3) {
    return NextResponse.json({ error: "Tamaño de vídeo inválido." }, { status: 400 })
  }
  if (typeof fileName !== "string" || !fileName.trim()) {
    return NextResponse.json({ error: "fileName is required" }, { status: 400 })
  }

  // Las clases van al depósito privado. Los testimonios siguen en Stream, que los convierte.
  const r2 = uploadPurpose === "community_testimonial" ? null : r2Config()
  if (r2) {
    if (!/\.mp4$/i.test(fileName)) {
      return NextResponse.json({ error: "Sube la clase en MP4 (H.264). Es el formato que se ve en todos los dispositivos." }, { status: 400 })
    }
    const id = UPLOAD_PREFIX + randomBytes(8).toString("hex")
    return NextResponse.json({ method: "PUT", uploadUrl: uploadUrl(r2, `${id}.mp4`, "video/mp4"), videoId: id, videoUrl: `/videos/${id}.mp4` })
  }

  try {
    const upload = await createTusUploadUrl(fileName, {
      size,
      maxDurationSeconds: uploadPurpose === "community_testimonial" ? 90 : 7200,
      requireSignedURLs: false,
      meta: {
        lessonId: typeof lessonId === "string" ? lessonId : "",
        uploadPurpose: uploadPurpose === "community_testimonial" ? uploadPurpose : "lesson",
      },
    })
    return NextResponse.json({ uploadUrl: upload.uploadUrl, videoId: upload.uid })
  } catch {
    return NextResponse.json({ error: "Failed to create upload URL" }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  // Comprobar lo subido antes de quitar un vídeo de `public/`.
  if (isUploadToken(request.headers.get("authorization"))) {
    const file = videoFile(request.nextUrl.searchParams.get("file"))
    if (!file) return NextResponse.json({ error: "Nombre inválido." }, { status: 400 })
    const config = r2Config()
    return config ? NextResponse.json({ url: watchUrl(config, `${file.id}.${file.type}`) }) : noR2()
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single()
  if (profile?.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const { searchParams } = new URL(request.url)
  const videoId = searchParams.get("videoId")

  if (!videoId) {
    return NextResponse.json({ error: "videoId is required" }, { status: 400 })
  }

  try {
    const video = await getVideoDetails(videoId)
    return NextResponse.json({
      videoId: video.uid,
      status: video.status.state,
      readyToStream: video.readyToStream,
      duration: video.duration,
      thumbnail: video.thumbnail,
      playback: video.playback,
      input: video.input,
    })
  } catch {
    return NextResponse.json({ error: "Failed to get video status" }, { status: 500 })
  }
}
