"use client"

import { useState, useEffect, useMemo, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { createReflection, readCommunityPage } from "./actions"
import { CircleSelector } from "./circle-selector"
import { isSkill, skills, type Skill } from "@/lib/practice"
import type { CircleExperience } from "@/lib/circle-experience"
import { circlePrompts, circleURL, SUPPORT_OPTIONS, type SupportKind } from "@/lib/community"
import { ReviewButton, SafetyButton, SupportLabel } from "./circle-controls"
import { ReflectionForm } from "./reflection-form"
import { ResonanceButton } from "./resonance-button"
import { Card, CardContent } from "@/components/ui/card"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { CircleHelp, Heart, Lightbulb, Loader2, MessageCircle, MessageSquare, Quote, Share2, Sparkles, Target, ChevronDown, ChevronUp } from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { startConversationAction } from "@/app/(platform)/messages/actions"
import type { ReflectionCategory } from "@/lib/reflection-categories"

type ReflectionAuthor = {
  id?: string
  full_name: string | null
  avatar_url: string | null
  role?: string | null
  allow_direct_messages?: boolean
}

type ReflectionReply = {
  id: string
  content: string
  created_at: string
  likes_count: number
  parent_id: string | null
  category: ReflectionCategory
  support_kind?: SupportKind | null
  skill?: Skill | null
  profiles: ReflectionAuthor | ReflectionAuthor[] | null
  lessons: null
}

type ReflectionItem = {
  id: string
  content: string
  created_at: string
  likes_count: number
  parent_id: string | null
  category: ReflectionCategory
  support_kind?: SupportKind | null
  skill?: Skill | null
  profiles: ReflectionAuthor | ReflectionAuthor[] | null
  lessons: { title: string } | null
  replies?: ReflectionReply[]
}

type OptimisticReflectionUpdate = ReflectionItem | { __revert: true }

type ReflectionInsertPayload = {
  lesson_id: string | null
  id: string
  user_id: string
  content: string
  created_at: string
  likes_count: number | null
  parent_id: string | null
  category: ReflectionCategory
  support_kind?: SupportKind | null
  skill?: Skill | null
}

function formatTimeAgo(dateStr: string) {
  const date = new Date(dateStr)
  const now = new Date()
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000)
  if (diffInSeconds < 60) return "Hace un momento"
  const diffInMinutes = Math.floor(diffInSeconds / 60)
  if (diffInMinutes < 60) return `Hace ${diffInMinutes}m`
  const diffInHours = Math.floor(diffInMinutes / 60)
  if (diffInHours < 24) return `Hace ${diffInHours}h`
  const diffInDays = Math.floor(diffInHours / 24)
  if (diffInDays < 30) return `Hace ${diffInDays}d`
  return date.toLocaleDateString("es-ES", { month: "short", day: "numeric" })
}

type Cursor = { id: string; created_at: string }

interface TabernaFeedProps {
  experience?: CircleExperience
  initialCursor: Cursor | null
  initialError?: string
  circlesReady: boolean
  skillsReady: boolean
  skill?: Skill
  initialFollows: Skill[] | null
  post?: string
  initialReflections: ReflectionItem[]
  currentUser: { id: string; full_name: string; avatarUrl: string | null }
}

