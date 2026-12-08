import { lessonResources } from "@/lib/lesson-resources"
/* eslint-disable @typescript-eslint/no-explicit-any */

import { cache } from "react"
import { unstable_cache } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { cacheServiceClient, CACHE_TAGS } from "@/lib/cache"
import { progressToNextLevel } from "@/lib/utils"
import {
  hasFullAccess,
  isLessonUnlocked,
  resolveAccessTier,
  type AccessTier,
} from "@/lib/access"
import type { ContentType } from "@/types"

// ─── Auth & Profile (deduplicadas por React.cache) ─────────────────────

/**
 * Deduplicada automáticamente por React dentro del mismo request.
 * Layout + Page + helpers que llamen getAuthUser() solo ejecutan 1 query real.
 */
export const getAuthUser = cache(async () => {
  const supabase = await createClient()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()
  if (error || !user) return null
  return user
})

/**
 * Perfil completo del usuario. Deduplicado por cache().
 */
export const getUserProfile = cache(async (userId: string) => {
  const supabase = await createClient()
  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single()
  return data
})

/**
 * Nivel de acceso del usuario (free / member / suspended / staff).
 *
 * Reutiliza el perfil autenticado, deduplicado por request: páginas, layout
 * y capa de datos comparten una sola consulta. Es la lectura que deben usar todas las pantallas para decidir
 * qué muestran bajo candado.
 */
export const getAccessTier = cache(
  async (userId: string | null): Promise<AccessTier> => {
    if (!userId) return "free"
    // Shares the authenticated profile with layouts and pages in this request.
    const data = await getUserProfile(userId)
    return resolveAccessTier({
      role: data?.role,
      accessStatus: data?.access_status,
      hasLifetimeAccess: data?.has_lifetime_access,
    })
  }
)

// ─── Dashboard Data (1 batch en vez de ~8 queries) ─────────────────────

export const getDashboardData = cache(async (userId: string) => {
  const supabase = await createClient()

  // Calcular el lunes de esta semana a las 00:00:00
  const today = new Date()
  const dayOfWeek = today.getDay()
  const daysToSubtract = dayOfWeek === 0 ? 6 : dayOfWeek - 1
  const mondayOfThisWeek = new Date(today)
  mondayOfThisWeek.setDate(today.getDate() - daysToSubtract)
  mondayOfThisWeek.setHours(0, 0, 0, 0)

  // 4 queries en paralelo + el perfil, que ya viene deduplicado por cache()
  // desde getUserProfile (antes se volvía a pedir aquí con select("*")).
  const [
    profile,
    { count: totalEnrollments },
    { count: completedEnrollments },
    { count: lessonsCompleted },
    { data: currentWeekProgress },
  ] = await Promise.all([
    getUserProfile(userId),
    supabase
      .from("enrollments")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId),
    supabase
      .from("enrollments")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId)
      .not("completed_at", "is", null),
    supabase
      .from("user_progress")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("is_completed", true),
    supabase
      .from("user_progress")
      .select("completed_at")
      .eq("user_id", userId)
      .eq("is_completed", true)
      .gte("completed_at", mondayOfThisWeek.toISOString()),
  ])

  // Calcular XP por día de la semana: 0=Lunes, ..., 6=Domingo
  const weeklyXp = [0, 0, 0, 0, 0, 0, 0]
  if (currentWeekProgress) {
    currentWeekProgress.forEach((p) => {
      if (!p.completed_at) return
      const date = new Date(p.completed_at)
      const day = date.getDay()
      const index = day === 0 ? 6 : day - 1
      weeklyXp[index] += 50
    })
  }

  return {
    stats: {
      formationsInProgress:
        (totalEnrollments || 0) - (completedEnrollments || 0),
      formationsCompleted: completedEnrollments || 0,
      lessonsCompleted: lessonsCompleted || 0,
      totalXp: profile?.xp ?? 0,
      currentStreak: profile?.streak_days ?? 0,
      level: profile?.level || 1,
      nextLevelProgress: progressToNextLevel(profile?.xp || 0),
      weeklyXp,
    },
    profile,
  }
})

