import { Metadata } from "next"
import { requireContentAccess } from "@/lib/guards"
import Link from "next/link"
import { getBookingPreview, getUserMentorshipSessions } from "@/lib/services/mentorship"
import { PageHeader } from "@/components/layout/page-header"
import { MentorshipWorkspace, type MentorshipWorkspaceData } from "@/components/mentorship/mentorship-workspace"
import { getAccessTier } from "@/lib/data-access"
import { hasIncludedMentoring } from "@/lib/access"
import { createClient } from "@/lib/supabase/server"
import { ChevronDown, Sparkles } from "lucide-react"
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
              <article key={session.id} className="mitra-surface space-y-3 rounded-3xl p-6">
                <p className="font-display text-xl font-medium text-forest">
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
      {/* Cómo trabaja: el «qué pasa si reservo», que es la duda real. */}
      <section className="space-y-5 border-t border-hairline pt-8">
        <h2 className="font-display text-2xl font-medium text-forest">Cómo trabajamos</h2>
        <ol className="grid gap-6 sm:grid-cols-3 sm:gap-8">
          {MENTOR_PROFILE.approach.map((step, i) => (
            <li key={step.title} className="flex min-w-0 gap-4 sm:block">
              <span aria-hidden className="font-display text-3xl leading-none text-primary-strong">{i + 1}</span>
              <div className="sm:mt-3">
                <p className="font-semibold text-foreground">{step.title}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{step.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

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

      {/* El asistente acompaña a la mentoría, no compite con ella: se abre si hace falta. */}
      <details className="mitra-surface group rounded-3xl">
        <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 p-4 sm:px-6 [&::-webkit-details-marker]:hidden">
          <Sparkles className="size-5 shrink-0 text-primary-strong" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-foreground">¿Una duda antes de tu sesión?</span>
            <span className="block text-sm text-muted-foreground">Pregunta al asistente de Mitra.</span>
          </span>
          <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" aria-hidden />
        </summary>
        <div className="flex h-[min(560px,75dvh)] min-h-[420px] flex-col border-t border-hairline p-4 sm:p-6">
          <ChatPanel className="flex-1" />
        </div>
      </details>
    </div>
  )
}
