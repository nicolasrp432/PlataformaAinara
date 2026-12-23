"use client";
import { RichText } from "@/components/ui/rich-text";
import dynamic from "next/dynamic";
import type { QuizData } from "@/components/exercises/quiz-player";
import { ClassMaterial } from "@/components/exercises/class-material";
const QuizPlayer = dynamic(() =>
  import("@/components/exercises/quiz-player").then((mod) => mod.QuizPlayer),
);
const ExerciseViewer = dynamic(() =>
  import("@/components/exercises/exercise-viewer").then((mod) => mod.ExerciseViewer),
);
import { lessonResources } from "@/lib/lesson-resources";
export function ContentPreview({
  lesson,
  quiz,
}: {
  lesson: {
    id: string;
    title: string;
    content_type: string;
    description: string | null;
    transcript: string | null;
    video_url: string | null;
    resources: unknown;
  };
  quiz: QuizData | null;
}) {
  return (
    <div className="space-y-6 py-3">
      {lesson.content_type === "quiz" ? (
        quiz?.questions.length ? (
          <QuizPlayer lessonId={lesson.id} formationId="" formationSlug="" previewQuiz={quiz} />
        ) : (
          <p>Este cuestionario todavía no tiene preguntas. Añádelas desde el editor.</p>
        )
      ) : lesson.content_type === "exercise" ? (
        <ExerciseViewer
          lesson={{ ...lesson, resources: null, xpReward: 0, isCompleted: false }}
          userId=""
          preview
          canShare={false}
          isCompleted={false}
          onComplete={async () => {}}
        />
      ) : (
        <ClassMaterial
          lesson={{ ...lesson, contentType: lesson.content_type, videoUrl: lesson.video_url }}
        />
      )}
      {lesson.transcript && ["video", "audio"].includes(lesson.content_type) && (
        <details>
          <summary className="min-h-11 cursor-pointer">Transcripción</summary>
          <RichText text={lesson.transcript} />
        </details>
      )}
      {lesson.description &&
        !["text", "exercise"].includes(lesson.content_type) &&
        lesson.description.trim() !== lesson.transcript?.trim() && (
          <RichText text={lesson.description} />
        )}
      {lessonResources(lesson.resources).map((r) => (
        <a
          key={r.url}
          href={r.url}
          target="_blank"
          rel="noopener noreferrer"
          className="block font-semibold text-forest underline underline-offset-4"
        >
          {r.title}
        </a>
      ))}
    </div>
  );
}
