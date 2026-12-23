import {readEmotionalRecords} from "@/lib/emotional/server"
import {MomentJournal} from "@/components/emotional/journal"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { hasFullAccess } from "@/lib/access"
import { getAuthUser, getDailyReflectionData, getAccessTier, getPracticeMonth } from "@/lib/data-access"
import { createClient } from "@/lib/supabase/server"
import { LIFE_AREAS } from "@/lib/life-wheel"
import { ReflexionClient } from "./reflexion-client"

export const metadata: Metadata = {
  title: "Mi diario",
  description:
    "Registra tu estado de ánimo y tus prioridades diarias en un espacio privado.",
}

export default async function ReflexionPage() {
  const user = await getAuthUser()
  if (!user) redirect("/login")

  const supabase = await createClient()
  const [moments,data, tier, { data: latestWheel }, practice] = await Promise.all([
    readEmotionalRecords("moment",200),
    getDailyReflectionData(user.id),
    getAccessTier(user.id),
    supabase
      .from("life_wheel_entries")
      .select("focus, intention")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    getPracticeMonth(user.id),
  ])

  const focusArea = LIFE_AREAS.find((a) => a.key === latestWheel?.focus)
  const wheelFocus =
    latestWheel?.intention && focusArea
      ? { focusLabel: focusArea.label, intention: latestWheel.intention as string }
      : null

  return (
    <ReflexionClient
      moments={<MomentJournal records={moments} now={Date.now()}/>}
      userId={user.id}
      canShare={hasFullAccess(tier)}
      todayEntry={data.todayEntry}
      recent={data.recent}
      practice={practice}
      today={data.today}
      wheelFocus={wheelFocus}
    />
  )
}
