import { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthUser, getUserProfile, getPracticeMonth, getQuestData } from "@/lib/data-access";
import { Suspense } from "react";
import { hasFullAccess, resolveAccessTier } from "@/lib/access";
import { ChartPanel } from "@/components/profile/chart-panel";
import { ProfileForm } from "./profile-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import { ArrowRight, Check, Clock, Settings } from "lucide-react";
import { computeAchievements } from "@/lib/achievements";
import { ProfileHero } from "@/components/profile/profile-hero";
import { AchievementCard } from "@/components/achievements/achievement-badge";
import { cn, getInitials } from "@/lib/utils";
import { getUserMentorshipSessions } from "@/lib/services/mentorship";
import { getProfileActivity } from "@/lib/services/profile";
import { createClient } from "@/lib/supabase/server";
import { CertificateCard } from "@/components/certificates/certificate-card";
import { listConversations } from "@/lib/services/messaging";

interface Conversation {
  conversationId: string;
  otherUser: {
    id: string;
    full_name: string;
    avatar_url: string | null;
  } | null;
  lastMessage: { body: string; created_at: string; sender_id: string } | null;
  unreadCount: number;
  lastMessageAt: string | null;
}

interface DbUserCertificate {
  id: string;
  certificate_number: string;
  issued_at: string;
  formations: { title: string } | null;
}

export const metadata: Metadata = {
  title: "Mi Perfil",
  description: "Gestiona tu información personal y visualiza tu evolución.",
};

function formatRelative(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Ahora";
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}

const tabs = [
  { id: "activity", label: "Resumen" },
  { id: "info", label: "Mis datos" },
  { id: "subscription", label: "Mi acceso" },
  { id: "mentorship", label: "Sesiones" },
  { id: "messages", label: "Mensajes" },
  { id: "chart", label: "Carta natal" },
];

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const [user, params] = await Promise.all([getAuthUser(), searchParams]);
  if (!user) redirect("/login");
  const [profile, practice] = await Promise.all([getUserProfile(user.id), getPracticeMonth(user.id)]);
  if (!profile) throw new Error("No se pudo consultar el perfil.");
  const active = tabs.find((tab) => tab.id === params.tab) ?? tabs[0];
  const tier = resolveAccessTier({
    role: profile.role,
    accessStatus: profile.access_status,
    hasLifetimeAccess: profile.has_lifetime_access,
  });
  const userData = {
    id: user.id,
    full_name: profile?.full_name || user.user_metadata?.full_name || "Usuario",
    email: user.email || "",
    avatarUrl: (profile ? profile.avatar_url : user.user_metadata?.avatar_url) ?? "",
    role: profile?.role || "student",
    level: profile?.level || 1,
    xp: profile?.xp ?? 0,
    birth_date: profile?.birth_date || null,
    birth_time: profile?.birth_time || null,
    birth_city: profile?.birth_city || null,
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-8 sm:space-y-6 [overflow-wrap:anywhere]">
      <ProfileHero
        name={userData.full_name}
        avatarUrl={userData.avatarUrl}
        detail={userData.email}
        bio={profile.bio?.trim() || null}
        facts={[
          { label: "Nivel", value: userData.level },
          { label: "XP", value: userData.xp.toLocaleString("es-ES") },
          ...(practice
            ? [{ label: `${practice.days === 1 ? "día" : "días"} de práctica este mes`, value: practice.days }]
            : []),
        ]}
        actions={
          <>
            <Button asChild variant="outline" className="min-h-11 rounded-full">
              <Link href={`/u/${user.id}`}>Ver perfil público</Link>
            </Button>
            <Button asChild variant="outline" className="min-h-11 rounded-full">
              <Link href="/profile/settings"><Settings size={16} aria-hidden /> Ajustes</Link>
            </Button>
          </>
        }
      />
      <nav
        aria-label="Secciones de mi perfil"
        className="scrollbar-hide -mx-4 flex gap-6 overflow-x-auto border-b border-hairline px-4 sm:mx-0 sm:px-0"
      >
        {tabs.map(({ id, label }) => (
          <Link
            key={id}
            prefetch={false}
            scroll={false}
            href={`/profile?tab=${id}`}
            aria-current={active.id === id ? "page" : undefined}
            className="flex min-h-12 shrink-0 items-center border-b-2 border-transparent font-medium text-muted-foreground transition-colors hover:text-forest aria-[current=page]:border-primary aria-[current=page]:text-forest"
          >
            {label}
          </Link>
        ))}
      </nav>
      <Suspense
        key={active.id}
        fallback={<div className="shimmer h-64 rounded-2xl" aria-label="Cargando sección" />}
      >
        {active.id === "info" && (
          <ProfileForm
            initialData={{
              id: userData.id,
              full_name: userData.full_name,
              avatar_url: userData.avatarUrl,
              birth_date: userData.birth_date,
              birth_time: userData.birth_time,
              birth_city: userData.birth_city,
              bio: profile?.bio ?? null,
            }}
          />
        )}
        {active.id === "chart" && <ChartPanel userData={userData} />}
        {active.id === "activity" && <ActivityPanel userData={userData} />}
        {active.id === "mentorship" && (
          <SessionsPanel userId={user.id} full={hasFullAccess(tier)} />
        )}
        {active.id === "messages" && <MessagesPanel userData={userData} />}
        {active.id === "subscription" && (
          <AccessPanel
            userId={user.id}
            lifetime={!!profile.has_lifetime_access}
            member={tier === "member"}
            staff={tier === "staff"}
          />
        )}
      </Suspense>
    </div>
  );
}

