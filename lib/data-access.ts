import { lessonResources } from "@/lib/lesson-resources"
/* eslint-disable @typescript-eslint/no-explicit-any */

import { cache } from "react"
import { unstable_cache } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { CACHE_TAGS } from "@/lib/cache"
import { createPublicClient } from "@/lib/supabase/public"
import { publishedModules, courseProgress, weeklyAwards, type LessonProgress } from "@/lib/learning"
import {
  hasFullAccess,
  isLessonUnlocked,
  resolveAccessTier,
  type AccessTier,
} from "@/lib/access"
import { practiceMonth, practiceWindowStart, uniqueDays } from "@/lib/practice-days"
import { dayStart, localDay, shiftDay, weekdayOf } from "@/lib/local-day"
import { getToday, getZone } from "@/lib/zone"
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

// ─── Días de práctica ──────────────────────────────────────────────────

/**
 * Fechas en que la persona practicó: todo lo que da XP (clases, diario, rueda,
 * Círculos) y lo que no lo da pero también es práctica (momentos, ensayos,
 * autoconocimiento y retos intentados). Elegir una intención no cuenta.
 * `null` si algo no se pudo leer: es mejor no mostrar nada que contar de menos.
 */
async function practiceDates(userId: string, zone: string, since = "1970-01-01") {
  const supabase = await createClient()
  const from = new Date(dayStart(since, zone)).toISOString()
  // Si algún día se llegara al límite, el mes conserva lo último y las insignias lo primero.
  const order = { ascending: since === "1970-01-01" }
  const [awards, journal, records, challenges] = await Promise.all([
    // El diario ya cuenta por la fecha de su entrada, aunque se guarde pasada la medianoche.
    supabase.from("xp_awards").select("created_at")
      .eq("user_id", userId).neq("source", "daily_reflection").gte("created_at", from).order("created_at", order).limit(1000),
    supabase.from("daily_reflections").select("entry_date")
      .eq("user_id", userId).gte("entry_date", since).order("entry_date", order).limit(1000),
    supabase.from("emotional_records").select("created_at")
      .eq("user_id", userId).in("kind", ["moment", "practice", "map"])
      .gte("created_at", from).order("created_at", order).limit(1000),
    supabase.from("daily_challenges").select("day")
      .eq("user_id", userId).in("status", ["tried", "difficult"])
      .gte("day", since).order("day", order).limit(1000),
  ])
  if (awards.error || journal.error || records.error || challenges.error) return null
  return [
    ...awards.data.map((row) => row.created_at as string),
    ...journal.data.map((row) => row.entry_date as string),
    ...records.data.map((row) => row.created_at as string),
    ...challenges.data.map((row) => row.day as string),
  ]
}

export const getPracticeMonth = cache(async (userId: string) => {
  const [zone, today] = await Promise.all([getZone(), getToday()])
  const dates = await practiceDates(userId, zone, practiceWindowStart(today)).catch(() => null)
  return dates && practiceMonth(dates, today, zone)
})

// ─── Dashboard Data (1 batch en vez de ~8 queries) ─────────────────────

const awardTitles: Record<string, string> = {
  lesson: "Clase completada",
  community_reflection: "Participación en la comunidad",
  daily_reflection: "Entrada de diario",
  life_wheel: "Rueda de la Vida",
}

export const getDashboardData = cache(async (userId: string) => {
  const supabase = await createClient()
  const [zone, today] = await Promise.all([getZone(), getToday()])
  const monday = new Date(dayStart(shiftDay(today, -weekdayOf(today)), zone))
  const [profile, awards, recent] = await Promise.all([
    getUserProfile(userId),
    supabase.from("xp_awards").select("created_at,amount,source")
      .eq("user_id", userId).gte("created_at", monday.toISOString()),
    supabase.from("xp_awards").select("created_at,source,amount")
      .eq("user_id", userId).order("created_at", { ascending: false }).limit(3),
  ])
  return {
    totalXp: profile?.xp ?? 0,
    level: profile?.level || 1,
    weeklyXp: awards.error ? null : weeklyAwards(awards.data, today, zone),
    sourcesToday: (awards.data ?? [])
      .filter(row => localDay(row.created_at, zone) === today)
      .map(row => String(row.source)),
    activity: (recent.data ?? []).map(row => ({
      title: awardTitles[row.source] ?? "Actividad",
      xp: row.amount,
      time: formatTimeAgo(row.created_at),
    })),
  }
})

