"use client"

import { useState, useEffect, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { CircleHelp, Heart, Lightbulb, Loader2, Quote, Send, Target } from "lucide-react"
import { createReflection } from "./actions"
import { useUserStore } from "@/lib/store/user-store"
import { cn } from "@/lib/utils"
import type { ReflectionCategory } from "@/lib/reflection-categories"

type ReflectionAuthor = {
  id?: string
  full_name: string | null
  avatar_url: string | null
  role?: string | null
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
}

type OptimisticReflectionUpdate = ReflectionItem | { __revert: true }

interface ReflectionFormProps {
  user: {
    full_name: string
    avatarUrl: string | null
  }
  onOptimisticReflection?: (reflection: OptimisticReflectionUpdate) => void
}

const CATEGORY_OPTIONS: {
  id: ReflectionCategory
  label: string
  placeholder: string
  icon: typeof Lightbulb
  activeClass: string
}[] = [
  {
    id: "reflection",
    label: "Reflexión",
    placeholder: "¿Qué descubriste o comprendiste hoy?",
    icon: Lightbulb,
    activeClass: "border-amber-400/60 bg-amber-500/12 text-amber-800 dark:text-amber-300",
  },
  {
    id: "question",
    label: "Pregunta",
    placeholder: "¿Qué duda quieres plantear a la comunidad?",
    icon: CircleHelp,
    activeClass: "border-sky-400/60 bg-sky-500/12 text-sky-800 dark:text-sky-300",
  },
  {
    id: "practice",
    label: "Práctica",
    placeholder: "¿Qué hábito o ejercicio pusiste en práctica?",
    icon: Target,
    activeClass: "border-emerald-400/60 bg-emerald-500/12 text-emerald-800 dark:text-emerald-300",
  },
  {
    id: "gratitude",
    label: "Gratitud",
    placeholder: "¿Qué agradeces hoy?",
    icon: Heart,
    activeClass: "border-rose-400/60 bg-rose-500/12 text-rose-800 dark:text-rose-300",
  },
  {
    id: "testimonial",
    label: "Testimonio",
    placeholder: "Cuenta cómo te está ayudando este proceso...",
    icon: Quote,
    activeClass: "border-violet-400/60 bg-violet-500/12 text-violet-800 dark:text-violet-300",
  },
]

const MAX_CHARS = 1500

export function ReflectionForm({ user, onOptimisticReflection }: ReflectionFormProps) {
  const router = useRouter()
  const { addXP } = useUserStore()
  const [isPending, startTransition] = useTransition()
  const [content, setContent] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [category, setCategory] = useState<ReflectionCategory>("reflection")

  useEffect(() => {
    try {
      const rawDraft = sessionStorage.getItem("taberna_draft")
      if (rawDraft) {
        const parsed = JSON.parse(rawDraft)
        if (parsed?.content) {
          setContent(parsed.content)
          sessionStorage.removeItem("taberna_draft")
          toast.info("Borrador listo para compartir.")
        }
      }
    } catch {
      // safe fallback
    }
  }, [])

  const activeOption =
    CATEGORY_OPTIONS.find((item) => item.id === category) ?? CATEGORY_OPTIONS[0]

  const handleSubmit = (e: { preventDefault(): void }) => {
    e.preventDefault()
    const trimmed = content.trim()
    if (!trimmed) return

    setError(null)

    onOptimisticReflection?.({
      id: `temp-${Date.now()}`,
      content: trimmed,
      created_at: new Date().toISOString(),
      likes_count: 0,
      parent_id: null,
      category,
      profiles: { full_name: user.full_name, avatar_url: user.avatarUrl, role: "student" },
      lessons: null,
    })
    setContent("")

    const formData = new FormData()
    formData.append("content", trimmed)
    formData.append("category", category)

    startTransition(async () => {
      try {
        const result = await createReflection(formData)
        if (result.error) {
          setError(result.error)
          onOptimisticReflection?.({ __revert: true })
          toast.error(result.error)
        } else {
          const xp = result.xpAwarded ?? 0
          if (xp > 0) {
            addXP(xp, Boolean(result.leveledUp))
            toast.success(`Publicado en la comunidad (+${xp} XP)`)
          } else {
            toast.success("Publicado en la comunidad")
          }
          router.refresh()
        }
      } catch {
        setError("Ocurrió un error al publicar tu mensaje.")
        onOptimisticReflection?.({ __revert: true })
      }
    })
  }

  const charsLeft = MAX_CHARS - content.length

  return (
    <Card className="border border-border/80 bg-card/85 backdrop-blur-md shadow-xs rounded-2xl overflow-hidden">
      <CardContent className="p-4 space-y-3">
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="flex items-start gap-3">
            <Avatar className="h-9 w-9 shrink-0 ring-1 ring-primary/20 hidden sm:block mt-0.5">
              <AvatarImage src={user.avatarUrl || ""} />
              <AvatarFallback className="bg-primary/15 text-primary-strong font-bold text-xs">
                {user.full_name.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>

            <div className="flex-1 min-w-0 space-y-2.5">
              <div
                className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pb-0.5"
                role="group"
                aria-label="Tipo de publicación"
              >
                {CATEGORY_OPTIONS.map((item) => {
                  const isSelected = category === item.id
                  const Icon = item.icon
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCategory(item.id)}
                      aria-pressed={isSelected}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all active:scale-95 shrink-0",
                        isSelected
                          ? cn(item.activeClass, "font-semibold shadow-2xs")
                          : "border-border/70 bg-background/60 text-muted-foreground hover:border-primary/30 hover:text-foreground"
                      )}
                    >
                      <Icon className="h-3 w-3" aria-hidden="true" />
                      {item.label}
                    </button>
                  )
                })}
              </div>

              <Textarea
                aria-label="Tu publicación en la comunidad"
                maxLength={MAX_CHARS}
                placeholder={activeOption.placeholder}
                className="min-h-[78px] resize-none bg-background/80 rounded-xl border-border/75 px-3.5 py-2.5 text-sm leading-relaxed placeholder:text-muted-foreground/60 focus-visible:ring-primary/20"
                value={content}
                onChange={(e) => setContent(e.target.value.slice(0, MAX_CHARS))}
                disabled={isPending}
              />

              {error && <p className="text-xs text-destructive">{error}</p>}

              <div className="flex items-center justify-between gap-2">
                {content.length > 0 ? (
                  <span className={cn("text-[11px] tabular-nums", charsLeft < 100 ? "text-warning font-medium" : "text-muted-foreground")}>
                    {charsLeft}
                  </span>
                ) : (
                  <span className="text-[11px] text-muted-foreground">
                    +20 XP con tu primera publicación del día
                  </span>
                )}

                <Button
                  type="submit"
                  size="sm"
                  disabled={isPending || !content.trim()}
                  className="rounded-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-4 h-8 text-xs shadow-xs"
                >
                  {isPending ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                      Publicando
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5 mr-1.5" />
                      Publicar
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
