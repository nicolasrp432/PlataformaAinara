import { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { getAuthUser } from "@/lib/data-access"
import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { ArrowLeft } from "lucide-react"
import { SettingsClient } from "./settings-client"

export const metadata: Metadata = {
  title: "Ajustes",
  description: "Configura tus preferencias, seguridad y notificaciones.",
}

export default async function ProfileSettingsPage() {
  const user = await getAuthUser()
  if (!user) redirect("/login")

  const supabase = await createClient()
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("profile_visibility, allow_direct_messages, daily_phrase_enabled")
    .eq("id", user.id)
    .single()

  if (error || !profile) throw new Error("No pudimos leer tus preferencias.")

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-10 [overflow-wrap:anywhere]">
      <div className="space-y-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2 min-h-11 text-muted-foreground">
          <Link href="/profile">
            <ArrowLeft className="w-4 h-4 mr-1.5" /> Volver al perfil
          </Link>
        </Button>
        <h1 className="font-display text-4xl font-medium leading-[1.05] tracking-tight text-forest sm:text-5xl">
          Ajustes
        </h1>
        <p className="text-muted-foreground">
          Quién te ve, qué te avisamos y cómo entras.
        </p>
      </div>

      <SettingsClient
        dailyPhrase={profile.daily_phrase_enabled ?? true}
        email={user.email ?? ""}
        profileVisibility={(profile?.profile_visibility as "private" | "community" | "public") ?? "community"}
        allowDirectMessages={profile?.allow_direct_messages ?? true}
      />
    </div>
  )
}
