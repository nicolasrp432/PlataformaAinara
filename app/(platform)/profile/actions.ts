"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { natalChartEndpoint } from "@/lib/natal-chart-endpoint"
import { profileSchema } from "@/lib/validations/profile"
import { natalChartDataSchema, toNatalChartRow } from "@/lib/validations/natal-chart"

export async function updateProfile(formData: FormData) {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()

  if (authError || !user) {
    return { error: "No estás autenticado." }
  }

  const parsed = profileSchema.safeParse({ full_name: formData.get("full_name"),avatar_url: formData.get("avatar_url") ?? "",birth_date: formData.get("birth_date") ?? "",birth_time: formData.get("birth_time") ?? "",birth_city: formData.get("birth_city") ?? "",...(formData.has("bio") ? { bio: formData.get("bio") } : {}) })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Perfil inválido." }
  const { full_name: fullName,avatar_url: avatarUrl,birth_date: birthDate,birth_time: birthTime,birth_city: birthCity,bio } = parsed.data

  // El avatar ya no viaja aquí como fichero: el navegador lo sube directo a
  // Storage con una URL firmada (`lib/image-upload.ts`) y este formulario solo
  // recibe la URL resultante. Enviarlo dentro de la Server Action chocaba con
  // el límite de tamaño de la petición y con las políticas del bucket.

  // Actualizar la tabla profiles conectada a tu usuario.
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: fullName,
      ...(bio !== undefined ? { bio } : {}),
      avatar_url: avatarUrl || null,
      birth_date: birthDate || null,
      birth_time: birthTime || null,
      birth_city: birthCity || null,
    })
    .eq("id", user.id)

  if (error) {
    return { error: "No se pudieron guardar los cambios. Vuelve a intentarlo." }
  }

  // Revalidar las rutas para que se refresque el Avatar y Nombre de inmediato.
  revalidatePath("/profile")
  revalidatePath("/mi-mapa")
  revalidatePath("/dashboard")
  revalidatePath(`/u/${user.id}`)
  revalidatePath("/", "layout")

  return { success: true, newAvatarUrl: avatarUrl || null }
}

/**
 * Guarda (o reemplaza, vía UPSERT) la carta natal calculada en el proyecto
 * carta-natal y sincroniza los signos derivados (Sol, Luna, Ascendente) en profiles.
 */
export async function saveNatalChart(data: unknown, owner: string, previousVersion: string | null) {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()

  if (authError || !user) {
    return { error: "No estás autenticado." }
  }

  if (user.id !== owner) {
    return { error: "La sesión cambió. Vuelve a entrar con tu cuenta antes de guardar." }
  }
  const parsed = natalChartDataSchema.safeParse(data)
  if (!parsed.success || !parsed.data.planets.length) {
    return { error: "Datos de carta natal inválidos." }
  }

  const { data: savedId, error } = await supabase.rpc("save_chart_revision", {
    p_chart: toNatalChartRow(parsed.data),
    p_previous: previousVersion,
  })
  if (error?.code === "PT409") {
    return { error: "La carta cambió desde que abriste la página. Cierra y actualiza antes de continuar." }
  }
  if (error || !savedId) {
    return { error: "No se pudieron guardar los cambios. Vuelve a intentarlo." }
  }

  revalidatePath("/profile")
  revalidatePath("/mi-mapa")
  revalidatePath(`/u/${user.id}`)

  return { success: true }
}

/** Verifica el servicio sin reenviar la sesión ni ningún dato de nacimiento. */
export async function checkChartProvider() {
  const endpoint = natalChartEndpoint()
  if (!endpoint) return false
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (!user) return false
  try {
    const response = await fetch(endpoint, {
      method: "HEAD",
      signal: AbortSignal.timeout(6000),
      redirect: "error",
      cache: "no-store",
    })
    return response.ok || response.status === 405
  } catch {
    return false
  }
}
