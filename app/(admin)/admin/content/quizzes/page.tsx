import { requireAdmin } from "@/lib/guards";
import { createClient } from "@/lib/supabase/server";
import { QuizAdminClient, type QuizListItem, type QuizLesson } from "./quiz-admin-client";

export default async function QuizzesPage({
  searchParams,
}: {
  searchParams: Promise<{ lessonId?: string }>;
}) {
  await requireAdmin();
  const { lessonId } = await searchParams;
  const supabase = await createClient();

  // Load all quizzes with their linked lesson and formation context
  const [results, lessons] = await Promise.all([
    supabase
      .from("quizzes")
      .select(
        `
      id, title, description, passing_score, xp_reward, created_at,
      lessons (
        id, title,
        modules (
          id, title,
          formations ( id, title )
        )
      )
    `,
      )
      .order("created_at", { ascending: false }),

    // Load lessons typed as quiz to allow linking new quizzes
    supabase
      .from("lessons")
      .select(
        `
      id, title, content_type,
      modules ( id, title, formations ( id, title ) )
    `,
      )
      .eq("content_type", "quiz")
      .order("title"),
  ]);
  if (results.error || lessons.error) throw new Error("No se pudieron cargar los cuestionarios.");
  const quizzes = results.data;
  const quizLessons = lessons.data;

  return (
    <QuizAdminClient
      selectedLessonId={lessonId}
      quizzes={(quizzes ?? []) as unknown as QuizListItem[]}
      quizLessons={(quizLessons ?? []) as unknown as QuizLesson[]}
    />
  );
}
