import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { getAccessTier } from "@/lib/data-access"
import { hasFullAccess } from "@/lib/access"
import { createClient } from "@/lib/supabase/server"
import { createTusUploadUrl, getVideoDetails } from "@/lib/cloudflare-stream"
import { TESTIMONIAL_CONSENT_VERSION, TESTIMONIAL_MAX_DURATION_SECONDS, validateTestimonialUpload } from "@/lib/community-testimonials"

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 })

  if (!hasFullAccess(await getAccessTier(user.id))) return NextResponse.json({ error: "Se requiere acceso completo." }, { status: 403 })
  const body = await request.json().catch(() => null)
  const errors = body ? validateTestimonialUpload(body) : ["Solicitud inválida"]
  if (!Number.isSafeInteger(body?.size)) errors.push("Tamaño de vídeo inválido.")
  if (errors.length) return NextResponse.json({ error: errors[0], errors }, { status: 400 })

  try {
    const upload = await createTusUploadUrl(body.fileName, {
      size: body.size,
      maxDurationSeconds: TESTIMONIAL_MAX_DURATION_SECONDS,
      requireSignedURLs: false,
      meta: { kind: "community-testimonial", authorId: user.id },
    })
    const { data, error } = await supabase.from("community_testimonials").insert({
      author_id: user.id, video_id: upload.uid, caption: body.caption.trim(),
      duration_seconds: Number(body.duration), status: "draft",
      consent_method: "uploader_checkbox", audience: "registered_users",
      consent_version: TESTIMONIAL_CONSENT_VERSION, consent_granted_at: new Date().toISOString(),
    }).select("id").single()
    if (error) throw error
    return NextResponse.json({ testimonialId: data.id, uploadUrl: upload.uploadUrl, videoId: upload.uid })
  } catch {
    return NextResponse.json({ error: "No se pudo iniciar la subida" }, { status: 500 })
  }
}

async function checkStatus(request: NextRequest, update: boolean) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 })
  if (!hasFullAccess(await getAccessTier(user.id))) return NextResponse.json({ error: "Se requiere acceso completo." }, { status: 403 })
  const id = z.string().uuid().safeParse(request.nextUrl.searchParams.get("testimonialId"))
  if (!id.success) return NextResponse.json({ error: "Testimonio inválido." }, { status: 400 })
  const { data: testimonial } = await supabase.from("community_testimonials")
    .select("id,video_id,status").eq("author_id", user.id).eq("id", id.data).is("deleted_at", null).maybeSingle()
  if (!testimonial?.video_id) return NextResponse.json({ error: "No encontrado." }, { status: 404 })
  if (!update || !["draft", "processing"].includes(testimonial.status)) {
    return NextResponse.json({ status: testimonial.status, ready: ["pending_review", "published"].includes(testimonial.status) })
  }
  try {
    const video = await getVideoDetails(testimonial.video_id)
    if (video.uid !== testimonial.video_id || (video.meta?.authorId ?? video.meta?.authorid) !== user.id || video.meta?.kind !== "community-testimonial") {
      return NextResponse.json({ error: "No se pudo verificar el vídeo." }, { status: 409 })
    }
    const accepted = video.readyToStream && video.input?.height > video.input?.width &&
      video.duration > 0 && video.duration <= TESTIMONIAL_MAX_DURATION_SECONDS && Boolean(video.playback?.hls)
    const rejected = video.status.state === "error" || (video.readyToStream && !accepted)
    const status = accepted ? "pending_review" : rejected ? "draft" : "processing"
    if (testimonial.status !== status || rejected) {
      const { data, error } = await supabase.from("community_testimonials")
        .update({
          status,
          ...(accepted ? { playback_url: video.playback.hls, thumbnail_url: video.thumbnail, duration_seconds: video.duration } : {}),
          rejection_reason: rejected ? "El vídeo no se pudo procesar o no cumple el formato." : null,
        })
        .eq("author_id", user.id).eq("id", testimonial.id).eq("status", testimonial.status)
        .eq("video_id", video.uid).is("deleted_at", null).select("id").maybeSingle()
      if (error || !data) return NextResponse.json({ error: "No se pudo actualizar el estado." }, { status: 409 })
    }
    return NextResponse.json({ status, ready: accepted })
  } catch {
    return NextResponse.json({ error: "No se pudo consultar el procesamiento." }, { status: 503 })
  }
}

export async function GET(request: NextRequest) {
  return checkStatus(request, false)
}

export async function PATCH(request: NextRequest) {
  return checkStatus(request, true)
}
