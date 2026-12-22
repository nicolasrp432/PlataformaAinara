type Ordered = { id: string; sort_order: number | null }
type Lesson = Ordered & {
  title: string
  duration_seconds: number | null
  is_free: boolean | null
  xp_reward: number | null
  content_type: string | null
}

type CourseModule = Ordered & {
  title: string
  is_published: boolean
  lessons: Lesson[]
}

export interface LessonProgress {
  lesson_id: string
  is_completed: boolean
  updated_at: string | null
  completed_at: string | null
  watched_seconds: number | null
  last_position_seconds: number | null
}

// Same ordering as can_access_lesson, including PostgreSQL's NULLS LAST.
export function compareOrder(a: Ordered, b: Ordered) {
  return (a.sort_order ?? Infinity) - (b.sort_order ?? Infinity) || a.id.localeCompare(b.id)
}

export function publishedModules(modules: CourseModule[]) {
  return modules
    .filter((module) => module.is_published === true && module.lessons?.length)
    .sort(compareOrder)
    .map((module) => ({ ...module, lessons: [...module.lessons].sort(compareOrder) }))
}

export function courseProgress(
  lessons: Lesson[],
  progress: ReadonlyMap<string, LessonProgress>,
  canOpen: (lesson: Lesson, index: number) => boolean,
) {
  const completedLessons: string[] = []
  const unlockedLessons: string[] = []
  let lastActive = 0
  let nextLesson: { id: string; title: string; duration: number; position: number; number: number } | null =
    null
  let latestUnfinished = -1
  for (const [index, lesson] of lessons.entries()) {
    const row = progress.get(lesson.id)
    const updated = Date.parse(row?.updated_at ?? row?.completed_at ?? "") || 0
    lastActive = Math.max(lastActive, updated)
    if (row?.is_completed) completedLessons.push(lesson.id)
    if (!canOpen(lesson, index)) continue
    unlockedLessons.push(lesson.id)
    if (row?.is_completed || updated <= latestUnfinished) continue
    latestUnfinished = updated
    nextLesson = {
      id: lesson.id,
      title: lesson.title,
      duration: lesson.duration_seconds ?? 0,
      position: row?.last_position_seconds ?? row?.watched_seconds ?? 0,
      number: index + 1,
    }
  }

  const total = lessons.length
  const isCompleted = total > 0 && completedLessons.length === total
  return {
    completedLessons,
    unlockedLessons,
    isCompleted,
    lastActive,
    nextLesson,
    progress: !total
      ? 0
      : isCompleted
        ? 100
        : Math.min(99, Math.round((100 * completedLessons.length) / total)),
  }
}

export function weeklyAwards(rows: { created_at: string; amount: number }[], now: Date) {
  const monday = new Date(now)
  monday.setUTCDate(now.getUTCDate() - ((now.getUTCDay() + 6) % 7))
  monday.setUTCHours(0, 0, 0, 0)
  const totals = [0, 0, 0, 0, 0, 0, 0]
  for (const row of rows) {
    const index = Math.floor((Date.parse(row.created_at) - monday.getTime()) / 86400000)
    if (index >= 0 && index < 7) totals[index] += row.amount
  }
  return totals
}

export function classDuration(seconds: number) {
  const mins = Math.ceil(seconds / 60)
  if (mins < 60) return `${mins} min`
  return `${Math.floor(mins / 60)} h${mins % 60 ? ` ${mins % 60} min` : ""}`
}

export function playbackTime(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`
}

export const difficultyLabels: Record<string, string> = {
  beginner: "Principiante",
  intermediate: "Intermedio",
  advanced: "Avanzado",
}

export const lessonTypes: Record<string, string> = {
  video: "Vídeo",
  text: "Lectura",
  audio: "Audio",
  quiz: "Cuestionario",
  exercise: "Ejercicio",
}


export function curriculumCount(modules: number, lessons: number) {
  return `${modules} ${modules === 1 ? "módulo" : "módulos"} · ${lessons} ${lessons === 1 ? "clase" : "clases"}`
}