const HASHTAG_REGEX = /(#[\wáéíóúÁÉÍÓÚñÑ]+)/g

type FeedFilter = {
  id: "all" | ReflectionCategory
  name: string
  singular: string
  icon: typeof Sparkles
  badgeClass: string
  activeClass: string
}

const FEED_FILTERS: FeedFilter[] = [
  {
    id: "all",
    name: "Todas",
    singular: "Todas",
    icon: Sparkles,
    badgeClass: "text-primary-strong bg-primary/12",
    activeClass: "border-primary/60 bg-primary/15 text-primary-strong",
  },
  {
    id: "reflection",
    name: "Reflexiones",
    singular: "Reflexión",
    icon: Lightbulb,
    badgeClass: "text-amber-800 bg-amber-500/12 dark:text-amber-300",
    activeClass: "border-amber-400/60 bg-amber-500/12 text-amber-800 dark:text-amber-300",
  },
  {
    id: "question",
    name: "Preguntas",
    singular: "Pregunta",
    icon: CircleHelp,
    badgeClass: "text-sky-800 bg-sky-500/12 dark:text-sky-300",
    activeClass: "border-sky-400/60 bg-sky-500/12 text-sky-800 dark:text-sky-300",
  },
  {
    id: "practice",
    name: "Prácticas",
    singular: "Práctica",
    icon: Target,
    badgeClass: "text-emerald-800 bg-emerald-500/12 dark:text-emerald-300",
    activeClass: "border-emerald-400/60 bg-emerald-500/12 text-emerald-800 dark:text-emerald-300",
  },
  {
    id: "gratitude",
    name: "Gratitud",
    singular: "Gratitud",
    icon: Heart,
    badgeClass: "text-rose-800 bg-rose-500/12 dark:text-rose-300",
    activeClass: "border-rose-400/60 bg-rose-500/12 text-rose-800 dark:text-rose-300",
  },
  {
    id: "testimonial",
    name: "Testimonios",
    singular: "Testimonio",
    icon: Quote,
    badgeClass: "text-violet-800 bg-violet-500/12 dark:text-violet-300",
    activeClass: "border-violet-400/60 bg-violet-500/12 text-violet-800 dark:text-violet-300",
  },
]

const CATEGORY_META = Object.fromEntries(
  FEED_FILTERS.filter((f): f is FeedFilter & { id: ReflectionCategory } => f.id !== "all").map((f) => [f.id, f])
) as Record<ReflectionCategory, FeedFilter>

export function TabernaFeed({ initialReflections, currentUser, initialCursor, initialError, circlesReady, skillsReady, skill, initialFollows, post, experience }: TabernaFeedProps) {
  const router = useRouter()
  const [reflections, setReflections] = useState<ReflectionItem[]>(
    initialReflections.map((r) => ({ ...r, replies: r.replies || [] }))
  )
  const [activeFilter, setActiveFilter] = useState<FeedFilter["id"]>(experience ? "practice" : "all")
  const [replyingTo, setReplyingTo] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [muted, setMuted] = useState<string[]>([])
  const [replyText, setReplyText] = useState("")
  const [isPendingReply, startReplyTransition] = useTransition()
  const [expandedThreads, setExpandedThreads] = useState<Record<string, boolean>>({})
  const [messagingUserId, setMessagingUserId] = useState<string | null>(null)

  const [cursor, setCursor] = useState<Cursor | null>(initialCursor)
  const [replyCursors, setReplyCursors] = useState<Record<string, Cursor | null>>({})
  const [loading, setLoading] = useState(false)
  const [pageError, setPageError] = useState(initialError)
  const [drafts, setDrafts] = useState<Record<string, string>>({})

  const loadPage = async (category: FeedFilter["id"], replace = false, parent?: string) => {
    if (loading) return
    setLoading(true)
    try {
      const result = await readCommunityPage({
        category: parent || category === "all" ? undefined : category, parent,
        weekStart: parent ? undefined : experience?.start,
        post: parent ? undefined : post,
        skill: parent ? undefined : skill,
        before: parent ? replyCursors[parent] ?? undefined : replace ? undefined : cursor ?? undefined,
      })
      if (!result.items) {
        if (parent) toast.error(result.error)
        else setPageError(result.error)
        return
      }
      const rows = result.items
      if (parent) {
        setReplyCursors(prev => ({ ...prev, [parent]: result.next }))
        setReflections(prev => prev.map(item => {
          if (item.id !== parent) return item
          const replies = new Map((item.replies ?? []).map(reply => [reply.id, reply]))
          for (const row of rows) replies.set(row.id, row)
          return { ...item, replies: [...replies.values()].sort((a,b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id)) }
        }))
        setExpandedThreads(prev => ({ ...prev, [parent]: true }))
      } else {
        setPageError(undefined)
        setCursor(result.next)
        setActiveFilter(category)
        setReflections(prev => {
          if (replace) return rows
          const ids = new Set(prev.map(row => row.id))
          return [...prev, ...rows.filter(row => !ids.has(row.id))]
        })
        if (replace) {
          setReplyCursors({})
          setExpandedThreads({})
          setReplyingTo(null)
        }
      }
    } catch {
      toast.error("No se pudo actualizar la comunidad. Vuelve a intentarlo.")
    } finally { setLoading(false) }
  }

  const handleOptimisticReflection = (reflection: OptimisticReflectionUpdate) => {
    setReflections(prev => {
      const confirmed = prev.filter(item => !item.id.startsWith("temp-"))
      if ("__revert" in reflection || confirmed.some(item => item.id === reflection.id)) return confirmed
      return [{ ...reflection, replies: [] }, ...confirmed]
    })
  }

  const mute = (authorId: string) => {
    setMuted(prev => [...prev, authorId])
    toast.success("Sus publicaciones y respuestas quedan ocultas en esta página.")
  }

  function guardCircleChange(event: React.MouseEvent<HTMLAnchorElement>) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return
    if (editing || Object.values(drafts).some(text => text.trim())) {
      if (!window.confirm("Al cambiar de círculo se perderán tus borradores sin publicar. ¿Continuar?")) event.preventDefault()
    }
  }

  const handleReply = (reflectionId: string) => {
    setReplyingTo(reflectionId)
    setReplyText(drafts[reflectionId] ?? "")
    setExpandedThreads(prev => ({ ...prev, [reflectionId]: true }))
  }

  const handleCancelReply = () => {
    setReplyingTo(null)
    setReplyText("")
  }

  const toggleThread = (reflectionId: string) => {
    if (!(reflectionId in replyCursors)) {
      void loadPage(activeFilter, false, reflectionId)
      return
    }
    setExpandedThreads(prev => ({ ...prev, [reflectionId]: !prev[reflectionId] }))
  }

  const handleDirectMessage = async (userId: string, authorName: string) => {
    setMessagingUserId(userId)
    toast.loading(`Abriendo conversación con ${authorName}...`, { id: "dm-start" })
    try {
      const res = await startConversationAction(userId)
      if (res?.error) {
        toast.error(res.error, { id: "dm-start" })
        setMessagingUserId(null)
      } else if (res?.conversationId) {
        toast.dismiss("dm-start")
        router.push(`/messages/${res.conversationId}`)
        router.refresh()
      }
    } catch {
      toast.error("No se pudo iniciar la conversación", { id: "dm-start" })
      setMessagingUserId(null)
    }
  }

  const handleShare = async (reflection: ReflectionItem) => {
    const url = new URL("/taberna", window.location.origin)
    url.searchParams.set("post", reflection.id)
    try {
      if (navigator.share) await navigator.share({ title: "Publicación de Comunidad · Mitra", url: url.href })
      else {
        await navigator.clipboard.writeText(url.href)
        toast.success("Enlace copiado. Solo podrán abrirlo los miembros con acceso.")
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) toast.error("No se pudo compartir el enlace.")
    }
  }

  const handleSubmitReply = (reflectionId: string) => {
    const content = replyText.trim()
    if (!content || isPendingReply) return
    const category = reflections.find(item => item.id === reflectionId)?.category ?? "reflection"
    const formData = new FormData()
    formData.set("owner", currentUser.id)
    formData.set("content", content)
    formData.set("parent_id", reflectionId)
    formData.set("audience", "community")
    formData.set("category", category)

    startReplyTransition(async () => {
      try {
        const result = await createReflection(formData)
        if (!result.inserted) { toast.error(result.error); return }
        const reply: ReflectionReply = {
          ...result.inserted, content, parent_id: reflectionId, category, likes_count: 0, lessons: null,
          profiles: { id: currentUser.id, full_name: currentUser.full_name, avatar_url: currentUser.avatarUrl },
        }
        setReflections(prev => prev.map(item => item.id !== reflectionId || item.replies?.some(row => row.id === reply.id)
          ? item : { ...item, replies: [...(item.replies ?? []), reply] }))
        setDrafts(prev => { const next = { ...prev }; delete next[reflectionId]; return next })
        handleCancelReply()
        toast.success("Respuesta publicada en la comunidad.")
      } catch {
        toast.error("No se pudo confirmar la respuesta. Tu texto sigue aquí.")
      }
    })
  }

  useEffect(() => {
    const supabase = createClient()
    let active = true

    const channel = supabase
      .channel("taberna-reflections")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "reflections",
          filter: "is_public=eq.true",
        },
        async (payload) => {
          const raw = payload.new as ReflectionInsertPayload
          if (raw.lesson_id || (post && raw.id !== post && raw.parent_id !== post)) return
          if (skill && !raw.parent_id && raw.skill !== skill) return
          if (experience && !raw.parent_id && (raw.category !== "practice" ||
            Date.parse(raw.created_at) < Date.parse(experience.start) ||
            Date.parse(raw.created_at) >= Date.parse(experience.until))) return

          const { data: profile } = await supabase
            .from("member_profiles")
            .select("id, full_name, avatar_url, role, allow_direct_messages")
            .eq("id", raw.user_id)
            .single()

          if (!active) return

          const enriched: ReflectionItem = {
            id: raw.id,
            content: raw.content,
            created_at: raw.created_at,
            likes_count: raw.likes_count ?? 0,
            parent_id: raw.parent_id ?? null,
            category: raw.category,
            support_kind: raw.support_kind,
            skill: raw.skill,
            profiles: profile ?? null,
            lessons: null,
          }

          setReflections((prev) => {
            if (enriched.parent_id) {
              return prev.map((r) => {
                if (r.id !== enriched.parent_id) return r
                const existing = r.replies || []
                if (existing.some((rep) => rep.id === enriched.id)) return r
                return { ...r, replies: [...existing, enriched as ReflectionReply] }
              })
            }

            if (prev.some((r) => r.id === enriched.id)) return prev
            return [{ ...enriched, replies: [] }, ...prev]
          })
        }
      )
      .subscribe()

    return () => {
      active = false
      supabase.removeChannel(channel)
    }
  }, [post, skill, experience])

  // La categoría persistida es la única fuente del filtrado; los hashtags siguen siendo contenido.
  const filteredReflections = useMemo(
    () => reflections.filter(item => {
      const author = Array.isArray(item.profiles) ? item.profiles[0] : item.profiles
      return (!skill || item.skill === skill) && (activeFilter === "all" || item.category === activeFilter) && !muted.includes(author?.id ?? "")
    }),
    [reflections, activeFilter, muted, skill]
  )

  // Renderizar hashtags destacados en el texto
  const renderFormattedContent = (text: string) => {
    const parts = text.split(HASHTAG_REGEX)
    return parts.map((part, index) => {
      if (part.startsWith("#")) {
        return (
          <span
            key={index}
            className="font-semibold text-primary-strong"
          >
            {part}
          </span>
        )
      }
      return <span key={index}>{part}</span>
    })
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {experience && <nav aria-label="Práctica en círculo" className="flex flex-wrap items-center justify-between gap-x-4 text-sm font-semibold">
        <a onClick={guardCircleChange} className="inline-flex min-h-11 items-center gap-2 underline underline-offset-4" href="/entrenador">Volver al entrenador</a>
        <a onClick={guardCircleChange} className="inline-flex min-h-11 items-center gap-2 underline underline-offset-4" href={circleURL(skill)}>Ver todo el círculo</a>
      </nav>}
      {post ? (
        <Button asChild variant="outline"><Link href="/taberna">Volver a todas las publicaciones</Link></Button>
      ) : skill && !skillsReady ? (
        <Button asChild variant="outline"><Link href="/taberna">Volver a toda la comunidad</Link></Button>
      ) : (
        <>
          {skillsReady && !experience && <CircleSelector onNavigate={guardCircleChange} owner={currentUser.id} initialFollows={initialFollows} skill={skill} />}
          <ReflectionForm experience={experience} onEditingChange={setEditing} user={currentUser} circlesReady={circlesReady} skill={skill} onOptimisticReflection={handleOptimisticReflection} />
        </>
      )}

      <div id="conversaciones" className="scroll-mt-24 space-y-4">
        <h2 className="font-display text-2xl text-[#193f38]">{post ? "Publicación compartida" : experience ? "Prácticas de la semana" : "Conversaciones del círculo"}</h2>
        {experience && <p className="text-sm leading-relaxed text-muted-foreground">
          Aquí se reúnen todas las prácticas compartidas en este círculo desde el lunes. Puedes limitarte a leer.
          Si respondes, respeta el apoyo que pidió la persona y pregunta antes de aconsejar.{" "}
          <a onClick={guardCircleChange} href="/ayuda" className="font-semibold underline">Ayuda urgente</a>
        </p>}
        {muted.length > 0 && <Button variant="outline" className="min-h-11 whitespace-normal rounded-full" onClick={() => setMuted([])}>
          Volver a mostrar a quienes silenciaste ({muted.length})
        </Button>}
        {!post && !experience && (!skill || skillsReady) && <div
          className="flex flex-wrap items-center gap-1.5 pb-1"
          role="group"
          aria-label="Filtrar publicaciones por categoría"
        >
          {FEED_FILTERS.map((filter) => {
            const isSelected = activeFilter === filter.id
            const Icon = filter.icon
            return (
              <button
                key={filter.id}
                type="button"
                disabled={loading || isPendingReply}
                onClick={() => loadPage(filter.id, true)}
                aria-pressed={isSelected}
                aria-label={`Filtrar por ${filter.name}`}
                className={cn(
                  "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-all active:scale-95 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
                  isSelected
                    ? cn(filter.activeClass, "font-semibold shadow-2xs")
                    : "border-border/65 bg-card/70 text-muted-foreground hover:border-primary/30 hover:text-foreground"
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{filter.name}</span>
              </button>
            )
          })}
        </div>}
        {pageError && <p role="alert" className="text-sm text-destructive">{pageError}
          <Button variant="ghost" disabled={loading} onClick={() => initialError && !reflections.length ? router.refresh() : loadPage(activeFilter, !reflections.length)}>Reintentar</Button>
        </p>}

        {filteredReflections.length === 0 ? (pageError ? null : (
          <div className="rounded-2xl bg-card px-4 py-8 text-center">
            <MessageCircle aria-hidden className="mx-auto mb-2 size-12 rounded-2xl bg-[#dfeee0] p-3 text-[#193f38]" />
            <p className="text-base font-medium text-foreground">{post ? "Esta publicación no está visible." : "Aún no hay conversaciones visibles aquí."}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {post ? "Puedes volver a Círculos para consultar otras publicaciones." : experience ? "Puedes volver otro día o recorrer las conversaciones anteriores del círculo." : skill ? circlePrompts[skill].question : "Si te apetece, empieza contando qué frase te ayudó a pedir tiempo."}
            </p>
          </div>
        )) : (
          <div className="flex flex-col gap-3.5">
            {filteredReflections.map((reflection) => {
              const authorProfile = Array.isArray(reflection.profiles)
                ? reflection.profiles[0]
                : reflection.profiles
              const authorId = authorProfile?.id
              const authorName = authorProfile?.full_name || "Miembro"
              const authorAvatar = authorProfile?.avatar_url || ""
              const isAuthorAdmin = authorProfile?.role === "admin"
              const isAuthorMentor = authorProfile?.role === "mentor"
              const isTemp = reflection.id?.startsWith("temp-")
              const isReplying = replyingTo === reflection.id
              const support = reflection.support_kind
              const guidance = support ? SUPPORT_OPTIONS[support] : null
              const replies = (reflection.replies ?? []).filter(reply => {
                const profile = Array.isArray(reply.profiles) ? reply.profiles[0] : reply.profiles
                return !muted.includes(profile?.id ?? "")
              })
              const isThreadExpanded = expandedThreads[reflection.id] ?? false
              const catMeta = CATEGORY_META[reflection.category] ?? CATEGORY_META.reflection
              const CatIcon = catMeta.icon

              return (
                <Card
                  key={reflection.id}
                  className={cn(
                    "border border-border/75 bg-[#fffdf9] dark:bg-card rounded-3xl shadow-2xs overflow-hidden transition-colors duration-200",
                    isTemp ? "opacity-70 animate-pulse" : "hover:border-primary/35 hover:shadow-xs"
                  )}
                >
                  <CardContent className="p-4 sm:p-5">
                    <div className="flex gap-2 sm:gap-3">
                      {authorId ? (
                        <Link
                          href={`/u/${authorId}`}
                          className="shrink-0 group/avatar"
                          title={`Ver perfil de ${authorName}`}
                        >
                          <Avatar className="h-9 w-9 ring-1 ring-primary/20 group-hover/avatar:ring-primary/60 transition-all duration-200">
                            <AvatarImage src={authorAvatar} className="object-cover" />
                            <AvatarFallback className="bg-primary/15 text-primary-strong font-bold text-xs">
                              {authorName.charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                        </Link>
                      ) : (
                        <Avatar className="h-9 w-9 shrink-0 ring-1 ring-primary/20">
                          <AvatarImage src={authorAvatar} className="object-cover" />
                          <AvatarFallback className="bg-primary/15 text-primary-strong font-bold text-xs">
                            {authorName.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                      )}

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                            {authorId ? (
                              <Link
                                href={`/u/${authorId}`}
                                className="font-semibold text-foreground truncate text-xs sm:text-sm hover:text-primary-strong transition-colors"
                              >
                                {authorName}
                              </Link>
                            ) : (
                              <span className="font-semibold text-foreground truncate text-xs sm:text-sm">
                                {authorName}
                              </span>
                            )}

                            {isAuthorAdmin && (
                              <Badge
                                variant="secondary"
                                className="bg-primary/15 text-primary-strong border-none cursor-default py-0 px-1.5 h-4 text-[10px] uppercase font-bold tracking-wider rounded-full"
                              >
                                Guía
                              </Badge>
                            )}
                            {isAuthorMentor && !isAuthorAdmin && (
                              <Badge
                                variant="secondary"
                                className="bg-success-soft text-success-strong border-none cursor-default py-0 px-1.5 h-4 text-[10px] uppercase font-bold tracking-wider rounded-full"
                              >
                                Mentoría
                              </Badge>
                            )}

                            <span
                              className={cn(
                                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium",
                                catMeta.badgeClass
                              )}
                            >
                              <CatIcon className="h-2.5 w-2.5" aria-hidden="true" />
                              {catMeta.singular}
                            </span>

                            <span className="text-muted-foreground text-[11px]">
                              · {formatTimeAgo(reflection.created_at)}
                            </span>
                          </div>

                          {authorId && authorProfile?.allow_direct_messages !== false && (currentUser.id ? authorId !== currentUser.id : authorName !== currentUser.full_name) && (
                            <button
                              type="button"
                              onClick={() => handleDirectMessage(authorId, authorName)}
                              disabled={messagingUserId === authorId}
                              className="grid min-h-11 min-w-11 place-items-center shrink-0 text-muted-foreground hover:text-primary-strong transition-colors p-1.5 rounded-full hover:bg-primary/10"
                              title={`Enviar mensaje privado a ${authorName}`}
                              aria-label={`Enviar mensaje privado a ${authorName}`}
                            >
                              {messagingUserId === authorId ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <MessageSquare className="w-5 h-5" />
                              )}
                            </button>
                          )}
                        </div>

                        {reflection.lessons && (
                          <div className="mb-2">
                            <Badge
                              variant="secondary"
                              className="bg-primary/10 text-primary border border-primary/20 text-xs font-medium rounded-md"
                            >
                              Lección: {reflection.lessons.title}
                            </Badge>
                          </div>
                        )}

                        {!skill && isSkill(reflection.skill) && (
                          <Link onClick={guardCircleChange} href={circleURL(reflection.skill)} className="mb-3 mr-2 inline-flex items-center gap-2 rounded-full bg-[#eee9f9] px-3 py-1.5 text-xs font-medium text-[#193f38] hover:underline">
                            {skills[reflection.skill].theme}
                          </Link>
                        )}
                        {support && guidance && <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#dfeee0] px-3 py-1.5 text-xs font-medium text-[#193f38]">
                          <SupportLabel kind={support} />
                        </div>}
                        <div className="text-foreground/90 whitespace-pre-wrap [overflow-wrap:anywhere] leading-relaxed text-base">
                          {renderFormattedContent(reflection.content)}
                        </div>

                        {/* Barra social inferior: Resonar, Responder, Compartir */}
                        {!isTemp && (
                          <div className="flex flex-wrap items-center gap-2 sm:gap-6 mt-3.5 pt-2.5 border-t border-border/40">
                            <ResonanceButton
                              reflectionId={reflection.id}
                              initialCount={reflection.likes_count || 0}
                            />

                            {!isReplying && <button
                              disabled={isPendingReply}
                              onClick={() => handleReply(reflection.id)}
                              className="flex min-h-11 items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                            >
                              <MessageCircle className="h-5 w-5" />
                              <span>{drafts[reflection.id] ? "Continuar respuesta" : "Responder"}</span>
                            </button>}

                            <button
                              onClick={() => handleShare(reflection)}
                              className="ml-auto flex min-h-11 min-w-11 items-center justify-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                              aria-label="Compartir enlace para miembros" title="Compartir enlace para miembros"
                            >
                              <Share2 className="w-5 h-5" />
                              <span className="hidden sm:inline">Compartir enlace</span>
                            </button>
                            {circlesReady && authorId !== currentUser.id && <SafetyButton id={reflection.id} owner={currentUser.id}
                              author={authorName} onMute={authorId ? () => mute(authorId) : undefined} />}
                          </div>
                        )}

                        {/* Hilos de Respuestas Colapsables */}
                        {!isTemp && (
                          <div className="mt-3.5 space-y-2 pt-2 border-t border-border/25">
                            <button
                              type="button" disabled={loading}
                              onClick={() => toggleThread(reflection.id)}
                              aria-expanded={isThreadExpanded}
                              className="flex min-h-11 items-center gap-1 text-xs font-semibold text-primary-strong hover:underline"
                            >
                              {isThreadExpanded && reflection.id in replyCursors ? <ChevronUp size={16}/> : <ChevronDown size={16}/>}
                              {isThreadExpanded && reflection.id in replyCursors ? "Ocultar respuestas" : "Ver respuestas"}
                            </button>
                            {isThreadExpanded && replyCursors[reflection.id] && (
                              <Button variant="ghost" disabled={loading} onClick={() => loadPage(activeFilter, false, reflection.id)}>
                                Respuestas anteriores
                              </Button>
                            )}
                            {isThreadExpanded && !replies.length && reflection.id in replyCursors && (
                              <p className="text-xs text-muted-foreground">Aún no hay respuestas visibles.</p>
                            )}

                            {isThreadExpanded && (
                              <div className="space-y-2.5 border-l-2 border-primary/25 pl-2 [overflow-wrap:anywhere]">
                                {replies.map((reply) => {
                                  const rp = Array.isArray(reply.profiles) ? reply.profiles[0] : reply.profiles
                                  const rId = rp?.id
                                  const rName = rp?.full_name || "Explorador"
                                  const rAvatar = rp?.avatar_url || ""
                                  const rTemp = reply.id?.startsWith("temp-")

                                  return (
                                    <div
                                      key={reply.id}
                                      className={`flex gap-2.5 p-2.5 rounded-lg bg-background/60 border border-border/30 ${
                                        rTemp ? "opacity-60 animate-pulse" : ""
                                      }`}
                                    >
                                      {rId ? (
                                        <Link href={`/u/${rId}`} className="shrink-0">
                                          <Avatar className="h-6 w-6 ring-1 ring-primary/20">
                                            <AvatarImage src={rAvatar} className="object-cover" />
                                            <AvatarFallback className="bg-primary/15 text-primary text-xs font-bold">
                                              {rName.charAt(0).toUpperCase()}
                                            </AvatarFallback>
                                          </Avatar>
                                        </Link>
                                      ) : (
                                        <Avatar className="h-6 w-6 shrink-0 ring-1 ring-primary/20">
                                          <AvatarImage src={rAvatar} className="object-cover" />
                                          <AvatarFallback className="bg-primary/15 text-primary text-xs font-bold">
                                            {rName.charAt(0).toUpperCase()}
                                          </AvatarFallback>
                                        </Avatar>
                                      )}

                                      <div className="flex-1 min-w-0">
                                        <div className="flex items-center justify-between gap-1 text-xs mb-0.5">
                                          {rId ? (
                                            <Link
                                              href={`/u/${rId}`}
                                              className="font-semibold text-foreground text-xs hover:text-primary transition-colors"
                                            >
                                              {rName}
                                            </Link>
                                          ) : (
                                            <span className="font-semibold text-foreground text-xs">{rName}</span>
                                          )}
                                          <span className="text-muted-foreground text-xs">
                                            {formatTimeAgo(reply.created_at)}
                                          </span>
                                        </div>
                                        <p className="text-foreground/85 text-sm whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere]">
                                          {reply.content}
                                        </p>
                                        {circlesReady && !rTemp && rId !== currentUser.id && <SafetyButton id={reply.id} owner={currentUser.id}
                                          reply author={rName} onMute={rId ? () => mute(rId) : undefined} />}
                                      </div>
                                    </div>
                                  )
                                })}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Formulario de Respuesta Rápida */}
                        {isReplying && (
                          <div className="mt-3.5 space-y-3 rounded-2xl border border-border/50 bg-muted/20 p-3">
                            <p className="text-sm leading-relaxed">
                              {guidance?.guide ?? "Antes de aconsejar, pregunta si le vendría bien escuchar una idea."}
                            </p>
                            <Textarea
                              aria-label={`Tu respuesta a ${authorName}`}
                              maxLength={4000}
                              value={replyText}
                              onChange={(e) => {
                                const value = e.target.value
                                setReplyText(value)
                                setDrafts(prev => ({ ...prev, [reflection.id]: value }))
                              }}
                              placeholder={guidance?.example ?? "Te leo. ¿Qué necesitas en este momento?"}
                              className="min-h-28 resize-y rounded-xl bg-background px-3 py-2 text-base"
                              disabled={isPendingReply}
                              autoFocus
                            />
                            <p className="text-xs text-muted-foreground">Respuesta visible para toda la comunidad con acceso.</p>
                            <div className="flex flex-wrap justify-end gap-2">
                              <Button type="button" variant="ghost" onClick={handleCancelReply} disabled={isPendingReply}
                                className="min-h-11 rounded-full">Cancelar</Button>
                              <ReviewButton content={replyText} author={currentUser.full_name} replyTo={authorName} skill={isSkill(reflection.skill) ? reflection.skill : undefined}
                                pending={isPendingReply} onConfirm={() => handleSubmitReply(reflection.id)} />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
        {cursor && <Button className="min-h-11 w-full" variant="outline" disabled={loading}
          onClick={() => loadPage(activeFilter)}>{loading ? "Cargando…" : "Más publicaciones"}</Button>}
      </div>
    </div>
  )
}
