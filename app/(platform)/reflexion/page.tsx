import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { getAuthUser, getDailyReflectionData } from "@/lib/data-access"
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
  const [data, { data: latestWheel }] = await Promise.all([
    getDailyReflectionData(user.id),
    supabase
      .from("life_wheel_entries")
      .select("focus, intention")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ])

  const focusArea = LIFE_AREAS.find((a) => a.key === latestWheel?.focus)
  const wheelFocus =
    latestWheel?.intention && focusArea
      ? { focusLabel: focusArea.label, intention: latestWheel.intention as string }
      : null

  return (
    <ReflexionClient
      todayEntry={data.todayEntry}
      recent={data.recent}
      streak={data.streak}
      today={data.today}
      wheelFocus={wheelFocus}
    />
  )
}
