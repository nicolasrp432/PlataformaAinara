import { Metadata } from "next"
import { requireContentAccess } from "@/lib/guards"
import Link from "next/link"
import { getBookingPreview, getUserMentorshipSessions } from "@/lib/services/mentorship"
import { PageHeader } from "@/components/layout/page-header"
import { MentorshipWorkspace, type MentorshipWorkspaceData } from "@/components/mentorship/mentorship-workspace"
import { getAccessTier } from "@/lib/data-access"
import { hasIncludedMentoring } from "@/lib/access"
import { createClient } from "@/lib/supabase/server"
import { Card } from "@/components/ui/card"
import { Sparkles } from "lucide-react"
import { MentorHero } from "@/components/mentorship/mentor-hero"
import { ChatPanel } from "@/components/ai/chat-panel"
import { SINGLE_SESSION_PRICE } from "@/lib/pricing"
import { MENTOR_PROFILE } from "@/lib/mentor"

export const metadata: Metadata = {
  title: "Mentoría",
  description:
    "Sesiones 1 a 1 con Ainara para avanzar en lo que te importa, con un plan que cabe en tu vida.",
}

export default async function MentorshipPage({ searchParams }: {
  searchParams: Promise<{ checkout?: string }>
}) {
  const user = await requireContentAccess("/mentorship")
  const tier = await getAccessTier(user.id)
  const includedInMembership = hasIncludedMentoring(tier)
  const supabase = await createClient()
  const [preview, sessions, workspace, requests, params] = await Promise.all([
    getBookingPreview().catch(() => null),
    getUserMentorshipSessions(user.id, true).catch(() => null),
    tier === "staff"
      ? supabase.rpc("mentorship_workspace")
      : Promise.resolve({ data: null, error: null }),
    supabase
      .from("mentorship_requests")
      .select("id,notes,status,created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5),
    searchParams,
  ])

  const dbMentor = preview?.mentor
  const mentor = {
    id: dbMentor?.id ?? "default-mentor",
    name: MENTOR_PROFILE.name,
    full_name: MENTOR_PROFILE.name,
    session_price: dbMentor?.session_price ?? SINGLE_SESSION_PRICE,
    session_duration_minutes: dbMentor?.session_duration_minutes ?? 60,
    timezone: dbMentor?.timezone ?? "Europe/Madrid",
  }

  const now = Date.now()
  const upcoming = (sessions ?? []).filter(
    (session) =>
      new Date(session.scheduled_at).getTime() + session.duration_minutes * 60_000 > now &&
      (session.status === "confirmed" ||
        (session.status === "pending" &&
          session.hold_expires_at &&
          new Date(session.hold_expires_at).getTime() > now))
  ).reverse()

  return (
    <div className="relative mx-auto max-w-5xl space-y-8 pb-16 animation-fade-in">
      <PageHeader eyebrow="Acompañamiento personal" title={<>Mentoría <em>1 a 1.</em></>} />
      {tier === "staff" && (
        <section className="space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
          {workspace.error
            ? <p role="alert">No se pudo cargar la agenda del equipo. Vuelve a intentarlo.</p>
            : workspace.data && <MentorshipWorkspace data={workspace.data as MentorshipWorkspaceData} />}
        </section>
      )}
      {params.checkout === "canceled" && (
        <p role="status" className="rounded-xl bg-warning-soft p-4 text-sm text-warning-strong">
          Has salido del pago. Si el horario sigue retenido, quedará libre al vencer el plazo.
        </p>
      )}
      {params.checkout === "pending" && (
        <p role="status" className="rounded-xl bg-secondary p-4 text-sm">
          Consulta el estado de tu cita a continuación. Si el pago sigue pendiente, espera la confirmación antes de volver a reservar.
        </p>
      )}
      {(!preview || !sessions || requests.error) && (
        <p role="alert" className="rounded-xl bg-warning-soft p-4 text-sm text-warning-strong">
          No hemos podido comprobar toda tu agenda. Para evitar una reserva duplicada,{" "}
          <a className="font-semibold underline" href="/mentorship">vuelve a cargarla</a>.
        </p>
      )}
      {upcoming.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-2xl font-medium text-forest">Tus próximos encuentros</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {upcoming.map(session => (
              <article key={session.id} className="space-y-3 rounded-2xl border border-primary/30 bg-card p-5">
                <p className="font-semibold">
                  {new Date(session.scheduled_at).toLocaleString("es-ES", {
                    timeZone: session.timezone, dateStyle: "long", timeStyle: "short",
                  })}
                </p>
                <p className="text-sm text-muted-foreground">{session.timezone} · {session.duration_minutes} min</p>
                {session.status === "confirmed" ? (
                  <>
                    <p className="font-semibold text-success-strong">Cita confirmada</p>
                    {session.meeting_link?.startsWith("https://")
                      ? <a className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground" href={session.meeting_link} target="_blank" rel="noopener noreferrer">Abrir videollamada</a>
                      : <p className="text-sm text-muted-foreground">El equipo añadirá aquí el enlace del encuentro.</p>}
                  </>
                ) : (
                  <p className="text-sm text-warning-strong">
                    Pendiente de pago. Horario retenido hasta las{" "}
                    {new Date(session.hold_expires_at!).toLocaleTimeString("es-ES", {
                      timeZone: session.timezone, hour: "2-digit", minute: "2-digit",
                    })}. Se confirma al recibir el pago.
                  </p>
                )}
              </article>
            ))}
          </div>
          <Link href="/profile?tab=mentorship" className="text-sm text-primary-strong underline">Ver el historial de sesiones</Link>
        </section>
      )}
      {preview && sessions && !requests.error && (
        <MentorHero mentor={mentor} includedInMembership={includedInMembership}
          nextSlot={preview.slots[0]?.startsAt}
          requestPending={requests.data?.some(row => row.status === "pending")} />
      )}
      {!!requests.data?.length && (
        <section className="space-y-3">
          <h2 className="font-display text-2xl font-medium text-forest">Tus solicitudes</h2>
          {requests.data.map(request => (
            <article key={request.id} className="rounded-xl border border-border bg-card p-4">
              <p className="mb-2 text-sm font-medium">
                {({ pending: "Recibida · pendiente de revisión", contacted: "En coordinación", closed: "Cerrada" } as Record<string,string>)[request.status]}
              </p>
              <p className="break-words text-sm text-muted-foreground">{request.notes}</p>
            </article>
          ))}
        </section>
      )}

      {/* Cómo trabaja: el «qué pasa si reservo», que es la duda real. */}
      <section className="space-y-4">
        <h2 className="label-luxury">Cómo trabajamos</h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {MENTOR_PROFILE.approach.map((step, i) => (
            <li
              key={step.title}
              className="relative min-w-0 rounded-2xl border border-border/50 bg-card/40 p-5"
            >
              <span
                aria-hidden
                className="mb-3 flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 font-semibold text-primary-strong"
              >
                {i + 1}
              </span>
              <p className="text-sm font-semibold text-foreground">{step.title}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {step.description}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {/* Asistente IA */}
      <Card className="group relative flex h-[min(620px,80dvh)] min-h-[420px] flex-col overflow-hidden mitra-surface rounded-3xl p-4 shadow-none sm:min-h-[520px] sm:p-8">
        <div
          aria-hidden
          className="pointer-events-none absolute right-0 top-0 h-64 w-[min(16rem,100%)] rounded-full bg-primary/5 blur-[100px]"
        />
        <div className="flex shrink-0 items-center gap-3 border-b border-border/50 pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary-strong ring-1 ring-primary/20">
            <Sparkles className="h-5 w-5" aria-hidden />
          </div>
          <div className="min-w-0">
            <h3 className="text-lg font-bold text-foreground">Asistente IA Mitra</h3>
            <p className="text-xs text-muted-foreground">
              Resuelve dudas al momento mientras esperas tu sesión con {MENTOR_PROFILE.name}.
            </p>
          </div>
        </div>
        <div className="mt-4 flex min-h-0 flex-1 flex-col">
          <ChatPanel className="flex-1" />
        </div>
      </Card>
    </div>
  )
}