export const getFormationsInProgress = cache(async (userId: string) => {
  const supabase = await createClient()

  type FormationInProgress = {
    id: string
    title: string
    slug: string
    progress: number
    lessonsCompleted: number
    totalLessons: number
    thumbnailUrl: string | null
  }

  const { data: enrollments } = await supabase
    .from("enrollments")
    .select(
      `
      *,
      formation:formations (
        id,
        title,
        slug,
        thumbnail_url,
        modules (
          id,
          lessons:lesson_catalog (id)
        )
      )
    `
    )
    .eq("user_id", userId)
    .is("completed_at", null)
    .order("enrolled_at", { ascending: false })
    .limit(3)

  if (!enrollments || enrollments.length === 0) return []

  // Recopilar TODOS los lesson IDs de todas las formaciones en 1 sola pasada
  const allLessonIds: string[] = []
  const formationLessonMap: Record<string, string[]> = {}

  for (const enrollment of enrollments) {
    const formation = enrollment.formation as any
    if (!formation) continue
    const lessonIds =
      formation.modules?.flatMap(
        (mod: any) => mod.lessons?.map((l: any) => l.id) || []
      ) || []
    formationLessonMap[formation.id] = lessonIds
    allLessonIds.push(...lessonIds)
  }

  // 1 SOLA query para obtener progreso de TODAS las lecciones (elimina N+1)
  let completedLessonIds: string[] = []
  if (allLessonIds.length > 0) {
    const { data: progress } = await supabase
      .from("user_progress")
      .select("lesson_id")
      .eq("user_id", userId)
      .in("lesson_id", allLessonIds)
      .eq("is_completed", true)
    completedLessonIds = progress?.map((p) => p.lesson_id) || []
  }

  // Constant-time lookup when catalogs contain many lessons.
  const completedSet = new Set(completedLessonIds)
  // Calcular progreso por formación en JS (sin queries adicionales)
  return enrollments
    .map((enrollment) => {
      const formation = enrollment.formation as any
      if (!formation) return null

      const lessonIds = formationLessonMap[formation.id] || []
      const totalLessons = lessonIds.length
      const completed = lessonIds.filter((id) =>
        completedSet.has(id)
      ).length

      return {
        id: formation.id,
        title: formation.title,
        slug: formation.slug,
        progress:
          totalLessons > 0 ? Math.round((completed / totalLessons) * 100) : 0,
        lessonsCompleted: completed,
        totalLessons,
        thumbnailUrl: formation.thumbnail_url,
      }
    })
    .filter((formation): formation is FormationInProgress => formation !== null)
})

export const getRecentActivity = cache(async (userId: string) => {
  const supabase = await createClient()

  const { data: progress } = await supabase
    .from("user_progress")
    .select("*, lesson:lessons(id, title)")
    .eq("user_id", userId)
    .eq("is_completed", true)
    .order("completed_at", { ascending: false })
    .limit(5)

  if (!progress) return []

  return progress.map((p) => ({
    type: "lesson_completed" as const,
    title: `Completaste: ${(p.lesson as any)?.title || "Lección"}`,
    xp: 50,
    time: formatTimeAgo(p.completed_at),
  }))
})

// ─── Library Data ──────────────────────────────────────────────────────

/**
 * Base COMPARTIDA del catálogo: formaciones publicadas + ids de sus lecciones.
 * Idéntica para todos los usuarios → cacheada CROSS-REQUEST con unstable_cache
 * (service-role, sin cookies). Se procesa 1 sola vez y se reutiliza para todos
 * hasta que un admin edite contenido (revalidateTag(CACHE_TAGS.formations)).
 */
const getPublishedFormationsBase = unstable_cache(
  async () => {
    const supabase = cacheServiceClient()

    const { data: formations, error } = await supabase
      .from("formations")
      .select(
        `
      *,
      modules (
        id,
        lessons:lesson_catalog (id)
      )
    `
      )
      .eq("is_published", true)
      .order("sort_order", { ascending: true })

    if (error || !formations) return []

    // Pre-calcular ids de lecciones por formación (evita recalcular por request)
    return formations.map((f) => ({
      ...f,
      _lessonIds:
        (f.modules as any[])?.flatMap(
          (mod: any) => mod.lessons?.map((l: any) => l.id) || []
        ) || [],
    }))
  },
  ["published-formations-base"],
  { tags: [CACHE_TAGS.formations] }
)

