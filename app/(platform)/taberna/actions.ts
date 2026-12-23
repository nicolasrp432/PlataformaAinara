"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { getAccessTier } from "@/lib/data-access"
import { hasFullAccess } from "@/lib/access"
import { SUPPORT_KINDS, REPORT_REASONS } from "@/lib/community"
import { isSkill, type Skill } from "@/lib/practice"
import { REFLECTION_CATEGORIES } from "@/lib/reflection-categories"
import { getToday } from "@/lib/zone"
import { awardXP } from "@/lib/services/xpService"
import { circleExperience } from "@/lib/circle-experience"

const skillField = z.custom<Skill>(isSkill, "Elige un círculo válido.")

export async function readFollowedCircles() {
  const client = await createClient()
  const { data: { user }, error: authError } = await client.auth.getUser()
  if (authError || !user || !hasFullAccess(await getAccessTier(user.id))) return { error: "Se requiere acceso a la comunidad." }
  const { data, error } = await client.from("circle_follows").select("skill").eq("user_id", user.id)
  if (error || !data) return { error: "No pudimos consultar los círculos que sigues." }
  return { skills: data.map(row => row.skill).filter(isSkill) as Skill[] }
}

export async function setCircleFollow(input: { owner: string; skill: Skill; follow: boolean }) {
  const request = z.object({ owner: z.string().uuid(), skill: skillField, follow: z.boolean() }).safeParse(input)
  if (!request.success) return { error: "Solicitud inválida." }
  const { owner, skill, follow } = request.data
  const client = await createClient()
  const { data: { user }, error: authError } = await client.auth.getUser()
  if (authError || !user || owner !== user.id || !hasFullAccess(await getAccessTier(user.id))) {
    return { error: "Se requiere acceso a la comunidad." }
  }
  const table = client.from("circle_follows")
  const { error } = follow
    ? await table.insert({ user_id: user.id, skill })
    : await table.delete().eq("user_id", user.id).eq("skill", skill)
  // Repetir un alta ya aplicada deja la misma preferencia.
  if (error && !(follow && error.code === "23505")) return { error: "No pudimos guardar tu preferencia. Inténtalo de nuevo." }
  revalidatePath("/taberna")
  return { following: follow }
}

export async function createReflection(formData: FormData) {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()

  if (authError || !user || formData.get("owner") !== user.id) {
    return { error: "Debes iniciar sesión para publicar en La Taberna." }
  }

  if (!hasFullAccess(await getAccessTier(user.id))) return { error: "La comunidad requiere acceso completo." }
  if (formData.get("audience") !== "community") return { error: "Revisa con quién compartes el mensaje antes de publicarlo." }
  const parsed = z.object({
    support: z.enum(SUPPORT_KINDS).nullable(),
    skill: skillField.nullable(),
    content: z.string().transform(text => text.replace(/\r\n?/g, "\n")).pipe(z.string().trim().min(1,"El contenido no puede estar vacío.").max(4000,"Máximo 4000 caracteres.")),
    parentId: z.string().uuid().nullable(),
    category: z.enum(REFLECTION_CATEGORIES),
  }).safeParse({
    content: formData.get("content"),
    support: formData.get("support_kind"),
    skill: formData.get("skill"),
    parentId: formData.get("parent_id") || null,
    category: formData.get("category") || "reflection",
  })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Publicación inválida." }
  const { content, parentId, category, support, skill } = parsed.data
  if (parentId && skill) return { error: "La respuesta pertenece al círculo de la publicación original." }
  if (parentId && support) return { error: "Elige el apoyo solo en la publicación inicial." }
  if (parentId) {
    const { data: parent } = await supabase.from("reflections").select("user_id")
      .eq("id", parentId).eq("is_public", true).is("lesson_id", null).is("parent_id", null).maybeSingle()
    if (!parent) return { error: "La publicación original no está disponible." }
  }

  // Rate limit: 1 publicación cada 15 segundos por usuario
  const { count: recentCount, error: countError } = await supabase
    .from("reflections")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .gte("created_at", new Date(Date.now() - 15000).toISOString())

  if (countError) return { error: "No pudimos comprobar tus publicaciones recientes. Inténtalo de nuevo." }
  if (recentCount && recentCount > 0) {
    return { error: "Espera unos segundos antes de publicar de nuevo." }
  }

  const { data: inserted, error } = await supabase
    .from("reflections")
    .insert({
      user_id: user.id,
      content: content.trim(),
      category,
      is_public: true,
      ...(support ? { support_kind: support } : {}),
      ...(skill ? { skill } : {}),
      ...(parentId ? { parent_id: parentId } : {}),
    }).select("id,created_at").single()

  if (error || !inserted) {
    return { error: "No se pudo publicar. Vuelve a intentarlo." }
  }

  // La inserción de una respuesta pública genera su aviso mediante circle_reply_notice_insert.
  let xpAwarded = 0
  let leveledUp = false
  if (!parentId) {
    const xpRes = await awardXP(supabase, "community_reflection", inserted.id, await getToday())
    xpAwarded = xpRes?.xpEarned ?? 0
    leveledUp = xpRes?.leveledUp ?? false
  }

  revalidatePath("/taberna")
  revalidatePath("/quest")
  revalidatePath("/profile")
  revalidatePath("/dashboard")
  return { success: true, xpAwarded, leveledUp, inserted }
}

