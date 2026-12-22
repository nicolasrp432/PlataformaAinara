import { createClient } from "@/lib/supabase/server"
import { NextRequest, NextResponse } from "next/server"
import { createTusUploadUrl, getVideoDetails } from "@/lib/cloudflare-stream"

export async function POST(request: NextRequest) {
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