export const getLibraryFormations = cache(
  async (userId: string | null) => {
    // Contenido compartido (cacheado cross-request)
    const formations = await getPublishedFormationsBase()
    if (formations.length === 0) return []

    // Overlay por-usuario (NO cacheado cross-request: cambia por persona y debe
    // verse al instante). Sigue deduplicado por request vía React.cache.
    let enrollments: any[] = []
    let completedLessonIds: string[] = []

    if (userId) {
      const supabase = await createClient()
      // 2 queries en paralelo en vez de N+1
      const allLessonIds = formations.flatMap((f) => f._lessonIds)

      const [enrollmentsRes, progressRes] = await Promise.all([
        supabase
          .from("enrollments")
          .select("formation_id, status")
          .eq("user_id", userId),
        allLessonIds.length > 0
          ? supabase
              .from("user_progress")
              .select("lesson_id")
              .eq("user_id", userId)
              .in("lesson_id", allLessonIds)
              .eq("is_completed", true)
          : Promise.resolve({ data: [] }),
      ])

      enrollments = enrollmentsRes.data || []
      completedLessonIds =
        (progressRes.data as any[])?.map((p: any) => p.lesson_id) || []
    }

    const completedSet = new Set(completedLessonIds)
    const enrollmentByFormation = new Map(enrollments.map(entry => [entry.formation_id, entry]))
    return formations.map((formation) => {
      const lessonIds = formation._lessonIds
      const lessonsCount = lessonIds.length

      const enrollment = enrollmentByFormation.get(formation.id)
      const isEnrolled = !!enrollment

      const completed = isEnrolled
        ? lessonIds.filter((id: string) => completedSet.has(id)).length
        : 0
      const progress =
        isEnrolled && lessonsCount > 0
          ? Math.round((completed / lessonsCount) * 100)
          : 0

      return {
        id: formation.id,
        title: formation.title,
        slug: formation.slug,
        description: formation.description,
        thumbnailUrl: formation.thumbnail_url,
        difficulty: formation.difficulty || "beginner",
        duration: formation.duration_minutes || 0,
        lessonsCount,
        isPremium: formation.is_premium,
        isPublished: formation.is_published,
        progress,
        isEnrolled,
        isCompleted: enrollment?.status === "completed",
      }
    })
  }
)

// Categorías: RLS público (USING true) y casi nunca cambian → cache cross-request.
export const getCategories = unstable_cache(
  async () => {
    const supabase = cacheServiceClient()
    const { data } = await supabase
      .from("categories")
      .select("*")
      .order("name", { ascending: true })
    return data || []
  },
  ["categories"],
  { tags: [CACHE_TAGS.categories] }
)

// ─── Taberna Data ──────────────────────────────────────────────────────

export const getReflections = cache(async () => {
  const supabase = await createClient()

  const { data: topLevel } = await supabase
    .from("reflections")
    .select("id, user_id, lesson_id, content, category, is_public, likes_count, created_at, parent_id")
    .eq("is_public", true)
    .is("parent_id", null)
    .order("created_at", { ascending: false })
    .limit(50)

  if (!topLevel || topLevel.length === 0) return []

  const topLevelIds = topLevel.map((r) => r.id)

  const { data: replies } = await supabase
    .from("reflections")
    .select("id, user_id, lesson_id, content, category, is_public, likes_count, created_at, parent_id")
    .eq("is_public", true)
    .in("parent_id", topLevelIds)
    .order("created_at", { ascending: true })

  const allRows = [...topLevel, ...(replies || [])]
  const userIds = [...new Set(allRows.map((r) => r.user_id))]

  const { data: profiles } = await supabase
    .from("member_profiles")
    .select("id, full_name, avatar_url, role")
    .in("id", userIds)

  const profileMap = Object.fromEntries((profiles || []).map((p) => [p.id, p]))

  const repliesByParent: Record<string, any[]> = {}
  for (const reply of replies || []) {
    if (!repliesByParent[reply.parent_id]) repliesByParent[reply.parent_id] = []
    repliesByParent[reply.parent_id].push({
      ...reply,
      profiles: profileMap[reply.user_id] ?? null,
      lessons: null,
    })
  }

  return topLevel.map((r) => ({
    ...r,
    profiles: profileMap[r.user_id] ?? null,
    lessons: null,
    replies: repliesByParent[r.id] || [],
  }))
})