// La caché compartida no contiene datos de alumnos ni material de clases.
// Con el cliente anónimo, lesson_catalog excluye borradores incluso para staff.
const getPublishedFormationsBase = unstable_cache(
  async () => {
    const { data, error } = await createPublicClient()
      .from("formations")
      .select(`
        id, title, slug, description, thumbnail_url, difficulty, duration_minutes,
        modules (
          id, title, is_published, sort_order,
          lessons:lesson_catalog (
            id, title, duration_seconds, is_free, sort_order, xp_reward, content_type
          )
        )
      `)
      .eq("is_published", true)
      .order("sort_order", { ascending: true })
      .order("id", { ascending: true })
    if (error) throw new Error("No se pudo consultar el catálogo.", { cause: error })
    return data.map(formation => ({
      ...formation,
      modules: publishedModules(formation.modules ?? []),
    }))
  },
  ["published-curriculum-v2"],
  { tags: [CACHE_TAGS.formations], revalidate: 300 }
)

export const getPublishedCourses = cache(getPublishedFormationsBase)

async function getLearningProgress(userId: string, lessonIds?: string[]) {
  const supabase = await createClient()
  const progress = new Map<string, LessonProgress>()
  // Evitar tanto el límite de filas de PostgREST como una URL con miles de UUID.
  const size = 500
  for (let offset = 0; ; offset += size) {
    const query = supabase.from("user_progress")
      .select("lesson_id,is_completed,updated_at,completed_at,last_position_seconds,watched_seconds")
      .eq("user_id", userId).order("lesson_id").range(offset, offset + size - 1)
    if (lessonIds && lessonIds.length <= 100) query.in("lesson_id", lessonIds)
    const { data, error } = await query
    if (error) throw new Error("No se pudo consultar el progreso.", { cause: error })
    for (const row of data) progress.set(row.lesson_id, row)
    if (data.length < size) return progress
  }
}

const getLearningData = cache(async (userId: string) => {
  const supabase = await createClient()
  const [courses, tier, enrollments, progress] = await Promise.all([
    getPublishedCourses(),
    getAccessTier(userId),
    supabase.from("enrollments").select("formation_id,enrolled_at").eq("user_id", userId),
    getLearningProgress(userId),
  ])
  if (enrollments.error) throw new Error("No se pudieron consultar tus cursos.", { cause: enrollments.error })
  const enrolled = new Map(enrollments.data.map(row => [row.formation_id, row.enrolled_at]))
  return courses.map(formation => {
    const lessons = formation.modules.flatMap(module => module.lessons)
    const summary = courseProgress(lessons, progress, (lesson, lessonIndex) =>
      isLessonUnlocked({ tier, lessonIndex, isFree: lesson.is_free }))
    return {
      ...formation,
      ...summary,
      hasFullAccess: hasFullAccess(tier),
      lessonsCount: lessons.length,
      isEnrolled: enrolled.has(formation.id),
      lastActive: summary.lastActive || Date.parse(enrolled.get(formation.id)) || 0,
    }
  })
})

/** Candidate titles come from the public catalog. Reuse lesson access and completion rules. */
export const getPathLessons = cache(async (userId:string) => {
  const courses=await getLearningData(userId)
  return courses.flatMap(course=>{
    const available=new Set(course.unlockedLessons)
    const completed=new Set(course.completedLessons)
    return course.modules.flatMap(module=>module.lessons
      .filter(lesson=>available.has(lesson.id)&&!completed.has(lesson.id))
      .map(lesson=>({
        title:lesson.title,course:course.title as string,courseId:course.id as string,enrolled:course.isEnrolled,slug:course.slug as string,id:lesson.id,
        seconds:lesson.duration_seconds??0,
        started:course.isEnrolled && course.nextLesson?.id===lesson.id,
      })))
  })
})

/**
 * ¿Puede esta persona ver el vídeo `/videos/<id>.mp4`? El mismo candado que
 * `getLessonData`: basta con que lo use una clase publicada y abierta para ella.
 */
