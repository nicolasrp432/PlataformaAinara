"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { hasFullAccess } from "@/lib/access"
import { getAccessTier } from "@/lib/data-access"
import { z } from "zod"

const commentSchema = z.object({
  content: z.string().trim().min(1).max(1000),
})

export async function addProfileCommentAction(profileId: string, formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user || !hasFullAccess(await getAccessTier(user.id))) return { error: "El muro requiere acceso completo." }

  if (formData.get("owner") !== user.id || !z.string().uuid().safeParse(profileId).success) return { error: "Perfil inválido" }
  const parsed = commentSchema.safeParse({ content: formData.get("content") })
  if (!parsed.success) return { error: "Comentario inválido" }

  const { error } = await supabase
    .from("profile_comments")
    .insert({ profile_id: profileId, author_id: user.id, content: parsed.data.content })

  if (error) return { error: "No se pudo actualizar el muro. Vuelve a intentarlo." }
  revalidatePath(`/u/${profileId}`)
  return { success: true }
}

export async function deleteProfileCommentAction(commentId: string, profileId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user || !hasFullAccess(await getAccessTier(user.id))) return { error: "El muro requiere acceso completo." }

  const { error } = await supabase
    .from("profile_comments")
    .delete()
    .eq("id", commentId)
    .eq("profile_id", profileId)
    .eq("author_id", user.id)

  if (error) return { error: "No se pudo actualizar el muro. Vuelve a intentarlo." }
  revalidatePath(`/u/${profileId}`)
  return { success: true }
}