// ─── Formation Detail (replaces inline getFormation) ───────────────────

export const getFormationBySlug = cache(
  async (slug: string, userId: string | null) => {
    const supabase = await createClient()

    const [
      { data: formation, error },
      tier,
    ] = await Promise.all([
      supabase
        .from("formations")
        .select(`
        *,
        modules (
          id,
          title,
          description,
          sort_order,
          lessons (
            id,
            title,
            description,
            duration_seconds,
            video_url,
            is_free,
            sort_order
          )
        )
      `)
        .eq("slug", slug)
        .eq("is_published", true)
        .single(),
      getAccessTier(userId),
    ])

    if (error || !formation) return null

    // Sort modules and lessons by sort_order
    formation.modules = formation.modules
      ?.sort((a: any, b: any) => (a.sort_order || 0) - (b.sort_order || 0) || String(a.id).localeCompare(String(b.id)))
      .map((mod: any) => ({
        ...mod,
        lessons:
          mod.lessons?.sort(
            (a: any, b: any) => (a.sort_order || 0) - (b.sort_order || 0) || String(a.id).localeCompare(String(b.id))
          ) || [],
      })) || []

    // Índice global de cada lección dentro de la formación aplanada: el
    // candado se decide por la posición en el temario completo.
    const flatLessons: any[] = formation.modules.flatMap(
      (mod: any) => mod.lessons ?? []
    )
    const indexByLessonId = new Map<string, number>(
      flatLessons.map((les: any, i: number) => [les.id, i])
    )

    const withLocks = <T extends object>(base: T) => ({
      ...base,
      tier,
      hasFullAccess: hasFullAccess(tier),
      /** ids de las lecciones que este usuario puede abrir ahora mismo. */
      unlockedLessons: flatLessons
        .filter((les: any) =>
          isLessonUnlocked({
            tier,
            lessonIndex: indexByLessonId.get(les.id) ?? 0,
            isFree: les.is_free,
          })
        )
        .map((les: any) => les.id as string),
    })

    // If no user, return formation without enrollment data
    if (!userId) {
      return withLocks({
        ...formation,
        isEnrolled: false,
        progress: 0,
        completedLessons: [] as string[],
      })
    }

    // Parallel: enrollment + progress in 1 batch
    const lessonIds =
      formation.modules?.flatMap(
        (mod: any) => mod.lessons?.map((l: any) => l.id) || []
      ) || []

    const [{ data: enrollment }, progressRes] = await Promise.all([
      supabase
        .from("enrollments")
        .select("*")
        .eq("user_id", userId)
        .eq("formation_id", formation.id)
        .single(),
      lessonIds.length > 0
        ? supabase
            .from("user_progress")
            .select("lesson_id")
            .eq("user_id", userId)
            .in("lesson_id", lessonIds)
            .eq("is_completed", true)
        : Promise.resolve({ data: [] as any[] }),
    ])

    const isEnrolled = !!enrollment
    const completedLessons =
      (progressRes.data as any[])?.map((p: any) => p.lesson_id) || []
    const totalLessons = lessonIds.length
    const progress =
      isEnrolled && totalLessons > 0
        ? Math.round((completedLessons.length / totalLessons) * 100)
        : 0

    return withLocks({
      ...formation,
      isEnrolled,
      progress,
      completedLessons,
    })
  }
)

// ─── Lesson Page Data (replaces inline getLessonData) ──────────────────

/** Lección de pago a la que el usuario aún no tiene acceso. */
export interface LockedLessonPayload {
  locked: true
  formationSlug: string
  formationTitle: string
  lessonTitle: string
}