export async function canWatchLessonVideo(userId: string, videoUrl: string) {
  const tier = await getAccessTier(userId)
  // El equipo revisa también las clases en borrador.
  if (tier === "staff") return true
  if (tier === "suspended") return false
  const [courses, { data, error }] = await Promise.all([
    getPublishedCourses(),
    (await createClient()).from("lessons").select("id").eq("video_url", videoUrl),
  ])
  if (error) throw new Error("No se pudo comprobar el acceso al vídeo.", { cause: error })
  const ids = new Set(data.map(lesson => lesson.id))
  return courses.some(course => course.modules.flatMap(module => module.lessons)
    .some((lesson, lessonIndex) => ids.has(lesson.id) && isLessonUnlocked({ tier, lessonIndex, isFree: lesson.is_free })))
}

export const getLibraryFormations = cache(async (userId: string) => {
  const courses = await getLearningData(userId)
  return courses.map(course => ({
    id: course.id as string,
    title: course.title as string,
    slug: course.slug as string,
    description: course.description as string | null,
    thumbnailUrl: course.thumbnail_url as string | null,
    difficulty: course.difficulty as string | null,
    duration: course.duration_minutes as number | null,
    lessonsCount: course.lessonsCount,
    formats: [...new Set(course.modules.flatMap(module => module.lessons.map(lesson => lesson.content_type ?? "video")))],
    unlockedCount: course.unlockedLessons.length,
    completedCount: course.completedLessons.length,
    progress: course.progress,
    isEnrolled: course.isEnrolled,
    isCompleted: course.isCompleted,
    nextLesson: course.nextLesson,
    lastActive: course.lastActive,
  }))
})

export const getFormationBySlug = cache(async (slug: string, userId: string) => {
  const courses = await getLearningData(userId)
  return courses.find(course => course.slug === slug)
})

// Categorías: RLS público (USING true) y casi nunca cambian → cache cross-request.
export const getCategories = unstable_cache(
  async () => {
    const supabase = createPublicClient()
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

    const [courses, tier] = await Promise.all([getPublishedCourses(), getAccessTier(userId)])
    const formation = courses.find(course => course.slug === slug)
    if (!formation) return null

    const allLessons = formation.modules.flatMap(module =>
      module.lessons.map(lesson => ({ ...lesson, module }))
    )
    const currentIndex = allLessons.findIndex(lesson => lesson.id === lessonId)
    if (currentIndex === -1) return null
    const metadata = allLessons[currentIndex]
    const currentModule = metadata.module
    const previousLesson = allLessons[currentIndex - 1]
    const nextLesson = allLessons[currentIndex + 1]

    // Los candados se comprueban antes de solicitar el contenido privado.
    if (!isLessonUnlocked({
      tier,
      lessonIndex: currentIndex,
      isFree: metadata.is_free,
    })) {
      const lockedPayload: LockedLessonPayload = {
        locked: true,
        formationSlug: formation.slug as string,
        formationTitle: formation.title as string,
        lessonTitle: metadata.title,
      }
      return lockedPayload
    }

    // 2. Parallel: lesson content + user progress + comments (3 queries → 1 batch)
    const lessonIds = allLessons.map(lesson => lesson.id)

    const [
      { data: content, error: contentError },
      progress,
      { data: rawComments },
    ] = await Promise.all([
      supabase
        .from("lessons")
        .select("description,video_url,transcript,resources")
        .eq("id", lessonId)
        .single(),
      getLearningProgress(userId, lessonIds),
      supabase
        .from("reflections")
        .select("id, content, created_at, user_id, parent_id")
        .eq("lesson_id", lessonId)
        .order("created_at", { ascending: true }),
    ])

    if (contentError && contentError.code !== "PGRST116") {
      throw new Error("No se pudo cargar el material de la clase.", { cause: contentError })
    }
    if (!content) return null
    const currentLesson = { ...metadata, ...content }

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

    const summary = courseProgress(allLessons, progress, (lesson, lessonIndex) =>
      isLessonUnlocked({ tier, lessonIndex, isFree: lesson.is_free }))
    const completedLessonSet = new Set(summary.completedLessons)
    const unlocked = new Set(summary.unlockedLessons)
    const currentProgress = progress.get(lessonId)
    const curriculum = formation.modules.map((mod, modIndex) => ({
      id: mod.id,
      title: mod.title,
      order: modIndex + 1,
      lessons: mod.lessons.map(lesson => ({
        id: lesson.id,
        title: lesson.title,
        isCompleted: completedLessonSet.has(lesson.id),
        isCurrent: lesson.id === lessonId,
        isLocked: !unlocked.has(lesson.id),
      })),
    }))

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
        order: formation.modules.indexOf(currentModule) + 1,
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
            isLocked: !unlocked.has(nextLesson.id),
          }
        : null,
      completedCount: summary.completedLessons.length,
      progressPercent: summary.progress,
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
  /** Días distintos con práctica desde el principio, para las insignias. */
  practiceDays: number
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
  todayXp: Record<string, number> | null
  latestWheel: {
    focus: string
    createdAt: string
  } | null
  activeFormation: {
    title: string
    slug: string
    lessonId: string
  } | null
}

