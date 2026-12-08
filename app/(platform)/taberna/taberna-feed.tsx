"use client"

import { useState, useEffect, useMemo, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { createReflection } from "./actions"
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
}

type ReflectionReply = {
  id: string
  content: string
  created_at: string
  likes_count: number
  parent_id: string | null
  category: ReflectionCategory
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
  profiles: ReflectionAuthor | ReflectionAuthor[] | null
  lessons: { title: string } | null
  replies?: ReflectionReply[]
}

type OptimisticReflectionUpdate = ReflectionItem | { __revert: true }

type ReflectionInsertPayload = {
  id: string
  user_id: string
  content: string
  created_at: string
  likes_count: number | null
  parent_id: string | null
  category: ReflectionCategory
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

interface TabernaFeedProps {
  initialReflections: ReflectionItem[]
  currentUser: { id?: string; full_name: string; avatarUrl: string | null }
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

export function TabernaFeed({ initialReflections, currentUser }: TabernaFeedProps) {
  const router = useRouter()
  const [reflections, setReflections] = useState<ReflectionItem[]>(
    initialReflections.map((r) => ({ ...r, replies: r.replies || [] }))
  )
  const [activeFilter, setActiveFilter] = useState<FeedFilter["id"]>("all")
  const [replyingTo, setReplyingTo] = useState<string | null>(null)
  const [replyText, setReplyText] = useState("")
  const [isPendingReply, startReplyTransition] = useTransition()
  const [expandedThreads, setExpandedThreads] = useState<Record<string, boolean>>({})
  const [messagingUserId, setMessagingUserId] = useState<string | null>(null)

  const handleOptimisticReflection = (reflection: OptimisticReflectionUpdate) => {
    if ("__revert" in reflection) {
      setReflections((prev) => prev.filter((r) => !r.id?.startsWith("temp-")))
      return
    }
    setReflections((prev) => [{ ...reflection, replies: [] }, ...prev])
  }

  const handleReply = (reflectionId: string, authorName: string) => {
    setReplyingTo(reflectionId)
    setReplyText(`@${authorName} `)
    // Asegurar que el hilo de respuestas esté abierto al responder
    setExpandedThreads((prev) => ({ ...prev, [reflectionId]: true }))
  }

  const handleCancelReply = () => {
    setReplyingTo(null)
    setReplyText("")
  }

  const toggleThread = (reflectionId: string) => {
    setExpandedThreads((prev) => ({
      ...prev,
      [reflectionId]: !prev[reflectionId],
    }))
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

  const handleShare = async (reflection: ReflectionItem, authorName: string) => {
    const shareData = {
      title: `Publicación de ${authorName} en Mitra`,
      text: `«${reflection.content.slice(0, 140)}...» — ${authorName}`,
      url: window.location.href,
    }

    if (navigator.share) {
      try {
        await navigator.share(shareData)
        return
      } catch {
        /* fallback al portapapeles */
      }
    }

    try {
      await navigator.clipboard.writeText(
        `«${reflection.content}»\n— ${authorName} en Mitra (${window.location.href})`
      )
      toast.success("Copiado al portapapeles.")
    } catch {
      toast.error("No se pudo copiar el enlace.")
    }
  }

  const handleSubmitReply = (e: React.FormEvent, reflectionId: string) => {
    e.preventDefault()
    const trimmed = replyText.trim()
    if (!trimmed) return
    const parentCategory = reflections.find((item) => item.id === reflectionId)?.category ?? "reflection"

    const optimisticReply: ReflectionReply = {
      id: `temp-${Date.now()}`,
      content: trimmed,
      created_at: new Date().toISOString(),
      likes_count: 0,
      parent_id: reflectionId,
      category: parentCategory,
      profiles: { full_name: currentUser.full_name, avatar_url: currentUser.avatarUrl, role: "student" },
      lessons: null,
    }

    setReflections((prev) =>
      prev.map((r) =>
        r.id === reflectionId
          ? { ...r, replies: [...(r.replies || []), optimisticReply] }
          : r
      )
    )
    setReplyingTo(null)
    setReplyText("")

    const formData = new FormData()
    formData.append("content", trimmed)
    formData.append("parent_id", reflectionId)
    formData.append("category", parentCategory)

    startReplyTransition(async () => {
      const result = await createReflection(formData)
      if (result.error) {
        toast.error(result.error)
        setReflections((prev) =>
          prev.map((r) =>
            r.id === reflectionId
              ? { ...r, replies: (r.replies || []).filter((rep) => rep.id !== optimisticReply.id) }
              : r
          )
        )
      } else {
        toast.success("Respuesta publicada en la comunidad.")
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

          const { data: profile } = await supabase
            .from("member_profiles")
            .select("id, full_name, avatar_url, role")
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
            profiles: profile ?? null,
            lessons: null,
          }

          setReflections((prev) => {
            if (enriched.parent_id) {
              return prev.map((r) => {
                if (r.id !== enriched.parent_id) return r
                const existing = r.replies || []
                if (existing.some((rep) => rep.id === enriched.id)) return r
                const tempIdx = existing.findIndex(
                  (rep) => rep.id?.startsWith("temp-") && rep.content === enriched.content
                )
                if (tempIdx !== -1) {
                  const next = [...existing]
                  next[tempIdx] = enriched as ReflectionReply
                  return { ...r, replies: next }
                }
                return { ...r, replies: [...existing, enriched as ReflectionReply] }
              })
            }

            if (prev.some((r) => r.id === enriched.id)) return prev
            const tempIdx = prev.findIndex(
              (r) => r.id?.startsWith("temp-") && r.content === enriched.content
            )
            if (tempIdx !== -1) {
              const next = [...prev]
              next[tempIdx] = { ...enriched, replies: [] }
              return next
            }
            return [{ ...enriched, replies: [] }, ...prev]
          })
        }
      )
      .subscribe()

    return () => {
      active = false
      supabase.removeChannel(channel)
    }
  }, [])

  const categoryCounts = useMemo(
    () =>
      reflections.reduce<Record<ReflectionCategory, number>>(
        (counts, reflection) => {
          counts[reflection.category] += 1
          return counts
        },
        { reflection: 0, question: 0, practice: 0, gratitude: 0, testimonial: 0 }
      ),
    [reflections]
  )

  // La categoría persistida es la única fuente del filtrado; los hashtags siguen siendo contenido.
  const filteredReflections = useMemo(
    () =>
      activeFilter === "all"
        ? reflections
        : reflections.filter((r) => r.category === activeFilter),
    [reflections, activeFilter]
  )

  // Renderizar hashtags destacados en el texto
  const renderFormattedContent = (text: string) => {
    const parts = text.split(HASHTAG_REGEX)
    return parts.map((part, index) => {
      if (part.startsWith("#")) {
        return (
          <span
            key={index}
            className="font-semibold text-primary inline-block mr-0.5"
          >
            {part}
          </span>
        )
      }
      return <span key={index}>{part}</span>
    })
  }

  return (
    <div className="space-y-5">
      <ReflectionForm user={currentUser} onOptimisticReflection={handleOptimisticReflection} />

      <div className="space-y-4">
        {/* Filtros compactos por tema */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pb-1"
          role="group"
          aria-label="Filtrar publicaciones por categoría"
          tabIndex={0}
        >
          {FEED_FILTERS.map((filter) => {
            const isSelected = activeFilter === filter.id
            const Icon = filter.icon
            const count = filter.id === "all" ? reflections.length : categoryCounts[filter.id]
            return (
              <button
                key={filter.id}
                type="button"
                onClick={() => setActiveFilter(filter.id)}
                aria-pressed={isSelected}
                aria-label={`${filter.name}. ${count} publicaciones`}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-all active:scale-95 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
                  isSelected
                    ? cn(filter.activeClass, "font-semibold shadow-2xs")
                    : "border-border/65 bg-card/70 text-muted-foreground hover:border-primary/30 hover:text-foreground"
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{filter.name}</span>
                <span className="rounded-full bg-background/80 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-muted-foreground">
                  {count}
                </span>
              </button>
            )
          })}
        </div>

        {filteredReflections.length === 0 ? (
          <div className="text-center py-10 px-4 border border-dashed border-border/80 rounded-2xl bg-card/30">
            <MessageCircle className="w-8 h-8 mx-auto text-muted-foreground/40 mb-2" />
            <p className="text-sm font-medium text-foreground">Sin publicaciones en este tema</p>
            <p className="text-muted-foreground text-xs mt-0.5">
              Comparte la primera arriba.
            </p>
          </div>
        ) : (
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
              const replies: ReflectionReply[] = reflection.replies || []
              const hasReplies = replies.length > 0
              const isThreadExpanded = expandedThreads[reflection.id] ?? true
              const catMeta = CATEGORY_META[reflection.category] ?? CATEGORY_META.reflection
              const CatIcon = catMeta.icon

              return (
                <Card
                  key={reflection.id}
                  className={cn(
                    "border border-border/75 bg-card/85 backdrop-blur-md rounded-2xl shadow-2xs overflow-hidden transition-all duration-200",
                    isTemp ? "opacity-70 animate-pulse" : "hover:border-primary/35 hover:shadow-xs"
                  )}
                >
                  <CardContent className="p-4 sm:p-5">
                    <div className="flex gap-3">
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

                          {authorId && (currentUser.id ? authorId !== currentUser.id : authorName !== currentUser.full_name) && (
                            <button
                              type="button"
                              onClick={() => handleDirectMessage(authorId, authorName)}
                              disabled={messagingUserId === authorId}
                              className="shrink-0 text-muted-foreground hover:text-primary-strong transition-colors p-1.5 rounded-full hover:bg-primary/10"
                              title={`Enviar mensaje a ${authorName}`}
                              aria-label={`Enviar mensaje a ${authorName}`}
                            >
                              {messagingUserId === authorId ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <MessageSquare className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                        </div>

                        {reflection.lessons && (
                          <div className="mb-2">
                            <Badge
                              variant="secondary"
                              className="bg-primary/10 text-primary border border-primary/20 text-3xs font-medium rounded-md"
                            >
                              Lección: {reflection.lessons.title}
                            </Badge>
                          </div>
                        )}

                        {/* Contenido con hashtags parseados */}
                        <div className="text-foreground/90 whitespace-pre-wrap leading-relaxed text-xs sm:text-sm">
                          {renderFormattedContent(reflection.content)}
                        </div>

                        {/* Barra social inferior: Resonar, Responder, Compartir */}
                        {!isTemp && (
                          <div className="flex items-center gap-4 sm:gap-6 mt-3.5 pt-2.5 border-t border-border/40">
                            <ResonanceButton
                              reflectionId={reflection.id}
                              initialCount={reflection.likes_count || 0}
                            />

                            <button
                              onClick={() =>
                                isReplying
                                  ? handleCancelReply()
                                  : handleReply(reflection.id, authorName)
                              }
                              className={cn(
                                "flex items-center gap-1.5 text-xs font-medium transition-colors",
                                isReplying
                                  ? "text-primary font-semibold"
                                  : "text-muted-foreground hover:text-primary"
                              )}
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>
                                {isReplying
                                  ? "Cancelar"
                                  : replies.length > 0
                                  ? `Respuestas (${replies.length})`
                                  : "Responder"}
                              </span>
                            </button>

                            <button
                              onClick={() => handleShare(reflection, authorName)}
                              className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors ml-auto"
                              title="Compartir reflexión"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Compartir</span>
                            </button>
                          </div>
                        )}

                        {/* Hilos de Respuestas Colapsables */}
                        {hasReplies && (
                          <div className="mt-3.5 space-y-2 pt-2 border-t border-border/25">
                            {replies.length > 2 && (
                              <button
                                type="button"
                                onClick={() => toggleThread(reflection.id)}
                                className="flex items-center gap-1 text-3xs font-semibold text-primary hover:underline pb-1"
                              >
                                {isThreadExpanded ? (
                                  <>
                                    <ChevronUp className="w-3 h-3" />
                                    <span>Ocultar respuestas</span>
                                  </>
                                ) : (
                                  <>
                                    <ChevronDown className="w-3 h-3" />
                                    <span>Ver todas las respuestas ({replies.length})</span>
                                  </>
                                )}
                              </button>
                            )}

                            {isThreadExpanded && (
                              <div className="space-y-2.5 pl-3 border-l-2 border-primary/25">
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
                                            <AvatarFallback className="bg-primary/15 text-primary text-3xs font-bold">
                                              {rName.charAt(0).toUpperCase()}
                                            </AvatarFallback>
                                          </Avatar>
                                        </Link>
                                      ) : (
                                        <Avatar className="h-6 w-6 shrink-0 ring-1 ring-primary/20">
                                          <AvatarImage src={rAvatar} className="object-cover" />
                                          <AvatarFallback className="bg-primary/15 text-primary text-3xs font-bold">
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
                                          <span className="text-muted-foreground text-3xs">
                                            {formatTimeAgo(reply.created_at)}
                                          </span>
                                        </div>
                                        <p className="text-foreground/85 text-xs whitespace-pre-wrap leading-relaxed">
                                          {reply.content}
                                        </p>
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
                          <form
                            onSubmit={(e) => handleSubmitReply(e, reflection.id)}
                            className="mt-3.5 space-y-2 bg-muted/20 p-3 rounded-lg border border-border/50"
                          >
                            <Textarea
                              aria-label={`Tu respuesta a ${authorName}`}
                              maxLength={4000}
                              value={replyText}
                              onChange={(e) => setReplyText(e.target.value)}
                              placeholder={`Escribe tu respuesta a @${authorName}...`}
                              className="min-h-[70px] resize-none bg-background rounded-lg border-border/80 px-3 py-2 text-xs sm:text-sm focus-visible:ring-primary/20"
                              disabled={isPendingReply}
                              autoFocus
                            />
                            <div className="flex justify-end gap-2">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={handleCancelReply}
                                disabled={isPendingReply}
                                className="text-muted-foreground text-xs rounded-lg h-8 px-3"
                              >
                                Cancelar
                              </Button>
                              <Button
                                type="submit"
                                size="sm"
                                disabled={isPendingReply || !replyText.trim()}
                                className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold rounded-lg px-4 h-8 shadow-xs"
                              >
                                {isPendingReply ? (
                                  <>
                                    <Loader2 className="w-3 h-3 animate-spin mr-1" />
                                    Enviando...
                                  </>
                                ) : (
                                  "Responder"
                                )}
                              </Button>
                            </div>
                          </form>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