export const getLessonPageData = cache(
  async (slug: string, lessonId: string, userId: string) => {
    const supabase = await createClient()

    // 1. Get formation structure + user access tier in parallel
    const [{ data: formation, error: formationError }, tier] = await Promise.all([
      supabase
        .from("formations")
        .select(`
        id, title, slug,
        modules (
          id, title, sort_order,
          lessons:lesson_catalog (
            id, title, duration_seconds, is_free, sort_order, xp_reward, content_type
          )
        )
      `)
        .eq("slug", slug)
        .single(),
      getAccessTier(userId),
    ])

    if (formationError || !formation) return null

    // Sort modules and lessons
    formation.modules = formation.modules
      ?.sort((a: any, b: any) => (a.sort_order || 0) - (b.sort_order || 0) || String(a.id).localeCompare(String(b.id)))
      .map((mod: any) => ({
        ...mod,
        lessons:
          mod.lessons?.sort(
            (a: any, b: any) => (a.sort_order || 0) - (b.sort_order || 0) || String(a.id).localeCompare(String(b.id))
          ) || [],
      })) || []

    // Flatten all lessons
    const allLessons: any[] = []
    formation.modules.forEach((mod: any) => {
      mod.lessons.forEach((les: any) => {
        allLessons.push({ ...les, module: mod })
      })
    })

    // Find current, previous, next
    let currentLesson: any = null
    let currentModule: any = null
    let previousLesson: any = null
    let nextLesson: any = null

    let currentIndex = -1

    for (let i = 0; i < allLessons.length; i++) {
      if (allLessons[i].id === lessonId) {
        currentLesson = allLessons[i]
        currentModule = allLessons[i].module
        currentIndex = i
        if (i > 0) previousLesson = allLessons[i - 1]
        if (i < allLessons.length - 1) nextLesson = allLessons[i + 1]
        break
      }
    }

    if (!currentLesson) return null

    // ── Candado de la lección (antes de consultar contenido, progreso y comentarios) ──
    // La inscripción ya no da acceso al contenido: la da la suscripción.
    // Un usuario gratuito abre la primera lección de cualquier formación
    // (más las marcadas explícitamente como `is_free`); el resto queda
    // bloqueado hasta que pague. Verificar aquí evita 5 queries innecesarias
    // cuando la lección está bloqueada.
    if (!isLessonUnlocked({
      tier,
      lessonIndex: currentIndex,
      isFree: currentLesson.is_free,
    })) {
      const lockedPayload: LockedLessonPayload = {
        locked: true,
        formationSlug: formation.slug as string,
        formationTitle: formation.title as string,
        lessonTitle: currentLesson.title as string,
      }
      return lockedPayload
    }

    // 2. Parallel: lesson content + user progress + comments (3 queries → 1 batch)
    const lessonIds = allLessons.map((l) => l.id)

    const [
      { data: content, error: contentError },
      { data: userProgress },
      { data: rawComments },
    ] = await Promise.all([
      supabase
        .from("lessons")
        .select("description,video_url,transcript,resources")
        .eq("id", lessonId)
        .single(),
      supabase
        .from("user_progress")
        .select("lesson_id, is_completed, watched_seconds,last_position_seconds")
        .eq("user_id", userId)
        .in("lesson_id", lessonIds),
      supabase
        .from("reflections")
        .select("id, content, created_at, user_id, parent_id")
        .eq("lesson_id", lessonId)
        .order("created_at", { ascending: true }),
    ])

    if (contentError || !content) return null
    currentLesson = { ...currentLesson, ...content }

    // Fetch comment author profiles + reactions in parallel
    const commentIds = (rawComments || []).map((c) => c.id)
    const commentUserIds = [...new Set((rawComments || []).map((c) => c.user_id))]

    const [{ data: commentProfiles }, { data: rawReactions }] = await Promise.all([
      commentUserIds.length > 0
        ? supabase
            .from("member_profiles")
            .select("id, full_name, avatar_url")
            .in("id", commentUserIds)
        : Promise.resolve({ data: [] as { id: string; full_name: string | null; avatar_url: string | null }[] }),
      commentIds.length > 0
        ? supabase
            .from("reflection_reactions")
            .select("reflection_id, user_id, reaction_type")
            .in("reflection_id", commentIds)
        : Promise.resolve({ data: [] as { reflection_id: string; user_id: string; reaction_type: string }[] }),
    ])

    const commentProfileMap = Object.fromEntries(
      (commentProfiles || []).map((p) => [p.id, p])
    )

    // Agregar reactions por (reflection_id, type) y flag userReacted
    const reactionsByComment = new Map<string, Record<string, { count: number; userReacted: boolean }>>()
    for (const r of rawReactions || []) {
      const bucket = reactionsByComment.get(r.reflection_id) ?? {}
      const entry = bucket[r.reaction_type] ?? { count: 0, userReacted: false }
      entry.count += 1
      if (r.user_id === userId) entry.userReacted = true
      bucket[r.reaction_type] = entry
      reactionsByComment.set(r.reflection_id, bucket)
    }

    // Construir árbol (2 niveles: root → replies). Mantener orden por created_at ascendente.
    type ThreadedComment = {
      id: string
      content: string
      created_at: string
      user_id: string
      parent_id: string | null
      profiles: { id: string; full_name: string | null; avatar_url: string | null } | null
      reactions: Record<string, { count: number; userReacted: boolean }>
      replies: ThreadedComment[]
    }

    const allComments: ThreadedComment[] = (rawComments || []).map((c) => ({
      id: c.id,
      content: c.content,
      created_at: c.created_at,
      user_id: c.user_id,
      parent_id: c.parent_id ?? null,
      profiles: commentProfileMap[c.user_id] ?? null,
      reactions: reactionsByComment.get(c.id) ?? {},
      replies: [],
    }))

    const byId = new Map(allComments.map((c) => [c.id, c]))
    const rootComments: ThreadedComment[] = []
    for (const c of allComments) {
      if (c.parent_id && byId.has(c.parent_id)) {
        byId.get(c.parent_id)!.replies.push(c)
      } else {
        rootComments.push(c)
      }
    }
    // Root descendente (más recientes arriba), replies ascendente (orden cronológico).
    rootComments.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())

    const comments = rootComments

    const completedLessons =
      userProgress?.filter((p) => p.is_completed).map((p) => p.lesson_id) || []
    const completedLessonSet = new Set(completedLessons)
    const currentProgress = userProgress?.find(
      (p) => p.lesson_id === lessonId
    )

    // Índice global de cada lección dentro del temario aplanado. El candado
    // depende de la posición en la formación entera, no dentro del módulo,
    // así que se resuelve una sola vez y se consulta por id.
    const indexByLessonId = new Map<string, number>(
      allLessons.map((les: any, i: number) => [les.id, i])
    )

    // Build curriculum with completion + lock status
    const curriculum = formation.modules.map(
      (mod: any, modIndex: number) => ({
        id: mod.id,
        title: mod.title,
        order: modIndex + 1,
        lessons: mod.lessons.map((les: any) => ({
          id: les.id,
          title: les.title,
          isCompleted: completedLessonSet.has(les.id),
          isCurrent: les.id === lessonId,
          isLocked: !isLessonUnlocked({
            tier,
            lessonIndex: indexByLessonId.get(les.id) ?? 0,
            isFree: les.is_free,
          }),
        })),
      })
    )

    const nextLessonUnlocked = nextLesson
      ? isLessonUnlocked({
          tier,
          lessonIndex: currentIndex + 1,
          isFree: nextLesson.is_free,
        })
      : false

    return {
      lesson: {
        id: currentLesson.id,
        title: currentLesson.title,
        description: currentLesson.description,
        videoUrl: currentLesson.video_url,
        durationSeconds: currentLesson.duration_seconds,
        xpReward: currentLesson.xp_reward ?? 50,
        isCompleted: completedLessonSet.has(currentLesson.id),
        watchedSeconds: currentProgress?.last_position_seconds ?? currentProgress?.watched_seconds ?? 0,
        resources: lessonResources(currentLesson.resources),
        contentType: (currentLesson.content_type ?? "video") as ContentType,
        transcript: currentLesson.transcript as string | null,
      },
      comments,
      module: {
        id: currentModule.id,
        title: currentModule.title,
        order:
          formation.modules.findIndex(
            (m: any) => m.id === currentModule.id
          ) + 1,
      },
      formation: {
        id: formation.id,
        title: formation.title,
        slug: formation.slug,
      },
      curriculum,
      previousLesson: previousLesson
        ? { id: previousLesson.id, title: previousLesson.title }
        : null,
      nextLesson: nextLesson
        ? {
            id: nextLesson.id,
            title: nextLesson.title,
            isLocked: !nextLessonUnlocked,
          }
        : null,
      completedCount: completedLessons.length,
      totalCount: allLessons.length,
      /** Si es false, esta lección es la muestra gratuita y lo siguiente está de pago. */
      hasFullAccess: hasFullAccess(tier),
    }
  }
)

