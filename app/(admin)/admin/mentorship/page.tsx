import { getBookingPreview } from "@/lib/services/mentorship"
import { formatPriceDisplay } from "@/lib/pricing"
import { AdminHeader } from "@/components/admin/page-header"
import { requireAdmin } from "@/lib/guards";
import { createClient } from "@/lib/supabase/server";
import {
  MentorshipWorkspace,
  type MentorshipWorkspaceData,
} from "@/components/mentorship/mentorship-workspace";
import { MentorSettings, type MentorConfig } from "./settings";
export default async function AdminMentorshipPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireAdmin();
  const db = await createClient();
  const [workspace, mentors, staff, preview, params] = await Promise.all([
    db.rpc("mentorship_workspace"),
    db
      .from("mentors")
      .select(
        "id,name,user_id,timezone,session_price,session_duration_minutes,is_active,mentor_availability(day_of_week,start_time,end_time,is_active),mentor_blocked_dates(blocked_date)",
      )
      .order("name"),
    db
      .from("profiles")
      .select("id,full_name")
      .in("role", ["admin", "mentor"])
      .order("full_name"),
    getBookingPreview().catch(() => null),
    searchParams,
  ]);
  if (workspace.error || mentors.error || staff.error)
    throw new Error("No se pudo cargar la gestión de mentorías");
  const available = new Map<string, string[]>()
  for (const slot of preview?.slots ?? []) {
    const day = new Date(slot.startsAt).toLocaleDateString("es-ES", {
      timeZone: preview?.mentor?.timezone, weekday: "long", day: "numeric", month: "short",
    })
    available.set(day, [...(available.get(day) ?? []), slot.label])
  }
  const active = preview?.mentor
  const responsible = staff.data?.find(person => person.id === active?.user_id)
  const next = preview?.slots[0]
  return (
    <div className="min-w-0 space-y-6">
      <AdminHeader title="Mentorías" description={active ? <>
        {responsible?.full_name ?? "Administración"} · {active.timezone}
        {next && ` · Próximo horario libre: ${new Date(next.startsAt).toLocaleString("es-ES", {
          timeZone: active.timezone, dateStyle: "medium", timeStyle: "short",
        })}`}
      </> : "Citas, solicitudes y horarios de las sesiones individuales."} />
      <MentorshipWorkspace admin data={workspace.data as MentorshipWorkspaceData}
        defaultTab={params.tab === "requests" || params.tab === "availability" ? params.tab : "calendar"}
        settings={<>
          <section className="ainara-panel space-y-3">
            <h2 className="font-display text-2xl font-medium text-forest">Lo que verá el alumnado</h2>
            {!preview ? <p role="alert">No se pudo comprobar el calendario. Actualiza la página.</p>
              : !active || !next ? <p className="text-muted-foreground">Sin horarios en los próximos 14 días. El botón «Solicitar sesión» permite enviar una consulta sin reservar ni pagar.</p>
              : <>
                <p className="text-muted-foreground">
                  {active.session_duration_minutes} min · {active.timezone} · Incluida en Acompañamiento.
                  {" "}{active.session_price ? `${formatPriceDisplay(active.session_price)} por sesión con acceso permanente.`
                    : "Sin precio de sesión, quienes tienen acceso permanente solo podrán solicitar una fecha."}
                </p>
                <details>
                  <summary className="cursor-pointer py-2 font-semibold text-forest">Ver horarios disponibles en los próximos 14 días</summary>
                  <dl className="grid gap-3 pt-2 sm:grid-cols-2">
                    {Array.from(available, ([day, hours]) => (
                      <div key={day} className="rounded-lg bg-secondary p-4 text-sm">
                        <dt className="font-semibold capitalize">{day}</dt>
                        <dd className="mt-1 tabular-nums">{hours.join(" · ")}</dd>
                      </div>
                    ))}
                  </dl>
                </details>
              </>}
          </section>
          <MentorSettings mentors={(mentors.data ?? []) as MentorConfig[]} staff={staff.data ?? []} />
        </>}
      />
    </div>
  )
}
