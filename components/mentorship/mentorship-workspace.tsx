"use client";
import { closeMentorship } from "@/app/(admin)/admin/mentorship/actions";
import Link from "next/link";
import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  updateMentorshipSession,
  updateMentorshipRequest,
} from "@/app/(platform)/mentorship/actions";

export interface MentorshipWorkspaceData {
  sessions: {
    id: string;
    user_id: string;
    scheduled_at: string;
    duration_minutes: number;
    status: string;
    timezone: string;
    meeting_link: string | null;
    notes: string | null;
    user_notes: string | null;
    full_name: string | null;
  }[];
  requests: {
    id: string;
    user_id: string;
    notes: string;
    status: string;
    created_at: string;
    full_name: string | null;
  }[];
}
const statusLabels: Record<string, string> = {
  pending: "Pendiente",
  confirmed: "Confirmada",
  completed: "Completada",
  cancelled: "Cancelada",
  no_show: "No asistió",
  contacted: "En contacto",
  closed: "Cerrada",
};

function SessionEditor({
  session,
  admin,
}: {
  session: MentorshipWorkspaceData["sessions"][number];
  admin?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const [closure, setClosure] = useState("")
  const [reason, setReason] = useState("")
  return (
    <form
      className="min-w-0 space-y-3 rounded-xl border border-hairline bg-card p-5 sm:p-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (closure || pending) return;
        const form = new FormData(event.currentTarget);
        startTransition(async () => {
          try {
            const result = await updateMentorshipSession({
              id: session.id,
              meetingLink: String(form.get("meetingLink") ?? ""),
              notes: String(form.get("notes") ?? ""),
              completed: form.get("completed") === "on",
            });
            if (result.error) toast.error(result.error);
            else {
              toast.success("Sesión actualizada");
              router.refresh();
            }
          } catch {
            toast.error("No se pudo conectar. Vuelve a intentarlo.");
          }
        });
      }}
    >
      <div className="flex flex-wrap justify-between gap-2">
        <h3 className="break-words font-display text-xl font-medium text-forest">{session.full_name ?? "Participante"}</h3>
        <span className="text-xs text-muted-foreground">
          {statusLabels[session.status] ?? session.status}
        </span>
      </div>
      <p className="text-sm text-muted-foreground">
        {new Date(session.scheduled_at).toLocaleString("es-ES", {
          timeZone: session.timezone,
          dateStyle: "medium",
          timeStyle: "short",
        })}{" "}
        · {session.timezone} · {session.duration_minutes} min
      </p>
      {session.user_notes && (
        <p className="whitespace-pre-wrap break-words rounded-lg bg-[#FFF6DF] p-4 text-sm">
          {session.user_notes}
        </p>
      )}
      <div className="grid gap-1.5">
        <Label htmlFor={`meeting-${session.id}`}>Enlace de videollamada</Label>
        <Input
          id={`meeting-${session.id}`}
          name="meetingLink"
          type="url"
          placeholder="https://…"
          maxLength={2048}
          defaultValue={session.meeting_link ?? ""}
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`notes-${session.id}`}>Notas privadas del equipo</Label>
        <Textarea
          id={`notes-${session.id}`}
          name="notes"
          rows={2}
          maxLength={4000}
          defaultValue={session.notes ?? ""}
        />
      </div>
      {session.status === "confirmed" &&
        new Date(session.scheduled_at).getTime() <= Date.now() && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="completed" /> Marcar como completada
          </label>
        )}
      {admin && ["pending", "confirmed"].includes(session.status) && (
        <div className="space-y-2 border-t border-hairline pt-3">
          <p className="text-xs text-muted-foreground">
            La cancelación libera el horario. Si hubo un cobro, gestiona el
            reembolso desde Stripe.
          </p>
          <div className="flex flex-wrap gap-2">
            {[
              "cancelled",
              ...(session.status === "confirmed" &&
              new Date(session.scheduled_at).getTime() < Date.now()
                ? ["no_show"]
                : []),
            ].map((status) => (
              <Button
                key={status}
                type="button"
                size="sm"
                variant="outline"
                disabled={pending}
                onClick={() => { setClosure(status); setReason("") }}
              >
                {status === "cancelled"
                  ? "Cancelar sesión"
                  : "Registrar ausencia"}
              </Button>
            ))}
          </div>
          {!!closure && (
            <div className="space-y-3 rounded-lg bg-warning-soft p-4">
              <Label htmlFor={`closure-${session.id}`}>
                {closure === "cancelled" ? "Motivo de cancelación para el alumno" : "Motivo de la ausencia"}
              </Label>
              <Textarea id={`closure-${session.id}`} maxLength={1000} value={reason}
                onChange={event => setReason(event.target.value)} />
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="destructive" className="h-auto min-h-11 whitespace-normal"
                  disabled={pending || reason.trim().length < 3}
                  onClick={() => startTransition(async () => {
                    try {
                      const result = await closeMentorship(session.id, closure, reason)
                      if (result.error) return void toast.error(result.error)
                      setClosure("")
                      toast.success("Estado actualizado")
                      router.refresh()
                    } catch {
                      toast.error("No se pudo actualizar la cita.")
                    }
                  })}>
                  {closure === "cancelled" ? "Confirmar cancelación" : "Confirmar ausencia"}
                </Button>
                <Button type="button" variant="outline" disabled={pending} onClick={() => setClosure("")}>
                  Volver
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
      <Button type="submit" disabled={pending || !!closure} className="min-h-11">
        {pending ? "Guardando…" : "Guardar sesión"}
      </Button>
    </form>
  );
}
function RequestEditor({
  request,
}: {
  request: MentorshipWorkspaceData["requests"][number];
}) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  return (
    <article className="min-w-0 space-y-3 rounded-xl border border-hairline bg-card p-5 sm:p-6">
      <div className="flex flex-wrap justify-between gap-2">
        <h3 className="font-display text-xl font-medium text-forest">{request.full_name ?? "Participante"}</h3>
        <span className="text-xs text-muted-foreground">
          {statusLabels[request.status]}
        </span>
      </div>
      <p className="whitespace-pre-wrap break-words text-sm">{request.notes}</p>
      <Link
        href={`/u/${request.user_id}`}
        className="inline-block text-sm text-primary-strong underline"
      >
        Ver perfil y contactar
      </Link>
      <label className="grid gap-1.5 text-sm">
        Estado de la solicitud
        <select
          value={request.status}
          disabled={pending}
          className="min-h-11 rounded-lg border border-input bg-card px-3"
          onChange={(event) => {
            const status = event.target.value;
            startTransition(async () => {
              try {
                const result = await updateMentorshipRequest(
                  request.id,
                  status,
                );
                if (result.error) toast.error(result.error);
                else {
                  toast.success("Solicitud actualizada");
                  router.refresh();
                }
              } catch {
                toast.error("No se pudo conectar.");
              }
            });
          }}
        >
          <option value="pending">Pendiente</option>
          <option value="contacted">En contacto</option>
          <option value="closed">Cerrada</option>
        </select>
      </label>
    </article>
  );
}
export function MentorshipWorkspace({
  data, admin = false, settings, defaultTab = "calendar",
}: {
  data: MentorshipWorkspaceData
  admin?: boolean
  settings?: ReactNode
  defaultTab?: "calendar" | "requests" | "availability"
}) {
  const now = new Date()
  const pending = data.requests.filter(item => item.status === "pending")
  const groups = {
    today: [] as MentorshipWorkspaceData["sessions"],
    upcoming: [] as MentorshipWorkspaceData["sessions"],
    archive: [] as MentorshipWorkspaceData["sessions"],
  }
  for (const session of data.sessions) {
    const at = new Date(session.scheduled_at)
    const day = new Intl.DateTimeFormat("es-ES", { timeZone: session.timezone })
    if (day.format(now) === day.format(at)) groups.today.push(session)
    else if (at > now && ["pending", "confirmed"].includes(session.status)) groups.upcoming.push(session)
    else groups.archive.push(session)
  }
  const renderSessions = (sessions: MentorshipWorkspaceData["sessions"]) => (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      {sessions.map(session => <SessionEditor key={session.id} session={session} admin={admin} />)}
    </div>
  )
  return (
    <section className="min-w-0 space-y-4">
      {!admin && <h2 className="font-display text-2xl font-medium text-forest">Tu agenda de mentoría</h2>}
      <Tabs defaultValue={defaultTab} className="space-y-5">
        <TabsList aria-label="Gestión de mentorías">
          <TabsTrigger className="min-h-11" value="calendar">Hoy · {groups.today.length}</TabsTrigger>
          <TabsTrigger className="min-h-11" value="requests">Solicitudes · {pending.length}</TabsTrigger>
          {settings && <TabsTrigger className="min-h-11" value="availability">Disponibilidad</TabsTrigger>}
        </TabsList>
        <TabsContent value="calendar" forceMount className="space-y-5 data-[state=inactive]:hidden">
          <h3 className="font-display text-2xl font-medium text-forest">Hoy</h3>
          {groups.today.length ? renderSessions(groups.today.reverse())
            : <p className="text-muted-foreground">No hay encuentros para hoy.</p>}
          <h3 className="font-display text-2xl font-medium text-forest">Próximas citas</h3>
          {groups.upcoming.length ? renderSessions(groups.upcoming.reverse())
            : <p className="text-muted-foreground">No hay citas futuras asignadas.</p>}
          {groups.archive.length > 0 && (
            <details className="space-y-3">
              <summary className="cursor-pointer py-3 font-semibold">Historial de sesiones</summary>
              {renderSessions(groups.archive)}
            </details>
          )}
        </TabsContent>
        <TabsContent value="requests" className="space-y-4">
          <h3 className="font-display text-2xl font-medium text-forest">Solicitudes</h3>
          {data.requests.length ? (
            <div className="grid items-start gap-4 lg:grid-cols-2">
              {[...pending, ...data.requests.filter(item => item.status !== "pending")].map(request =>
                <RequestEditor key={request.id} request={request} />
              )}
            </div>
          ) : <p className="text-muted-foreground">Todavía no hay solicitudes asignadas.</p>}
        </TabsContent>
        {settings && (
          <TabsContent value="availability" forceMount className="space-y-5 data-[state=inactive]:hidden">
            {settings}
          </TabsContent>
        )}
      </Tabs>
    </section>
  )
}