// ─── Quest & Daily Routine Data (1 parallel batch) ────────────────────

export interface QuestData {
  level: number
  xp: number
  streakDays: number
  lessonsCount: number
  reflectionsCount: number
  enrollmentsCount: number
  dailyReflectionsCount: number
  lifeWheelCount: number
  hasReflection: boolean
  hasCompletedLesson: boolean
  todayHasJournal: boolean
  todayHasLesson: boolean
  todayHasCommunityPost: boolean
  latestWheel: {
    focus: string
    intention: string
    createdAt: string
  } | null
  activeFormation: {
    title: string
    slug: string
  } | null
}

export const getQuestData = cache(async (userId: string): Promise<QuestData> => {
  const supabase = await createClient()
  const now = new Date()
  const today = now.toISOString().slice(0, 10)
  const startOfTodayISO = `${today}T00:00:00.000Z`

  const [
    profile,
    { count: reflexCount },
    { count: lessonsCount },
    { count: enrollmentsCount },
    { count: dailyReflectionsCount },
    { data: todayJournal },
    { data: wheelRows, count: lifeWheelCount },
    { count: todayLessonsCount },
    { count: todayCommunityCount },
    { data: activeEnrollments },
  ] = await Promise.all([
    getUserProfile(userId),
    supabase
      .from("reflections")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId),
    supabase
      .from("user_progress")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("is_completed", true),
    supabase
      .from("enrollments")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId),
    supabase
      .from("daily_reflections")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId),
    supabase
      .from("daily_reflections")
      .select("id")
      .eq("user_id", userId)
      .eq("entry_date", today)
      .maybeSingle(),
    supabase
      .from("life_wheel_entries")
      .select("focus, intention, created_at", { count: "exact" })
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1),
    supabase
      .from("user_progress")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("is_completed", true)
      .gte("completed_at", startOfTodayISO),
    supabase
      .from("reflections")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("is_public", true)
      .is("parent_id", null)
      .gte("created_at", startOfTodayISO),
    supabase
      .from("enrollments")
      .select("formation:formations (title, slug)")
      .eq("user_id", userId)
      .is("completed_at", null)
      .order("enrolled_at", { ascending: false })
      .limit(1),
  ])

  const latestWheelRow = wheelRows?.[0]
  const latestWheel = latestWheelRow
    ? {
        focus: latestWheelRow.focus as string,
        intention: (latestWheelRow.intention as string) || "",
        createdAt: latestWheelRow.created_at as string,
      }
    : null

  const firstEnrollment = activeEnrollments?.[0] as
    | { formation: { title: string; slug: string } | { title: string; slug: string }[] | null }
    | undefined
  const rawFormation = firstEnrollment?.formation
  const formationObj = Array.isArray(rawFormation) ? rawFormation[0] : rawFormation
  const activeFormation =
    formationObj?.title && formationObj?.slug
      ? { title: formationObj.title, slug: formationObj.slug }
      : null

  return {
    level: profile?.level || 1,
    xp: profile?.xp || 0,
    streakDays: profile?.streak_days || 0,
    lessonsCount: lessonsCount || 0,
    reflectionsCount: reflexCount || 0,
    enrollmentsCount: enrollmentsCount || 0,
    dailyReflectionsCount: dailyReflectionsCount || 0,
    lifeWheelCount: lifeWheelCount || 0,
    hasReflection: (reflexCount || 0) > 0,
    hasCompletedLesson: (lessonsCount || 0) > 0,
    todayHasJournal: Boolean(todayJournal),
    todayHasLesson: (todayLessonsCount || 0) > 0,
    todayHasCommunityPost: (todayCommunityCount || 0) > 0,
    latestWheel,
    activeFormation,
  }
})

