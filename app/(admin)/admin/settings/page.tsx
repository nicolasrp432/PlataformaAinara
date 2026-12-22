import Link from "next/link"
import { requireAdmin } from "@/lib/guards"
import { createClient } from "@/lib/supabase/server"
import { DEFAULT_WELCOME_MESSAGE } from "@/lib/onboarding"
import { SettingsClient } from "./settings-client"

export default async function SettingsPage() {
  await requireAdmin()
  const db = await createClient()
  const { data, error } = await db.from("platform_settings").select("value").eq("key", "welcome_message").maybeSingle()
  return (
    <div className="max-w-2xl space-y-6">
      <header className="ainara-page-header">
        <p className="ainara-eyebrow">Plataforma</p>
        <h1>Configuración</h1>
        <p>Personaliza el primer paso del recorrido de bienvenida.</p>
      </header>
      {error ? <div role="alert">No pudimos leer la configuración. <a className="underline" href="/admin/settings">Reintentar</a></div>
        : <SettingsClient initial={data?.value ?? DEFAULT_WELCOME_MESSAGE} />}
      <p className="text-sm leading-relaxed text-muted-foreground">
        Ajusta los puntos de experiencia en cada <Link className="underline" href="/admin/content/lessons">lección</Link> y <Link className="underline" href="/admin/content/quizzes">cuestionario</Link>.
      </p>
    </div>
  )
}
