import { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthUser, getUserProfile, getQuestData } from "@/lib/data-access";
import { Suspense } from "react";
import { hasFullAccess, resolveAccessTier } from "@/lib/access";
import { ChartPanel } from "@/components/profile/chart-panel";
import { ProfileForm } from "./profile-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import {
  Compass,
  UserRound,
  Orbit,
  BookOpen,
  MessageSquare,
  Award,
  CalendarDays,
  Settings,
  CreditCard,
  ArrowRight,
  CheckCircle2,
  Activity,
  Sprout,
  Star,
  Clock,
  Inbox,
} from "lucide-react";
import { computeAchievements } from "@/lib/achievements";
import { AchievementPill } from "@/components/achievements/achievement-badge";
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
  { id: "info", label: "Mis datos", icon: UserRound },
  { id: "subscription", label: "Mi acceso", icon: CreditCard },
  { id: "activity", label: "Actividad", icon: Activity },
  { id: "mentorship", label: "Sesiones", icon: CalendarDays },
  { id: "messages", label: "Mensajes", icon: MessageSquare },
  { id: "chart", label: "Carta natal", icon: Orbit },
];

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const [user, params] = await Promise.all([getAuthUser(), searchParams]);
  if (!user) redirect("/login");
  const profile = await getUserProfile(user.id);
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
    streak: profile?.streak_days || 0,
    birth_date: profile?.birth_date || null,
    birth_time: profile?.birth_time || null,
    birth_city: profile?.birth_city || null,
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4 pb-8 sm:space-y-5 [overflow-wrap:anywhere]">
      <header className="grid gap-4 rounded-2xl bg-[#e1efe4] p-4 text-[#193f38] sm:rounded-3xl sm:p-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <Avatar className="size-14 shrink-0 border-2 border-white bg-card sm:size-16">
            <AvatarImage alt="" src={userData.avatarUrl || undefined} />
            <AvatarFallback className="bg-[#193f38] font-semibold text-white">
              {getInitials(userData.full_name)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-widest">Mi perfil</p>
            <h1 className="font-display text-2xl leading-tight sm:text-3xl">{userData.full_name}</h1>
            <p className="text-sm text-[#416857]">{userData.email}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild className="min-h-11 rounded-full bg-[#193f38] px-3 text-white hover:bg-[#26574d]">
            <Link href="/mi-mapa"><Compass size={16} aria-hidden /> Mi mapa</Link>
          </Button>
          <Button asChild variant="outline" className="min-h-11 rounded-full border-transparent bg-card px-3">
            <Link href="/profile/settings">
              <Settings size={16} aria-hidden /> <span>Ajustes<span className="sr-only sm:not-sr-only"> y privacidad</span></span>
            </Link>
          </Button>
        </div>
        <dl className="grid grid-cols-3 gap-1 border-t border-[#193f38]/15 pt-3 text-center tabular-nums lg:col-span-2">
          {[
            { label: "Nivel", value: userData.level, Icon: Sprout },
            { label: "XP", value: userData.xp.toLocaleString("es-ES"), Icon: Star },
            { label: "Racha", value: `${userData.streak} ${userData.streak === 1 ? "día" : "días"}`, Icon: CalendarDays },
          ].map(({ label, value, Icon }) => (
            <div key={label} className="border-[#193f38]/15 not-last:border-r">
              <dt className="inline-flex items-center gap-1 text-xs font-medium text-[#416857]">
                <Icon size={14} aria-hidden />{label}
              </dt>
              <dd className="font-bold">{value}</dd>
            </div>
          ))}
        </dl>
      </header>
      <nav
        aria-label="Secciones de mi perfil"
        className="grid grid-cols-3 gap-1 rounded-2xl bg-card p-1.5 shadow-sm lg:grid-cols-6"
      >
        {tabs.map(({ id, label, icon: Icon }) => (
          <Link
            key={id}
            prefetch={false}
            scroll={false}
            href={`/profile?tab=${id}`}
            aria-current={active.id === id ? "page" : undefined}
            className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl p-1 text-center text-xs font-medium text-[#193f38] hover:bg-[#edf5eb] aria-[current=page]:bg-[#193f38] aria-[current=page]:text-white sm:text-sm"
          >
            <Icon size={17} aria-hidden />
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
  const allAchievements = computeAchievements(questData);
  const unlockedAchievements = allAchievements.filter((a) => a.unlocked);

  return (
    <section className="space-y-5">
      <Card className="border-[#dee5da] bg-card">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg font-medium">
            <Award className="w-5 h-5 text-primary" /> Insignias
            <Badge
              variant="outline"
              className="ml-auto text-xs font-normal border-primary/20 text-primary"
            >
              {unlockedAchievements.length}/{allAchievements.length}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {allAchievements.map((ach) => (
              <AchievementPill key={ach.id} achievement={ach} />
            ))}
          </div>
        </CardContent>
      </Card>

      {userCertificates && userCertificates.length > 0 && (
        <div className="space-y-4 pt-4">
          <h3 className="text-lg font-medium text-foreground flex items-center gap-2">
            <Award className="w-5 h-5 text-primary" /> Tus Certificados
          </h3>
          <div className="grid gap-6 sm:grid-cols-2">
            {(userCertificates as unknown as DbUserCertificate[]).map((cert) => (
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
        </div>
      )}
      <Card className="border-[#dee5da] bg-card">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-primary" /> Últimas lecciones completadas
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {activity.recentLessons.length === 0 ? (
            <div className="space-y-1 py-2 text-center text-sm text-muted-foreground">
              <p>Aún no has completado lecciones.</p>
              <Link href="/library#cursos" className="inline-flex min-h-11 items-center gap-2 font-semibold text-[#193f38] hover:underline">
                Explorar cursos <ArrowRight size={16} aria-hidden />
              </Link>
            </div>
          ) : (
            activity.recentLessons.map((l) => (
              <Link
                key={l.id}
                href={`/learn/${l.formation_slug}/${l.id}`}
                className="flex items-center justify-between gap-3 p-3 rounded-lg border border-border/30 hover:border-primary/30 hover:bg-primary/5 transition-colors group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <CheckCircle2 className="w-5 h-5 text-success shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate group-hover:text-primary">
                      {l.title}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">{l.formation_title}</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-muted-foreground shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
              </Link>
            ))
          )}
        </CardContent>
      </Card>

      <Card className="border-[#dee5da] bg-card">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-primary" /> Tus reflexiones recientes
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {activity.recentReflections.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">
              Aún no has publicado reflexiones.
            </p>
          ) : (
            activity.recentReflections.map((r) => (
              <div key={r.id} className="p-3 rounded-lg border border-border/30 bg-background/40">
                <p className="text-sm text-foreground line-clamp-2">{r.content}</p>
                {r.lesson_title && (
                  <p className="text-xs text-muted-foreground mt-2">
                    En: <span className="text-foreground">{r.lesson_title}</span>
                  </p>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </section>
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
      <h2 className="font-display text-2xl">Tus sesiones</h2>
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
            className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-card p-5"
          >
            <div className="space-y-2">
              <Badge variant="outline">
                {expired ? "Reserva caducada" : (labels[session.status] ?? session.status)}
              </Badge>
              <h3 className="font-medium">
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
      <Button asChild>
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
      className: "bg-blue-500/15 text-blue-700 border-blue-300/40",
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
            <h2 className="font-semibold">Acceso de por vida</h2>
            <p className="text-sm text-muted-foreground">
              Pago único, sin renovaciones. Lo conservas al cancelar el acompañamiento mensual.
            </p>
          </div>
        )}
        {!lifetime && !member && !staff && (
          <p>Acceso gratuito a la primera clase de cada curso y a tu espacio personal.</p>
        )}
        <div className="space-y-3 border-t pt-4">
          <h2 className="font-semibold">Acompañamiento mensual</h2>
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
        <Button asChild className="min-h-11">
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
    <section className="space-y-4">
      <Button asChild variant="outline">
        <Link href="/messages">
          Abrir mensajes <ArrowRight size={16} aria-hidden />
        </Link>
      </Button>
      <Card className="border-[#dee5da] bg-card">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-primary" /> Tus conversaciones
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          {conversations.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-12 text-muted-foreground">
              <Inbox className="h-10 w-10 opacity-30" />
              <p className="text-sm font-medium">No tienes conversaciones todavía.</p>
              <p className="text-xs opacity-70">
                Visita el perfil público de otro usuario para iniciar un chat.
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              {conversations.map((conv: Conversation) => (
                <Link
                  key={conv.conversationId}
                  href={`/messages/${conv.conversationId}`}
                  className="flex items-center gap-3 p-3 rounded-xl hover:bg-muted/50 transition-colors border border-transparent hover:border-border/50"
                >
                  <Avatar className="h-10 w-10 shrink-0 ring-1 ring-primary/10">
                    <AvatarImage src={conv.otherUser?.avatar_url ?? undefined} />
                    <AvatarFallback className="text-xs font-semibold bg-primary/10 text-primary">
                      {getInitials(conv.otherUser?.full_name ?? "?")}
                    </AvatarFallback>
                  </Avatar>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-sm font-semibold truncate text-foreground hover:text-primary transition-colors">
                        {conv.otherUser?.full_name ?? "Usuario"}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {conv.unreadCount > 0 && (
                          <Badge className="h-5 min-w-5 px-1 text-3xs font-bold rounded-full bg-primary text-primary-foreground">
                            {conv.unreadCount}
                          </Badge>
                        )}
                        {conv.lastMessageAt && (
                          <span className="text-3xs text-muted-foreground">
                            {formatRelative(conv.lastMessageAt)}
                          </span>
                        )}
                      </div>
                    </div>
                    {conv.lastMessage && (
                      <p className="text-xs text-muted-foreground truncate mt-0.5">
                        {conv.lastMessage.sender_id === userData.id ? "Tú: " : ""}
                        {conv.lastMessage.body}
                      </p>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
