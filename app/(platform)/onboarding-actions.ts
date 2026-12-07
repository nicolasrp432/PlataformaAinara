"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

/**
 * Registra que el usuario ya completó o cerró el recorrido de bienvenida.
 *
 * Persiste en `auth.users.user_metadata` (inmediato y sin dependencias de
 * esquema) y en `profiles.onboarding_completed_at` cuando la migración 0034
 * está aplicada, para que no vuelva a abrirse automáticamente en ningún
 * dispositivo.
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
      .update({ onboarding_completed_at: completedAt })
      .eq("id", user.id),
  ])

  // Si la migración 0034 todavía no se ha ejecutado en Supabase (42703: column
  // does not exist), el flag de user_metadata ya garantiza la persistencia.
  if (
    profileUpdate.error &&
    profileUpdate.error.code !== "42703" &&
    !profileUpdate.error.message?.includes("onboarding_completed_at")
  ) {
    console.warn(
      "[onboarding] no se pudo actualizar profiles.onboarding_completed_at:",
      profileUpdate.error.message
    )
  }

  if (authUpdate.error) {
    return { error: authUpdate.error.message }
  }

  revalidatePath("/dashboard")
  return { success: true }
}
