import { requireUser } from "@/lib/guards"
import { readCoach } from "@/lib/emotional/coach-data"
import { CoachExercise } from "@/components/coach/exercise"

export const metadata = { title: "Ejercicio guiado", robots: { index: false, follow: false } }
export default async function ExercisePage({
  searchParams,
}: {
  searchParams: Promise<{ habilidad?: string; modo?: string }>
}) {
  const [user, query] = await Promise.all([requireUser("/entrenador/ejercicio"), searchParams])
  const { focus, area, pace } = await readCoach(user.id, query.habilidad)
  const brief = query.modo === "breve" || (query.modo !== "completo" && pace.brief)
  return (
    <CoachExercise
      key={user.id + focus.skill + String(brief)}
      owner={user.id}
      skill={focus.skill}
      brief={brief}
      context={area ?? "Tu día a día"}
    />
  )
}
