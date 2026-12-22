import { NextRequest, NextResponse } from "next/server"
import { revalidateTag } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { CACHE_TAGS } from "@/lib/cache"

async function requireAdmin(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single()
  if (profile?.role !== "admin") return null
  return user
}

export async function PATCH(req: NextRequest) {
  const supabase = await createClient()
  if (!await requireAdmin(supabase)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const body = await req.json().catch(() => null) as Record<string, string> | null
  const value = body?.welcome_message
  if (!body || Object.keys(body).length !== 1 || typeof value !== "string" ||
      !value.trim() || value.length > 160) {
    return NextResponse.json({ error: "Escribe un mensaje de 1 a 160 caracteres." }, { status: 400 })
  }

  const { error } = await supabase.from("platform_settings").upsert({
    key: "welcome_message", label: "Mensaje de bienvenida",
    value: value.trim(), updated_at: new Date().toISOString(),
  }, { onConflict: "key" }).select("key").single()
  if (error) return NextResponse.json({ error: "No se pudo guardar la bienvenida." }, { status: 500 })

  revalidateTag(CACHE_TAGS.settings)
  return NextResponse.json({ success: true })
}
