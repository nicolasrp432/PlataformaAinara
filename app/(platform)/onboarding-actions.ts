"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

/**
 * Registra que el usuario ya completó o cerró el recorrido de bienvenida de la plataforma.
 *
 * Persiste en `auth.users.user_metadata` (inmediato, sin depender de migraciones)
 * y en `profiles.platform_tour_completed_at` / `onboarding_completed_at` cuando
 * las columnas existen, para que no vuelva a abrirse automáticamente.
 */
export async function completePlatformTourAction(): Promise<{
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
        platform_tour_pending: false,
        platform_tour_completed_at: completedAt,
      },
    }),
    supabase
      .from("profiles")
      .update({
        platform_tour_completed_at: completedAt,
        onboarding_completed_at: completedAt,
      })
      .eq("id", user.id),
  ])

  // Si la migración 0035 aún no se ejecutó en Supabase (42703: column does not exist),
  // intentamos actualizar solo onboarding_completed_at y nos apoyamos en user_metadata.
  if (profileUpdate.error) {
    if (
      profileUpdate.error.code === "42703" ||
      profileUpdate.error.message?.includes("platform_tour_completed_at")
    ) {
      await supabase
        .from("profiles")
        .update({ onboarding_completed_at: completedAt })
        .eq("id", user.id)
    } else if (!profileUpdate.error.message?.includes("onboarding_completed_at")) {
      console.warn(
        "[onboarding] no se pudo actualizar profiles:",
        profileUpdate.error.message
      )
    }
  }

  if (authUpdate.error) {
    return { error: authUpdate.error.message }
  }

  revalidatePath("/dashboard")
  return { success: true }
}
