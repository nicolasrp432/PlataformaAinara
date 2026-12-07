"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

/**
 * Registra que la cuenta administradora completó o cerró el recorrido del panel `/admin`.
 *
 * Persiste en `auth.users.user_metadata.admin_tour_completed_at` (inmediato) y
 * en `profiles.admin_tour_completed_at` cuando la migración 0035 está aplicada.
 */
export async function completeAdminTourAction(): Promise<{
  success?: boolean
  error?: string
}> {
  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return { error: "No estás autenticado." }
  }

  const completedAt = new Date().toISOString()

  const [authUpdate, profileUpdate] = await Promise.all([
    supabase.auth.updateUser({
      data: {
        admin_tour_completed_at: completedAt,
      },
    }),
    supabase
      .from("profiles")
      .update({ admin_tour_completed_at: completedAt })
      .eq("id", user.id),
  ])

  if (
    profileUpdate.error &&
    profileUpdate.error.code !== "42703" &&
    !profileUpdate.error.message?.includes("admin_tour_completed_at")
  ) {
    console.warn(
      "[onboarding-admin] no se pudo actualizar profiles.admin_tour_completed_at:",
      profileUpdate.error.message
    )
  }

  if (authUpdate.error) {
    return { error: authUpdate.error.message }
  }

  revalidatePath("/admin")
  return { success: true }
}