export async function resonarReflection(reflectionId: string) {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()

  if (authError || !user) {
    return { error: "Debes iniciar sesión para resonar." }
  }

  if (!z.string().uuid().safeParse(reflectionId).success || !hasFullAccess(await getAccessTier(user.id))) return { error: "Publicación no disponible." }

  // Use atomic SQL increment via RPC to avoid race conditions
  const { data: count,error } = await supabase.rpc("resonate_reflection", {
    p_reflection_id: reflectionId,
  })

  if (error) return { error: "No se pudo guardar tu reacción." }
  return { success: true,count: Number(count ?? 0) }
}

const pageRequest = z.object({
  weekStart: z.string().datetime().optional(),
  skill: skillField.optional(),
  category: z.enum(REFLECTION_CATEGORIES).optional(),
  post: z.string().uuid().optional(),
  parent: z.string().uuid().optional(),
  before: z.object({ created_at: z.string().datetime({ offset: true }), id: z.string().uuid() }).optional(),
})

export async function readCommunityPage(input: z.input<typeof pageRequest>) {
  const request = pageRequest.safeParse(input)
  if (!request.success) return { error: "Página inválida." }
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user || !hasFullAccess(await getAccessTier(user.id))) return { error: "Comunidad requiere acceso completo." }
  const { category, parent, before, post, skill, weekStart } = request.data
  const week = weekStart && skill ? circleExperience(skill, Date.now()) : null
  if (weekStart && (parent || post || category !== "practice" || week?.start !== weekStart)) {
    return { error: "Reabre la práctica semanal desde el círculo para ver las conversaciones actuales." }
  }
  if (skill && parent) return { error: "Las respuestas se consultan por conversación." }
  const limit = parent ? 10 : 20
  if (parent) {
    const { data } = await client.from("reflections").select("id").eq("id", parent)
      .eq("is_public", true).is("lesson_id", null).is("parent_id", null).maybeSingle()
    if (!data) return { error: "Publicación no disponible." }
  }
  const fetchPage = (schema: "skills" | "support" | "base") => {
    const base = "id,user_id,content,category,likes_count,created_at,parent_id"
    const table = client.from("reflections")
    const selected = schema === "skills" ? table.select(`${base},support_kind,skill`)
      : schema === "support" ? table.select(`${base},support_kind`) : table.select(base)
    let query = selected.eq("is_public", true).is("lesson_id", null)
      .order("created_at", { ascending: false }).order("id", { ascending: false })
      .limit(limit + 1)
    query = parent ? query.eq("parent_id", parent) : query.is("parent_id", null)
    if (post) query = query.eq("id", post)
    if (skill) query = query.eq("skill", skill)
    if (category) query = query.eq("category", category)
    if (week) query = query.gte("created_at", week.start).lt("created_at", week.until)
    if (before) query = query.or(`created_at.lt.${before.created_at},and(created_at.eq.${before.created_at},id.lt.${before.id})`)
    return query
  }
  // No convertir la lectura de un círculo en una lectura general si falta la migración.
  const missing = (error: { code: string; message: string } | null, field: string) =>
    error && ["42703", "PGRST204"].includes(error.code) && error.message.includes(field)
  let result = await fetchPage("skills")
  const missingSkill = missing(result.error, "skill")
  if (skill && (missingSkill || missing(result.error, "support_kind"))) {
    return { error: "Este círculo aún no está disponible. Puedes volver a toda la comunidad." }
  }
  if (missingSkill) result = await fetchPage("support")
  const legacy = missing(result.error, "support_kind")
  const { data, error } = legacy ? await fetchPage("base") : result
  if (error || !data) return { error: "No se pudieron cargar las publicaciones." }
  const rows = data.slice(0, limit)
  const ids = [...new Set(rows.map(item => item.user_id))]
  const { data: authors } = ids.length ? await client.from("member_profiles")
    .select("id,full_name,avatar_url,role,allow_direct_messages").in("id", ids) : { data: [] }
  const profiles = new Map((authors ?? []).map(author => [author.id, author]))
  const items = rows.map(({ user_id, ...row }) => ({
    ...row, likes_count: row.likes_count ?? 0, profiles: profiles.get(user_id) ?? null, lessons: null,
  }))
  const last = items.at(-1)
  return {
    items,
    circlesReady: !legacy,
    skillsReady: !legacy && !missingSkill,
    next: data.length > limit && last ? { created_at: last.created_at, id: last.id } : null,
  }
}

export async function reportReflection(input: { reflectionId: string; reason: string; owner: string }) {
  const request = z.object({
    reflectionId: z.string().uuid(),
    reason: z.enum(REPORT_REASONS),
    owner: z.string().uuid(),
  }).safeParse(input)
  if (!request.success) return { error: "Elige un motivo válido." }
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user || request.data.owner !== user.id || !hasFullAccess(await getAccessTier(user.id))) {
    return { error: "Vuelve a iniciar sesión para enviar el aviso." }
  }
  // RLS comprueba que la publicación es comunitaria y accesible. La persona
  // que avisa no necesita permiso para consultar la bandeja del equipo.
  const { error } = await client.from("reflection_reports").insert({
    reflection_id: request.data.reflectionId, reporter_id: user.id, reason: request.data.reason,
  })
  if (error?.code === "23505") return { duplicate: true }
  if (error) return { error: "No pudimos enviar el aviso. Inténtalo de nuevo." }
  revalidatePath("/admin/comments")
  return { success: true }
}