// ─── Reflexión diaria privada ──────────────────────────────────────────

export type DailyReflectionEntry = {
  id: string
  entry_date: string
  mood: string
  content: string
  updated_at: string
}

export const getDailyReflectionData = cache(async (userId: string) => {
  const supabase = await createClient()
  const today = new Date().toISOString().slice(0, 10)

  // Ventana de 180 días: el calendario permite navegar hacia atrás, así que
  // necesita más histórico que los 60 registros que se traían antes.
  const windowStart = new Date()
  windowStart.setUTCDate(windowStart.getUTCDate() - 180)

  const { data: entries } = await supabase
    .from("daily_reflections")
    .select("id, entry_date, mood, content, updated_at")
    .eq("user_id", userId)
    .gte("entry_date", windowStart.toISOString().slice(0, 10))
    .order("entry_date", { ascending: false })
    .limit(200)

  const recent = (entries ?? []) as DailyReflectionEntry[]
  const todayEntry = recent.find((e) => e.entry_date === today) ?? null

  // Racha: días consecutivos con entrada, contando desde hoy (o ayer si
  // hoy aún no se ha escrito).
  let streak = 0
  const dates = new Set(recent.map((e) => e.entry_date))
  const cursor = new Date()
  if (!dates.has(today)) cursor.setUTCDate(cursor.getUTCDate() - 1)
  while (dates.has(cursor.toISOString().slice(0, 10))) {
    streak++
    cursor.setUTCDate(cursor.getUTCDate() - 1)
  }

  return { todayEntry, recent, streak, today }
})

