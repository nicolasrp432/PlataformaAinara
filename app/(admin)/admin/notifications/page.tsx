import { AdminHeader } from "@/components/admin/page-header"
import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { NotificationsAdminClient } from "./notifications-client"
import { getNotificationCampaigns, getFormationsForAudience } from "./actions"

export const metadata = { title: "Notificaciones — Administración" }

export default async function AdminNotificationsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single()
  if (profile?.role !== "admin") redirect("/dashboard")

  const [campaigns, formations] = await Promise.all([
    getNotificationCampaigns(),
    getFormationsForAudience(),
  ])

  return (
    <div className="max-w-3xl space-y-6">
      <AdminHeader title="Notificaciones" description="Mensajes que llegan a la campana de avisos de un grupo o de toda la comunidad." />
      <NotificationsAdminClient campaigns={campaigns} formations={formations} />
    </div>
  )
}
