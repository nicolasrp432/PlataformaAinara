import Link from "next/link"
import { notFound } from "next/navigation"
import {
  ArrowLeft,
  BookOpen,
  Lock,
  MessageCircle,
  Pencil,
  Sparkles,
  Star,
} from "lucide-react"
import { z } from "zod"
import { requireContentAccess } from "@/lib/guards"
import { createClient } from "@/lib/supabase/server"
import { getProfileComments } from "@/lib/services/messaging"
import { getUserProfile } from "@/lib/data-access"
import { getProfileActivity } from "@/lib/services/profile"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { getInitials } from "@/lib/utils"
import { ProfileWall } from "./profile-wall"
import { SendMessageButton } from "./send-message-button"

const ROLE_LABELS: Record<string, string> = {
  admin: "Administración",
  mentor: "Mentoría",
  student: "Explorador",
}

export default async function PublicProfilePage({
  params,
  searchParams,
}: {
  searchParams: Promise<{ thread?: string }>
  params: Promise<{ userId: string }>
}) {
  const thread = z.string().uuid().safeParse((await searchParams).thread)
  const { userId } = await params
  if (!z.string().uuid().safeParse(userId).success) notFound()
  const current = await requireContentAccess(`/u/${userId}`)

  const client = await createClient()
  const { data: profile, error } = await client
    .from("member_profiles")
    .select(
      "id,full_name,avatar_url,role,level,xp,bio,profile_visibility,allow_direct_messages"
    )
    .eq("id", userId)
    .maybeSingle()

  if (error || !profile) notFound()

  const isSelf = current.id === userId
  if (profile.profile_visibility === "private" && !isSelf) notFound()

  const [wall, reflections, activity, currentProfile] = await Promise.all([
    getProfileComments(userId),
    client
      .from("reflections")
      .select("id,content,created_at")
      .eq("user_id", userId)
      .eq("is_public", true)
      .is("parent_id", null)
      .is("lesson_id", null)
      .order("created_at", { ascending: false })
      .limit(6),
    isSelf ? getProfileActivity(userId) : Promise.resolve(null),
    getUserProfile(current.id),
  ])

  const displayName = profile.full_name?.trim() || "Miembro de Mitra"
  const roleLabel = ROLE_LABELS[profile.role ?? "student"] ?? "Explorador"
  const bio = profile.bio?.trim() || ""
  const sharedReflections = reflections.data ?? []

  return (
    <div className="mx-auto max-w-5xl space-y-4 pb-8 [overflow-wrap:anywhere] sm:space-y-6">
      {/* Navegación contextual ligera */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 min-h-11 gap-1.5 rounded-xl px-3 text-muted-foreground hover:text-foreground"
          asChild
        >
          <Link href={thread.success ? `/messages/${thread.data}` : "/taberna"}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{thread.success ? "Volver al chat" : "Comunidad"}</span>
          </Link>
        </Button>

        {isSelf && (
          <Badge
            variant="outline"
            className="rounded-full border-primary/35 bg-primary/10 px-3 py-1 text-xs font-medium text-primary-strong"
          >
            Vista pública de tu perfil
          </Badge>
        )}
      </div>

      {/* Tarjeta principal de identidad y acción directa */}
      <section className="overflow-hidden rounded-2xl bg-[#e1efe4] text-[#193f38] sm:rounded-3xl">
        <div className="p-4 sm:p-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            {/* Avatar + Identidad + Métricas en una línea */}
            <div className="flex min-w-0 items-center gap-4 sm:gap-5">
              <Avatar className="h-16 w-16 shrink-0 border-4 border-background ring-2 ring-primary/35 sm:h-22 sm:w-22">
                <AvatarImage src={profile.avatar_url ?? undefined} alt={displayName} />
                <AvatarFallback className="bg-primary/15 text-xl font-semibold text-primary-strong">
                  {getInitials(displayName)}
                </AvatarFallback>
              </Avatar>

              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant="secondary"
                    className="rounded-full border-0 bg-primary/20 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-primary-strong"
                  >
                    {roleLabel}
                  </Badge>
                </div>

                <h1 className="font-display text-2xl font-medium tracking-tight text-foreground sm:text-3xl break-words">
                  {displayName}
                </h1>

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border/35 bg-secondary/80 px-3 py-1 text-xs font-semibold text-foreground">
                    <Sparkles className="h-3.5 w-3.5 text-primary-strong" aria-hidden="true" />
                    Nivel {profile.level ?? 1}
                  </span>
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border/35 bg-secondary/80 px-3 py-1 text-xs font-semibold text-foreground">
                    <Star className="h-3.5 w-3.5 fill-primary/40 text-primary-strong" aria-hidden="true" />
                    {(profile.xp ?? 0).toLocaleString("es-ES")} XP
                  </span>
                </div>
              </div>
            </div>

            {/* Acción principal alineada limpiamente */}
            <div className="w-full shrink-0 sm:w-auto">
              {isSelf ? (
                <Button
                  asChild
                  variant="outline"
                  className="min-h-11 w-full gap-2 rounded-full border-border/50 px-5 text-sm font-semibold sm:w-auto"
                >
                  <Link href="/profile">
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                    Editar perfil
                  </Link>
                </Button>
              ) : profile.allow_direct_messages ? (
                <SendMessageButton userId={userId} />
              ) : (
                <span className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-border/40 bg-secondary px-4 text-xs font-medium text-muted-foreground sm:w-auto">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  Mensajes desactivados
                </span>
              )}
            </div>
          </div>

          {/* Bio solo si existe (o atajo sutil si es el propio usuario) */}
          {bio ? (
            <p className="mt-5 border-t border-border/30 pt-5 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
              {bio}
            </p>
          ) : isSelf ? (
            <div className="mt-5 border-t border-border/30 pt-4">
              <Link
                href="/profile"
                className="text-xs font-medium text-primary-strong hover:underline"
              >
                + Añadir una breve presentación en tu perfil
              </Link>
            </div>
          ) : null}
        </div>
      </section>

      {/* Actividad y Muro en rejilla equilibrada en escritorio */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Reflexiones compartidas */}
        <section className="rounded-2xl border border-[#dee5da] bg-card p-4 shadow-sm sm:rounded-3xl sm:p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageCircle className="h-4 w-4 text-primary-strong" aria-hidden="true" />
              <h2 className="font-display text-xl font-medium text-foreground">
                Reflexiones compartidas
              </h2>
            </div>
            <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold tabular-nums text-muted-foreground">
              {sharedReflections.length}
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {sharedReflections.length > 0 ? (
              sharedReflections.map((reflection) => (
                <article
                  key={reflection.id}
                  className="rounded-2xl border border-border/30 bg-secondary/45 p-4 transition-colors hover:border-primary/35"
                >
                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground/90">
                    {reflection.content}
                  </p>
                  <p className="mt-2.5 text-xs font-medium text-muted-foreground">
                    {new Date(reflection.created_at).toLocaleDateString("es-ES", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </p>
                </article>
              ))
            ) : (
              <p className="rounded-2xl border border-dashed border-border/40 bg-secondary/30 py-8 text-center text-xs text-muted-foreground">
                Aún no ha compartido reflexiones públicas.
              </p>
            )}
          </div>
        </section>

        {/* Muro interactivo */}
        <section className="rounded-2xl border border-[#dee5da] bg-card p-4 shadow-sm sm:rounded-3xl sm:p-6 lg:col-span-5">
          <ProfileWall
            profileId={userId}
            currentUserId={current.id}
            currentUser={{
              full_name:
                currentProfile?.full_name ||
                current.user_metadata?.full_name ||
                "Miembro",
              avatar_url:
                currentProfile?.avatar_url ||
                (current.user_metadata?.avatar_url as string | null) ||
                null,
            }}
            initialComments={wall.map((comment) => {
              const raw = comment.profiles
              return {
                id: comment.id as string,
                content: comment.content as string,
                created_at: comment.created_at as string,
                author_id: comment.author_id as string,
                profiles: (Array.isArray(raw) ? raw[0] : raw) as {
                  id: string
                  full_name: string
                  avatar_url: string | null
                } | null,
              }
            })}
          />
        </section>
      </div>

      {/* Solo visible para el propio usuario si tiene lecciones recientes */}
      {activity && activity.recentLessons.length > 0 && (
        <section className="rounded-2xl border border-[#dee5da] bg-card p-4 shadow-sm sm:rounded-3xl sm:p-6">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-primary-strong" aria-hidden="true" />
            <h2 className="font-display text-xl font-medium text-foreground">
              Tu aprendizaje reciente
            </h2>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {activity.recentLessons.map((lesson) => (
              <Link
                key={lesson.id}
                href={`/learn/${lesson.formation_slug}/${lesson.id}`}
                className="rounded-2xl border border-border/30 bg-secondary/45 p-4 transition-colors hover:border-primary/45 hover:bg-primary/5"
              >
                <p className="truncate text-sm font-semibold text-foreground">
                  {lesson.title}
                </p>
                <p className="mt-1 truncate text-xs text-muted-foreground">
                  {lesson.formation_title}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