// ─── Enrollment & Progress Point Queries ───────────────────────────────

export const getEnrollmentStatus = cache(
  async (userId: string, formationId: string) => {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from("enrollments")
      .select("id, status, enrolled_at, completed_at, progress_percent")
      .eq("user_id", userId)
      .eq("formation_id", formationId)
      .single()

    if (error && error.code !== "PGRST116") return null
    if (!data) return null

    return {
      isEnrolled: true,
      status: data.status as "active" | "completed" | "cancelled",
      progressPercent: data.progress_percent ?? 0,
      enrolledAt: data.enrolled_at,
      completedAt: data.completed_at,
    }
  }
)

export const getUserWatchedLesson = cache(
  async (userId: string, lessonId: string) => {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from("user_progress")
      .select("watched_seconds, last_position_seconds, is_completed, status, completed_at")
      .eq("user_id", userId)
      .eq("lesson_id", lessonId)
      .single()

    if (error && error.code !== "PGRST116") return null
    if (!data) return null

    return {
      watchedSeconds: data.watched_seconds ?? 0,
      lastPositionSeconds: data.last_position_seconds ?? 0,
      isCompleted: data.is_completed ?? false,
      status: data.status as "in_progress" | "completed" | null,
      completedAt: data.completed_at,
    }
  }
)

// ─── Helpers ───────────────────────────────────────────────────────────

function formatTimeAgo(date: string | null): string {
  if (!date) return "Reciente"
  const now = new Date()
  const past = new Date(date)
  const diffMs = Math.max(0, now.getTime() - past.getTime())
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMins / 60)
  const diffDays = Math.floor(diffHours / 24)

  if (diffMins < 1) return "Hace un momento"
  if (diffMins < 60) return diffMins === 1 ? "Hace 1 minuto" : `Hace ${diffMins} minutos`
  if (diffHours < 24) return diffHours === 1 ? "Hace 1 hora" : `Hace ${diffHours} horas`
  if (diffDays === 1) return "Ayer"
  return `Hace ${diffDays} días`
}
