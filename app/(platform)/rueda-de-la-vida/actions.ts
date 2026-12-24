"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getToday } from "@/lib/zone"
import { awardXP } from "@/lib/services/xpService"
import type { LifeWheelEntry } from "@/lib/life-wheel"
import { lifeWheelSchema } from "@/lib/validations/life-wheel"

export async function saveLifeWheel(input: unknown, owner: string): Promise<{
  entry?: LifeWheelEntry
  xpAwarded?: number
  leveledUp?: boolean
  error?: string
}> {
  const parsed = lifeWheelSchema.safeParse(input)
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message || "Revisa los valores de la evaluación.",
    }
  }
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()
    if (authError || !user) {
      return { error: "Inicia sesión para guardar tu evaluación." }
    }
    if (user.id !== owner) return { error: "La sesión ha cambiado. Vuelve a abrir la rueda." }
    const { data, error } = await supabase
      .from("life_wheel_entries")
      .insert({ user_id: user.id, ...parsed.data })
      .select("id,scores,focus,intention,created_at")
      .single()

    if (error || !data) {
      return {
        error: "No se pudo guardar la evaluación. Inténtalo de nuevo; tus cambios siguen aquí.",
      }
    }

    // Recompensa real de XP, que también suma día de práctica (idempotente por id de evaluación)
    const xpResult = await awardXP(supabase, "life_wheel", data.id, await getToday())

    revalidatePath("/rueda-de-la-vida")
    revalidatePath("/acompanamiento")
    revalidatePath("/entrenador", "layout")
    revalidatePath("/mi-mapa")
    revalidatePath("/mi-mapa/evolucion")
    revalidatePath("/dashboard")
    revalidatePath("/reflexion")
    revalidatePath("/quest")
    revalidatePath("/profile")

    return {
      entry: data as LifeWheelEntry,
      xpAwarded: xpResult?.xpEarned ?? 0,
      leveledUp: xpResult?.leveledUp ?? false,
    }
  } catch {
    return {
      error: "No se pudo conectar. Inténtalo de nuevo; tus cambios siguen aquí.",
    }
  }
}
