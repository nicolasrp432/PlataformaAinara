import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, Lock, Pencil } from "lucide-react"
import { z } from "zod"
import { requireContentAccess } from "@/lib/guards"
import { createClient } from "@/lib/supabase/server"
import { getProfileComments } from "@/lib/services/messaging"
import { getUserProfile } from "@/lib/data-access"
import { getProfileActivity } from "@/lib/services/profile"
import { ProfileHero } from "@/components/profile/profile-hero"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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
            className="rounded-full border-transparent bg-forest-soft px-3 py-1.5 text-xs font-semibold text-forest"
          >
            Vista pública de tu perfil
          </Badge>
        )}
      </div>

      <ProfileHero
        name={displayName}
        avatarUrl={profile.avatar_url}
        detail={roleLabel}
        bio={
          bio ||
          (isSelf ? (
            <Link href="/profile?tab=info" className="font-semibold underline-offset-4 hover:underline">
              Añadir una breve presentación
            </Link>
          ) : null)
        }
        facts={[
          { label: "Nivel", value: profile.level ?? 1 },
          { label: "XP", value: (profile.xp ?? 0).toLocaleString("es-ES") },
        ]}
        actions={
          isSelf ? (
            <Button asChild variant="outline" className="min-h-11 rounded-full px-5">
              <Link href="/profile?tab=info">
                <Pencil className="size-4" aria-hidden /> Editar perfil
              </Link>
            </Button>
          ) : profile.allow_direct_messages ? (
            <SendMessageButton userId={userId} />
          ) : (
            <span className="inline-flex min-h-11 items-center gap-2 rounded-full bg-secondary px-4 text-sm text-muted-foreground">
              <Lock className="size-4" aria-hidden /> No acepta mensajes
            </span>
          )
        }
      />

      {/* Actividad y Muro en rejilla equilibrada en escritorio */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Reflexiones compartidas */}
        <section className="ainara-panel lg:col-span-7">
          <h2 className="font-display text-2xl font-medium text-forest">Reflexiones compartidas</h2>

          <div className="mt-2 divide-y divide-hairline">
            {sharedReflections.length > 0 ? (
              sharedReflections.map((reflection) => (
                <article
                  key={reflection.id}
                  className="py-5 last:pb-0"
                >
                  <p className="whitespace-pre-wrap break-words leading-relaxed text-forest">
                    {reflection.content}
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {new Date(reflection.created_at).toLocaleDateString("es-ES", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </p>
                </article>
              ))
            ) : (
              <p className="py-2 text-muted-foreground">
                Aún no ha compartido reflexiones públicas.
              </p>
            )}
          </div>
        </section>

        {/* Muro interactivo */}
        <section className="ainara-panel lg:col-span-5">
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
        <section className="ainara-panel">
          <h2 className="font-display text-2xl font-medium text-forest">Tu aprendizaje reciente</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {activity.recentLessons.map((lesson) => (
              <Link
                key={lesson.id}
                href={`/learn/${lesson.formation_slug}/${lesson.id}`}
                className="rounded-lg border border-hairline p-4 transition-colors hover:bg-secondary"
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
