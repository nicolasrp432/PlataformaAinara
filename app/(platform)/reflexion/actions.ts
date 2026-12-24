"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { awardXP } from "@/lib/services/xpService"
import { canWriteDay, localDay } from "@/lib/local-day"
import { getZone } from "@/lib/zone"

const VALID_MOODS = ["radiante", "en_calma", "neutral", "nublado", "tormenta"] as const

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export async function upsertDailyReflection(formData: FormData) {
  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return { error: "Debes iniciar sesión para guardar tu reflexión." }
  }

  if (formData.get("owner") !== user.id) return { error: "La sesión ha cambiado. Vuelve a abrir el diario." }
  const revision = formData.get("revision")
  if (revision !== null && (typeof revision !== "string" || !Number.isFinite(Date.parse(revision)))) {
    return { error: "Revisa la versión de tu entrada." }
  }

  const mood = formData.get("mood") as string
  if (!VALID_MOODS.includes(mood as (typeof VALID_MOODS)[number])) {
    return { error: "Selecciona cómo te sientes hoy." }
  }

  const raw = formData.get("content")
  if (typeof raw !== "string") return { error: "Texto no válido." }
  const content = raw.trim()
  if (content.length > 2000) {
    return { error: "La reflexión no puede superar los 2000 caracteres." }
  }

  const now = Date.now()
  const zone = await getZone()
  const rawDate = formData.get("entry_date")
  if (typeof rawDate !== "string" || !DATE_RE.test(rawDate) || !Number.isFinite(Date.parse(rawDate)) || new Date(rawDate).toISOString().slice(0, 10) !== rawDate) {
    return { error: "Fecha no válida." }
  }
  if (rawDate > localDay(now, zone)) {
    return { error: "No puedes escribir en el futuro." }
  }
  const entryDate = rawDate
  // Quien empezó antes de medianoche puede guardar en su día un poco después.
  const isOpen = canWriteDay(entryDate, now, zone)

  // Una edición solo puede afectar a la versión que se abrió para editar.
  if (!isOpen && !revision) return { error: "Solo puedes escribir la reflexión de hoy." }

  const values = { mood, content, updated_at: new Date().toISOString() }
  const query = revision
    ? supabase.from("daily_reflections").update(values)
        .eq("user_id", user.id).eq("entry_date", entryDate).eq("updated_at", revision)
    : supabase.from("daily_reflections").insert({ ...values, user_id: user.id, entry_date: entryDate })
  const { data, error } = await query.select("id").maybeSingle()

  if (error?.code === "23505" || (!error && !data)) {
    return { error: "La entrada cambió en otra pestaña. Tu borrador sigue aquí.", conflict: true }
  }
  if (error || !data) return { error: "No se pudo guardar tu reflexión. Vuelve a intentarlo." }

  // El registro de XP evita duplicados. Al editar hoy se puede reparar un fallo de asignación.
  let xpAwarded = 0
  let leveledUp = false
  if (isOpen) {
    const result = await awardXP(supabase, "daily_reflection", data.id, entryDate)
    if (result) {
      xpAwarded = result.xpEarned
      leveledUp = result.leveledUp
    }
  }

  revalidatePath("/reflexion")
  revalidatePath("/dashboard")
  revalidatePath("/quest")
  revalidatePath("/profile")
  return { success: true, xpAwarded, leveledUp }
}

export async function deleteDailyReflection(entryDate: string, owner: string, revision: string) {
  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return { error: "Debes iniciar sesión." }
  }

  if (user.id !== owner || !revision || !DATE_RE.test(entryDate)) {
    return { error: "Fecha no válida." }
  }

  const { data, error } = await supabase
    .from("daily_reflections")
    .delete()
    .eq("user_id", user.id)
    .eq("entry_date", entryDate)
    .eq("updated_at", revision)
    .select("id")
    .maybeSingle()

  if (error) return { error: "No se pudo eliminar la entrada. Vuelve a intentarlo." }
  if (!data) return { error: "La entrada ha cambiado. Revísala antes de eliminarla." }

  revalidatePath("/reflexion")
  revalidatePath("/dashboard")
  return { success: true }
}
