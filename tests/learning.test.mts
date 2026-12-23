import { test } from "node:test"
import assert from "node:assert/strict"
import {
  courseProgress,
  publishedModules,
  weeklyAwards,
  classDuration,
  playbackTime,
} from "../lib/learning.ts"
import { isLessonUnlocked } from "../lib/access.ts"

const lesson = (id: string, free = false, order: number | null = 1) => ({
  id,
  title: id,
  is_free: free,
  sort_order: order,
  duration_seconds: 300,
  xp_reward: 80,
  content_type: "video",
})
const module = (id: string, lessons: ReturnType<typeof lesson>[], published = true) => ({
  id,
  title: id,
  sort_order: 1,
  is_published: published,
  lessons,
})
const canPreview = (row: ReturnType<typeof lesson>, index: number) =>
  isLessonUnlocked({ tier: "free", lessonIndex: index, isFree: row.is_free })
const progress = (id: string, is_completed = false, day = 12) => ({
  lesson_id: id,
  is_completed,
  updated_at: `2026-03-${day}T08:00:00Z`,
  completed_at: null,
  last_position_seconds: 40,
  watched_seconds: 200,
})

test("temario publicado con empates, módulo borrador, módulos vacíos y orden nulo", () => {
  const modules = publishedModules([
    module("b", [lesson("d")]),
    module("c", []),
    module("0", [lesson("hidden")], false),
    module("a", [lesson("c", false, null), lesson("b"), lesson("a")]),
  ])
  const lessons = modules.flatMap((item) => item.lessons)
  assert.deepEqual(
    lessons.map((item) => item.id),
    ["a", "b", "c", "d"],
  )
  assert.deepEqual(courseProgress(lessons, new Map(), canPreview).unlockedLessons, ["a"])
  assert.deepEqual(courseProgress(lessons, new Map(), () => true).unlockedLessons, ["a", "b", "c", "d"])
})

test("curso vacío y muestra completada no equivalen a terminar un curso", () => {
  const empty = courseProgress([], new Map(), canPreview)
  assert.equal(empty.isCompleted, false)
  assert.equal(empty.nextLesson, null)
  const rows = new Map([
    ["a", progress("a", true)],
    ["unpublished", progress("unpublished", true)],
  ])
  const preview = courseProgress([lesson("a"), lesson("b")], rows, canPreview)
  assert.equal(preview.progress, 50)
  assert.equal(preview.nextLesson, null)
  assert.equal(preview.isCompleted, false)
  assert.equal(
    courseProgress([lesson("a"), lesson("b"), lesson("c", true)], rows, canPreview).nextLesson?.id,
    "c",
  )
  assert.equal(courseProgress([lesson("a")], rows, canPreview).isCompleted, true)
})

test("reanuda la última clase abierta e incompleta en la posición real, incluso tras retroceder", () => {
  const rows = new Map([
    ["a", progress("a")],
    ["b", progress("b", false, 14)],
    ["c", progress("c", false, 13)],
  ])
  const lessons = [lesson("a"), lesson("b"), lesson("c", true)]
  assert.equal(courseProgress(lessons, rows, canPreview).nextLesson?.id, "c")
  const next = courseProgress(lessons, rows, () => true).nextLesson
  assert.equal(next?.id, "b")
  assert.equal(next?.position, 40)
  assert.equal(playbackTime(125), "2:05")
  assert.equal(classDuration(3601), "1 h 1 min")
})

test("XP real por fecha local, premios variables y cambio de semana", () => {
  const rows = [
    { created_at: "2026-03-22T23:59:59Z", amount: 30 },
    { created_at: "2026-03-23T00:00:00Z", amount: 80 },
    { created_at: "2026-03-23T10:00:00Z", amount: 25 },
    { created_at: "2026-03-30T00:20:00+02:00", amount: 20 },
    { created_at: "2026-03-30T00:00:00Z", amount: 50 },
  ]
  assert.deepEqual(weeklyAwards(rows, "2026-03-29", "UTC"), [105, 0, 0, 0, 0, 0, 20])
  // En Madrid ya es lunes: los premios de la noche del domingo en UTC abren la semana.
  assert.deepEqual(weeklyAwards(rows, "2026-03-30", "Europe/Madrid"), [70, 0, 0, 0, 0, 0, 0])
})

test("0039 conserva las marcas históricas y permite consultar solo el XP de la cuenta", async () => {
  const { readFile } = await import("node:fs/promises")
  const { PGlite } = await import("@electric-sql/pglite")
  const db = new PGlite()
  try {
    await db.exec(`
      CREATE ROLE authenticated;
      CREATE TABLE user_progress (id int PRIMARY KEY, watched_seconds int);
      INSERT INTO user_progress VALUES (1, 90);
      CREATE TABLE xp_awards (user_id text, amount int, created_at timestamptz DEFAULT now());
      CREATE POLICY xp_awards_owner ON xp_awards FOR SELECT TO authenticated USING (user_id = current_setting('app.user_id'));
      INSERT INTO xp_awards (user_id,amount) VALUES ('me',80),('other',25);
    `)
    const migration = await readFile(
      new URL("../migrations/0039_learning_resume.sql", import.meta.url),
      "utf8",
    )
    await db.exec(migration)
    await db.exec(migration)
    const historical = await db.query("SELECT updated_at FROM user_progress WHERE id = 1")
    assert.equal(historical.rows[0].updated_at, null)
    await db.exec(
      "UPDATE user_progress SET watched_seconds=30 WHERE id=1; INSERT INTO user_progress (id,watched_seconds) VALUES (2,1)",
    )
    assert.equal((await db.query("SELECT id FROM user_progress WHERE updated_at IS NOT NULL")).rows.length, 2)
    await db.exec("SET ROLE authenticated; SET app.user_id='me';")
    assert.deepEqual((await db.query("SELECT amount FROM xp_awards")).rows, [{ amount: 80 }])
    await assert.rejects(db.exec("INSERT INTO xp_awards (user_id,amount) VALUES ('me',500)"))
  } finally {
    await db.close()
  }
})