export const getQuestData = cache(async (userId: string, loadRoutine = true): Promise<QuestData> => {
  const supabase = await createClient()
  const [zone, today] = await Promise.all([getZone(), getToday()])
  const startOfTodayISO = new Date(dayStart(today, zone)).toISOString()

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
    library,
    awards,
    practiced,
  ] = await Promise.all([
    getUserProfile(userId),
    supabase
      .from("reflections")
      .select("*", { count: "exact", head: true })
      .eq("is_public", true).is("parent_id", null).is("lesson_id", null)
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
    loadRoutine ? supabase
      .from("daily_reflections")
      .select("id")
      .eq("user_id", userId)
      .eq("entry_date", today)
      .maybeSingle() : {data: null},
    supabase
      .from("life_wheel_entries")
      .select("focus, created_at", { count: "exact" })
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1),
    loadRoutine ? supabase
      .from("user_progress")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("is_completed", true)
      .gte("completed_at", startOfTodayISO) : {count: null},
    loadRoutine ? supabase
      .from("reflections")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("is_public", true)
      .is("parent_id", null)
      .is("lesson_id", null)
      .gte("created_at", startOfTodayISO) : {count: null},
    loadRoutine ? getLibraryFormations(userId) : [],
    loadRoutine ? supabase.from("xp_awards").select("source,amount")
      .eq("user_id", userId).gte("created_at", startOfTodayISO) : {data: [], error: null},
    practiceDates(userId, zone),
  ])

  const latestWheelRow = wheelRows?.[0]
  const latestWheel = latestWheelRow
    ? {
        focus: latestWheelRow.focus as string,
        createdAt: latestWheelRow.created_at as string,
      }
    : null

  const active = library.filter(course => course.isEnrolled && course.nextLesson)
    .sort((a, b) => b.lastActive - a.lastActive)[0]
  const activeFormation = active?.nextLesson
    ? { title: active.title, slug: active.slug, lessonId: active.nextLesson.id }
    : null

  return {
    level: profile?.level || 1,
    xp: profile?.xp || 0,
    practiceDays: uniqueDays(practiced ?? [], zone).size,
    lessonsCount: lessonsCount || 0,
    reflectionsCount: reflexCount || 0,
    enrollmentsCount: enrollmentsCount || 0,
    dailyReflectionsCount: dailyReflectionsCount || 0,
    lifeWheelCount: lifeWheelCount || 0,
    hasReflection: (reflexCount || 0) > 0,
    hasCompletedLesson: (lessonsCount || 0) > 0,
    todayXp: awards.error ? null : awards.data.reduce<Record<string, number>>((totals, award) => {
      totals[award.source] = (totals[award.source] ?? 0) + award.amount
      return totals
    }, {}),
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
  const today = await getToday()

  // Ventana de 180 días: el calendario permite navegar hacia atrás, así que
  // necesita más histórico que los 60 registros que se traían antes.
  const { data: entries } = await supabase
    .from("daily_reflections")
    .select("id, entry_date, mood, content, updated_at")
    .eq("user_id", userId)
    .gte("entry_date", shiftDay(today, -180))
    .order("entry_date", { ascending: false })
    .limit(200)

  const recent = (entries ?? []) as DailyReflectionEntry[]
  const todayEntry = recent.find((e) => e.entry_date === today) ?? null

  return { todayEntry, recent, today }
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
