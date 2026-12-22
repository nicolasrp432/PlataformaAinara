"use server"

import { createClient } from "@/lib/supabase/server"
import { supabaseAdmin } from "@/lib/supabase/admin"
import { createNotification } from "@/lib/services/notifications"
import { revalidatePath } from "next/cache"
import { z } from "zod"

const passwordSchema = z
  .object({
    newPassword: z.string().min(8, "La contraseña debe tener al menos 8 caracteres."),
    confirmPassword: z.string().min(8),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Las contraseñas no coinciden.",
    path: ["confirmPassword"],
  })

export async function changePasswordAction(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "No autenticado." }

  const parsed = passwordSchema.safeParse({
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  })
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." }
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.newPassword,
  })
  if (error) return { error: error.message }

  return { success: true }
}

const privacySchema = z.object({
  profile_visibility: z.enum(["private", "community", "public"]),
  allow_direct_messages: z.boolean(),
})

export async function updatePrivacySettings(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "No autenticado." }

  const parsed = privacySchema.safeParse({
    profile_visibility: formData.get("profile_visibility"),
    allow_direct_messages: formData.get("allow_direct_messages") === "true",
  })
  if (!parsed.success) return { error: "Datos inválidos." }

  const { error } = await supabase
    .from("profiles")
    .update(parsed.data)
    .eq("id", user.id).select("id").single()

  if (error) return { error: "No pudimos guardar tu privacidad." }

  revalidatePath("/profile/settings")
  return { success: true }
}

// A pending request is independent of payment and subscription status.
export async function requestAccountDeactivation(reason?: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "No autenticado." }
  const { data, error } = await supabase.rpc("request_account_deletion", {
    p_reason: typeof reason === "string" ? reason.slice(0, 500) : null,
  })
  if (error || !data) return { error: "No se pudo registrar la baja. Reintenta o escribe a soporte." }

  // Aviso a administración para ejecutar el borrado dentro de plazo.
  try {
    const admin = supabaseAdmin()
    const { data: admins } = await admin
      .from("profiles")
      .select("id")
      .eq("role", "admin")

    await Promise.all(
      (admins ?? []).map((a) =>
        createNotification(a.id as string, "system", {
          title: "Solicitud de eliminación de cuenta",
          body: `${user.email ?? "Un usuario"} ha solicitado la baja. Plazo máximo: 30 días.`,
          link: "/admin/users",
        })
      )
    )
  } catch (err) {
    console.error("No se pudo avisar a los administradores:", err)
  }

  revalidatePath("/", "layout")
  return { success: true }
}

export async function saveDailyPhrase(enabled: boolean) {
  if (typeof enabled !== "boolean") return { error: "Preferencia inválida." }
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (!user) return { error: "Inicia sesión de nuevo." }
  const { error } = await db.from("profiles").update({ daily_phrase_enabled: enabled })
    .eq("id", user.id).select("id").single()
  if (error) return { error: "No se pudo actualizar la preferencia. Inténtalo de nuevo." }
  revalidatePath("/profile/settings")
  return { success: true }
}
