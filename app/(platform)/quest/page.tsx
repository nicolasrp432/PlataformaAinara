import { Metadata } from "next"
import { getDashboardData, getPracticeMonth, getQuestData } from "@/lib/data-access"
import { readSkillProgress } from "@/lib/emotional/progress"
import { requireContentAccess } from "@/lib/guards"
import { QuestClient } from "./quest-client"

export const metadata: Metadata = {
  title: "Rutina e insignias",
  description: "Tu rutina diaria adaptada, constancia real e insignias de avance.",
}

export default async function QuestPage() {
  // Sesión + suscripción activa. Segunda capa junto al middleware.
  const user = await requireContentAccess("/quest")

  const [questData, progress, { weeklyXp }, practice] = await Promise.all([
    getQuestData(user.id),
    readSkillProgress().catch(() => null),
    getDashboardData(user.id),
    getPracticeMonth(user.id),
  ])

  return <QuestClient questData={questData} progress={progress} weeklyXp={weeklyXp} practice={practice} />
}