type Identity = { id: string; full_name: string };
async function ActivityPanel({ userData }: { userData: Identity }) {
  const db = await createClient();
  const [questData, activity, { data: userCertificates, error: certError }] = await Promise.all([
    getQuestData(userData.id, false),
    getProfileActivity(userData.id),
    db
      .from("certificates")
      .select("id, certificate_number, issued_at, formations(title)")
      .eq("user_id", userData.id)
      .order("issued_at", { ascending: false }),
  ]);
  if (certError) throw new Error("No pudimos consultar los certificados.")
  const achievements = computeAchievements(questData);
  const unlocked = achievements.filter((a) => a.unlocked);
  const next = achievements.find((a) => !a.unlocked);
  const certificates = (userCertificates ?? []) as unknown as DbUserCertificate[];
  const title = "font-display text-2xl font-medium text-forest";
  const more = "inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-forest underline-offset-4 hover:underline";

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="ainara-panel" aria-labelledby="profile-badges">
          <div className="mb-5 flex items-baseline justify-between gap-3">
            <h2 id="profile-badges" className={title}>Insignias</h2>
            <Link href="/quest" className={more}>{unlocked.length} de {achievements.length} <ArrowRight size={15} aria-hidden /></Link>
          </div>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-6 min-[420px]:grid-cols-3">
            {[...unlocked.slice(-5), ...(next ? [next] : [])].map((achievement) => (
              <li key={achievement.id}><AchievementCard achievement={achievement} /></li>
            ))}
          </ul>
        </section>
        <section className="ainara-panel" aria-labelledby="profile-lessons">
          <h2 id="profile-lessons" className={title}>Últimas clases</h2>
          {activity.recentLessons.length ? (
            <ul className="-mx-2 mt-3">
              {activity.recentLessons.map((l) => (
                <li key={l.id}>
                  <Link href={`/learn/${l.formation_slug}/${l.id}`} className="group flex min-h-16 items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-secondary">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#DDEFE0] text-success-strong"><Check size={18} strokeWidth={2.4} aria-hidden /></span>
                    <span className="min-w-0 flex-1">
                      <strong className="block font-semibold leading-snug text-forest">{l.title}</strong>
                      <span className="block text-sm text-muted-foreground">{l.formation_title}</span>
                    </span>
                    <ArrowRight size={16} aria-hidden className="shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-2 space-y-3 text-muted-foreground">
              <p>Aquí verás las clases que vayas terminando.</p>
              <Link href="/library#cursos" className={more}>Explorar cursos <ArrowRight size={15} aria-hidden /></Link>
            </div>
          )}
        </section>
      </div>

      {certificates.length > 0 && (
        <section aria-labelledby="profile-certificates" className="space-y-4">
          <h2 id="profile-certificates" className={title}>Certificados</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            {certificates.map((cert) => (
              <CertificateCard
                key={cert.id}
                id={cert.id}
                userName={userData.full_name}
                formationTitle={cert.formations?.title || "Formación"}
                issuedAt={cert.issued_at}
                certificateNumber={cert.certificate_number}
              />
            ))}
          </div>
        </section>
      )}

      <section className="ainara-panel" aria-labelledby="profile-reflections">
        <h2 id="profile-reflections" className={title}>Lo que has compartido</h2>
        {activity.recentReflections.length ? (
          <ul className="mt-2 divide-y divide-hairline">
            {activity.recentReflections.map((r) => (
              <li key={r.id} className="py-4 last:pb-0">
                <p className="line-clamp-3 leading-relaxed text-forest">{r.content}</p>
                {r.lesson_title && <p className="mt-1 text-sm text-muted-foreground">En {r.lesson_title}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-2 space-y-3 text-muted-foreground">
            <p>Todavía no has publicado en Círculos. Puedes leer sin participar.</p>
            <Link href="/taberna" className={more}>Ir a Círculos <ArrowRight size={15} aria-hidden /></Link>
          </div>
        )}
      </section>
    </div>
  );
}

async function SessionsPanel({ userId, full }: { userId: string; full: boolean }) {
  const mentorshipSessions = await getUserMentorshipSessions(userId);
  const labels: Record<string, string> = {
    confirmed: "Confirmada",
    pending: "Pago pendiente",
    completed: "Completada",
    cancelled: "Cancelada",
    no_show: "No asistida",
  };
  return (
    <section className="space-y-4">
      <h2 className="font-display text-2xl font-medium text-forest">Tus sesiones</h2>
      {!mentorshipSessions.length && (
        <p className="text-sm text-muted-foreground">
          {full
            ? "Aún no tienes mentorías reservadas."
            : "La reserva de mentoría requiere acceso completo."}
        </p>
      )}
      {mentorshipSessions.map((session) => {
        const date = new Date(session.scheduled_at);
        const expired =
          session.status === "pending" &&
          session.hold_expires_at &&
          new Date(session.hold_expires_at).getTime() <= Date.now();
        const canJoin =
          session.status === "confirmed" &&
          date.getTime() + session.duration_minutes * 60000 > Date.now();
        return (
          <article
            key={session.id}
            className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-hairline bg-card p-5 sm:p-6"
          >
            <div className="space-y-2">
              <Badge variant="outline">
                {expired ? "Reserva caducada" : (labels[session.status] ?? session.status)}
              </Badge>
              <h3 className="font-display text-xl font-medium text-forest">
                {date.toLocaleString("es-ES", {
                  timeZone: session.timezone,
                  dateStyle: "full",
                  timeStyle: "short",
                })}
              </h3>
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Clock size={16} aria-hidden />
                {session.duration_minutes} min · {session.timezone}
              </p>
              {session.user_notes && (
                <details className="text-sm">
                  <summary className="cursor-pointer">Mis notas</summary>
                  <p>{session.user_notes}</p>
                </details>
              )}
            </div>
            {canJoin &&
              (session.meeting_link?.startsWith("https://") ? (
                <Button asChild>
                  <a href={session.meeting_link} target="_blank" rel="noreferrer">
                    Entrar a la sala <ArrowRight size={16} aria-hidden />
                  </a>
                </Button>
              ) : (
                <p className="text-sm text-muted-foreground">Enlace de la sala pendiente</p>
              ))}
          </article>
        );
      })}
      <Button asChild className="min-h-11 rounded-full">
        <Link href={full ? "/mentorship" : "/billing?reason=access&from=%2Fmentorship"}>
          {full ? "Explorar mentoría" : "Ver opciones"} <ArrowRight size={16} aria-hidden />
        </Link>
      </Button>
    </section>
  );
}

async function AccessPanel({
  userId,
  lifetime,
  member,
  staff,
}: {
  userId: string;
  lifetime: boolean;
  member: boolean;
  staff: boolean;
}) {
  const db = await createClient();
  const { data: subscription, error } = await db
    .from("subscriptions")
    .select("status,current_period_end,cancel_at_period_end")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const subscriptionStatus = subscription?.status ?? "inactive";
  const subscriptionLabel: Record<string, { label: string; className: string }> = {
    active: {
      label: "Activa",
      className: "bg-success-soft text-success-strong border-success-border",
    },
    trialing: {
      label: "En prueba",
      className: "bg-forest-soft text-forest border-transparent",
    },
    past_due: {
      label: "Pago pendiente",
      className: "bg-warning-soft text-warning-strong border-warning-border",
    },
    canceled: {
      label: "Cancelada",
      className: "bg-danger-soft text-danger-strong border-danger-border",
    },
    paused: { label: "En pausa", className: "bg-muted text-muted-foreground" },
    incomplete: { label: "Pago incompleto", className: "bg-warning-soft text-warning-strong" },
    incomplete_expired: { label: "Pago caducado", className: "bg-muted text-muted-foreground" },
    unpaid: { label: "Pago pendiente", className: "bg-warning-soft text-warning-strong" },
    inactive: {
      label: "Sin suscripción",
      className: "bg-muted text-muted-foreground border-border/60",
    },
  };
  const subBadge = subscriptionLabel[subscriptionStatus] ?? subscriptionLabel.inactive;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display text-2xl">Tu acceso a Mitra</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {staff && <p>Acceso completo por tu rol en el equipo.</p>}
        {member && !error && !["active", "trialing"].includes(subscriptionStatus) && (
          <p>Tu cuenta incluye acompañamiento.</p>
        )}
        {lifetime && (
          <div>
            <h3 className="font-semibold text-forest">Acceso de por vida</h3>
            <p className="text-sm text-muted-foreground">
              Pago único, sin renovaciones. Lo conservas al cancelar el acompañamiento mensual.
            </p>
          </div>
        )}
        {!lifetime && !member && !staff && (
          <p>Acceso gratuito a la primera clase de cada curso y a tu espacio personal.</p>
        )}
        <div className="space-y-3 border-t pt-4">
          <h3 className="font-semibold text-forest">Acompañamiento mensual</h3>
          {error ? (
            <p>No se pudo consultar la suscripción. Revisa Facturación.</p>
          ) : (
            <Badge className={cn("border", subBadge.className)}>{subBadge.label}</Badge>
          )}
          {subscription?.current_period_end &&
            ["active", "trialing"].includes(subscription.status) && (
              <p className="text-sm">
                {subscription.cancel_at_period_end ? "Finaliza" : "Próxima renovación"} el{" "}
                {new Date(subscription.current_period_end).toLocaleDateString("es-ES", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </p>
            )}
        </div>
        <Button asChild className="min-h-11 rounded-full">
          <Link href="/billing">
            Ver facturación <ArrowRight size={16} aria-hidden />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}

async function MessagesPanel({ userData }: { userData: Identity }) {
  const conversations = await listConversations(userData.id);
  return (
    <section className="ainara-panel" aria-labelledby="profile-messages">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="profile-messages" className="font-display text-2xl font-medium text-forest">Tus conversaciones</h2>
        <Link href="/messages" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-forest underline-offset-4 hover:underline">
          Abrir mensajes <ArrowRight size={15} aria-hidden />
        </Link>
      </div>
      {conversations.length === 0 ? (
        <p className="mt-2 max-w-prose text-muted-foreground">
          Aún no tienes conversaciones. Puedes empezar una desde el perfil de otra persona, si acepta mensajes.
        </p>
      ) : (
        <ul className="-mx-2 mt-2">
          {conversations.map((conv: Conversation) => (
            <li key={conv.conversationId}>
              <Link href={`/messages/${conv.conversationId}`} className="flex items-center gap-3.5 rounded-lg px-2 py-3 transition-colors hover:bg-secondary">
                <Avatar className="size-12 shrink-0">
                  <AvatarImage alt="" src={conv.otherUser?.avatar_url ?? undefined} />
                  <AvatarFallback className="bg-forest-soft font-semibold text-forest">
                    {getInitials(conv.otherUser?.full_name ?? "?")}
                  </AvatarFallback>
                </Avatar>
                <span className="min-w-0 flex-1">
                  <strong className="block truncate font-semibold text-forest">{conv.otherUser?.full_name ?? "Usuario"}</strong>
                  {conv.lastMessage && (
                    <span className="block truncate text-sm text-muted-foreground">
                      {conv.lastMessage.sender_id === userData.id ? "Tú: " : ""}{conv.lastMessage.body}
                    </span>
                  )}
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1 text-xs text-muted-foreground">
                  {conv.lastMessageAt && formatRelative(conv.lastMessageAt)}
                  {conv.unreadCount > 0 && (
                    <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 font-semibold text-primary-foreground">
                      {conv.unreadCount}<span className="sr-only"> sin leer</span>
                    </span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
