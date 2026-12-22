"use server"

import { createClient } from "@/lib/supabase/server"
import { z } from "zod"
import { REPORT_REASONS } from "@/lib/community"
import { requireAdmin } from "@/lib/guards"
import { revalidatePath } from "next/cache"

export async function deleteCommentAdmin(commentId: string) {
  if (!z.string().uuid().safeParse(commentId).success) return { error: "Comentario inválido" }
  const supabase = await createClient()

  // 1. Get the authenticated user
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "No autorizado" }

  // 2. Validate that the user is an admin
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single()

  if (profileError || profile?.role !== "admin") {
    return { error: "No tienes permisos de administrador" }
  }

  // 3. Delete the reflection
  const { error: deleteError } = await supabase
    .from("reflections")
    .delete()
    .eq("id", commentId).eq("is_public", true).select("id").single()

  if (deleteError) {
    return { error: "No se pudo eliminar el comentario. Actualiza la lista y reintenta." }
  }

  revalidatePath("/admin/comments")
  revalidatePath("/taberna")
  return { success: true }
}

export async function resolveReflectionReport(id: string, reason: string, date: string) {
  await requireAdmin()
  const parsed = z.object({
    id: z.string().uuid(), reason: z.enum(REPORT_REASONS), date: z.string().datetime({ offset: true }),
  }).safeParse({ id, reason, date })
  if (!parsed.success) return { error: "Aviso inválido." }

  const client = await createClient()
  // Solo el aviso visto. Otros motivos o avisos posteriores siguen pendientes.
  const { data, error } = await client.from("reflection_reports")
    .update({ resolved_at: new Date().toISOString() })
    .eq("reflection_id", id).eq("reason", reason).eq("created_at", date)
    .is("resolved_at", null).select("reflection_id")
  if (error || !data?.length) return { error: "No se pudo cerrar el aviso. Actualiza la lista y reintenta." }
  revalidatePath("/admin/comments")
  return { success: true }
}
