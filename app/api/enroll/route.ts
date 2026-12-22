import { createClient } from "@/lib/supabase/server"
import { NextRequest, NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { enrollSchema } from "@/lib/validations/enroll"
import { rateLimit, rateLimitResponse, maybeSweep } from "@/lib/rate-limit"
import { canEnterPlatform, resolveAccessTier } from "@/lib/access"

// POST - Enroll user in a formation
export async function POST(request: NextRequest) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  maybeSweep()
  const rl = rateLimit(request, "enroll", { windowMs: 60_000, max: 20 }, user.id)
  const rlResp = rateLimitResponse(rl)
  if (rlResp) return rlResp

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const parsed = enrollSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Datos inválidos" },
      { status: 400 },
    )
  }
  const { formationId } = parsed.data
  const [course, account] = await Promise.all([
    supabase.from("formations").select("id,slug,is_published").eq("id", formationId).maybeSingle(),
    supabase.from("profiles").select("access_status,role,has_lifetime_access").eq("id", user.id).single(),
  ])
  if (account.error || course.error) {
    return NextResponse.json({ error: "No se pudo comprobar el acceso." }, { status: 503 })
  }
  if (!course.data?.is_published) {
    return NextResponse.json({ error: "Curso no disponible." }, { status: 404 })
  }
  const tier = resolveAccessTier({
    role: account.data.role,
    accessStatus: account.data.access_status,
    hasLifetimeAccess: account.data.has_lifetime_access,
  })
  if (!canEnterPlatform(tier)) {
    return NextResponse.json({ error: "Tu acceso está suspendido." }, { status: 403 })
  }

  // La restricción única también protege frente a toques simultáneos. Nunca
  // sobrescribir una matrícula existente ni reiniciar su progreso.
  const inserted = await supabase.from("enrollments")
    .insert({ user_id: user.id, formation_id: formationId, status: "active", enrolled_at: new Date().toISOString() })
    .select()
    .single()
  let enrollment = inserted.data
  if (inserted.error?.code === "23505") {
    const existing = await supabase.from("enrollments").select("*")
      .eq("user_id", user.id).eq("formation_id", formationId).single()
    enrollment = existing.data
  }
  if (!enrollment) {
    return NextResponse.json({ error: "No se pudo guardar la inscripción." }, { status: 500 })
  }
  revalidatePath("/dashboard")
  revalidatePath("/library")
  revalidatePath(`/formations/${course.data.slug}`)
  return NextResponse.json({ enrollment })
}

// DELETE - Unenroll user from a formation
export async function DELETE(request: NextRequest) {
  const supabase = await createClient()
  
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  
  const { searchParams } = new URL(request.url)
  const formationId = searchParams.get("formationId")
  
  if (!formationId) {
    return NextResponse.json({ error: "Missing formationId" }, { status: 400 })
  }
  
  const { error } = await supabase
    .from("enrollments")
    .delete()
    .eq("user_id", user.id)
    .eq("formation_id", formationId)
  
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  
  return NextResponse.json({ success: true })
}
