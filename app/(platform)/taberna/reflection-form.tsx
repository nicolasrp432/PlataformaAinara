"use client"

import { useState, useEffect, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { CircleHelp, Heart, Lightbulb, Quote, Target, UsersRound } from "lucide-react"
import { skills, type Skill } from "@/lib/practice"
import { experienceText, type CircleExperience } from "@/lib/circle-experience"
import { circlePrompts, SUPPORT_KINDS, type SupportKind } from "@/lib/community"
import { ReviewButton, SupportLabel } from "./circle-controls"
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
  support_kind: SupportKind | null
  skill?: Skill
  profiles: ReflectionAuthor | ReflectionAuthor[] | null
  lessons: { title: string } | null
}

type OptimisticReflectionUpdate = ReflectionItem | { __revert: true }

interface ReflectionFormProps {
  experience?: CircleExperience
  user: {
    id?: string
    full_name: string
    avatarUrl: string | null
  }
  circlesReady: boolean
  onEditingChange: (editing: boolean) => void
  skill?: Skill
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
    placeholder: "Hoy sentí… Lo noté cuando… Ahora necesito…",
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
    placeholder: "Ensayé esta frase… Lo difícil fue… La próxima vez probaré…",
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

const MAX_CHARS = 4000

export function ReflectionForm({ user, onOptimisticReflection, circlesReady, skill, onEditingChange, experience }: ReflectionFormProps) {
  const router = useRouter()
  const { addXP } = useUserStore()
  const [isPending, startTransition] = useTransition()
  const [share, setShare] = useState("")
  const [next, setNext] = useState("")
  const content = experience ? experienceText(share, next) : share
  const [draft, setDraft] = useState("")
  // En reposo solo se ve una línea; las opciones aparecen al empezar a escribir.
  const [expanded, setExpanded] = useState(false)
  const open = expanded || Boolean(content) || Boolean(experience)
  const [support, setSupport] = useState<SupportKind | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [category, setCategory] = useState<ReflectionCategory>(experience ? "practice" : "reflection")

  useEffect(() => {
    try {
      if (!user.id || experience) return
      const key = `mitra:journal:${user.id}:share`
      const rawDraft = sessionStorage.getItem(key)
      if (rawDraft) {
        const parsed = JSON.parse(rawDraft)
        if (typeof parsed?.content === "string" && parsed.content.trim()) setDraft(parsed.content)
      }
    } catch {
      // safe fallback
    }
  }, [user.id, experience])

  useEffect(() => {
    onEditingChange(Boolean(content.trim()))
  }, [content, onEditingChange])

  function finishDraft(open: boolean) {
    // Conserva la copia ya autorizada mientras se elige un círculo.
    try {
      if (user.id) sessionStorage.removeItem(`mitra:journal:${user.id}:share`)
    } catch { /* El editor sigue disponible sin almacenamiento. */ }
    if (open) setShare(draft)
    setDraft("")
  }

  const activeOption =
    CATEGORY_OPTIONS.find((item) => item.id === category) ?? CATEGORY_OPTIONS[0]

  const handleSubmit = () => {
    const trimmed = content.trim()
    if (!trimmed || isPending || trimmed.length > MAX_CHARS) return

    setError(null)

    const optimistic: ReflectionItem = {
      id: `temp-${Date.now()}`,
      content: trimmed,
      created_at: new Date().toISOString(),
      likes_count: 0,
      parent_id: null,
      support_kind: support,
      skill,
      category,
      profiles: { id: user.id, full_name: user.full_name, avatar_url: user.avatarUrl, role: "student" },
      lessons: null,
    }
    onOptimisticReflection?.(optimistic)

    const formData = new FormData()
    formData.append("owner", user.id ?? "")
    formData.append("content", trimmed)
    formData.append("category", category)
    formData.set("audience", "community")
    if (support) formData.set("support_kind", support)
    if (skill) formData.set("skill", skill)

    startTransition(async () => {
      try {
        const result = await createReflection(formData)
        if (result.error) {
          setError(result.error)
          onOptimisticReflection?.({ __revert: true })
          toast.error(result.error)
        } else if (result.inserted) {
          onOptimisticReflection?.({ ...optimistic, ...result.inserted })
          setShare("")
          setNext("")
          setSupport(null)
          setExpanded(false)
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
    <Card className="mitra-surface rounded-3xl border-hairline shadow-none">
      <CardContent className="space-y-4 p-4 sm:p-6">
        <div className="flex items-center gap-3">
          <Avatar className="size-11">
            <AvatarImage src={user.avatarUrl ?? ""} alt="" className="object-cover" />
            <AvatarFallback className="bg-[#eee9f9] text-forest">{user.full_name.charAt(0)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <h2 className="font-display text-xl leading-tight text-forest sm:text-2xl">{experience ? "¿Qué te gustaría contar?" : skill ? `Compartir en ${skills[skill].theme}` : "¿Qué te gustaría compartir?"}</h2>
            {open && <p className="mt-1 flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
              <UsersRound className="size-4 shrink-0" aria-hidden />
              <span className="[overflow-wrap:anywhere]">Para toda la comunidad con acceso · Desde tu cuenta, {user.full_name}</span>
            </p>}
          </div>
        </div>

        {!experience && draft && <div className="rounded-2xl bg-[#eee9f9] p-3 text-sm text-forest">
          <p>Trajiste una copia de tus notas. Puedes editarla aquí antes de decidir si la compartes.</p>
          <div className="mt-1 flex flex-wrap gap-2">
            <Button type="button" className="min-h-11 rounded-full" disabled={!!content || isPending}
              onClick={() => finishDraft(true)}>Abrir borrador</Button>
            <Button type="button" className="min-h-11" variant="ghost" onClick={() => finishDraft(false)}>Descartar copia</Button>
          </div>
          {content && <p>Vacía el editor para abrir la copia.</p>}
        </div>}

        {open && !experience && <div className="flex flex-wrap gap-1.5" role="group" aria-label="Tipo de publicación">
          {CATEGORY_OPTIONS.map(item => {
            const Icon = item.icon
            return (
              <button key={item.id} type="button" disabled={isPending}
                onClick={() => setCategory(item.id)} aria-pressed={category === item.id}
                className={cn(
                  "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors",
                  category === item.id ? item.activeClass : "border-hairline text-muted-foreground hover:text-foreground"
                )}>
                <Icon className="size-4" aria-hidden />{item.label}
              </button>
            )
          })}
        </div>}

        {experience && <p className="rounded-2xl bg-[#eee9f9] p-3 text-sm leading-relaxed text-forest">
          Compartir es opcional. Escribe algo nuevo en primera persona y omite nombres y datos de otras personas.
          Elige una o ambas preguntas y revisa el resultado antes de publicarlo.
        </p>}
        <label className="block space-y-2">
          {experience && <span className="text-sm font-semibold">¿Qué notaste al probarlo?</span>}
          <Textarea aria-label="Tu publicación en la comunidad" maxLength={MAX_CHARS}
            placeholder={experience?.starter ?? (skill && category === "reflection" ? circlePrompts[skill].starter : activeOption.placeholder)} className={cn("rounded-2xl bg-background/80 px-4 py-3 text-base leading-relaxed transition-[min-height] duration-200 motion-reduce:transition-none", open ? "min-h-28" : "h-12 min-h-12 resize-none overflow-hidden whitespace-nowrap")}
            rows={open ? undefined : 1} onFocus={() => setExpanded(true)}
            value={share} onChange={event => setShare(event.target.value)} disabled={isPending} />
        </label>
        {experience && <label className="block space-y-2">
          <span className="text-sm font-semibold">¿Qué harías la próxima vez?</span>
          <Textarea aria-label="Mi siguiente paso" maxLength={MAX_CHARS}
            placeholder="La próxima vez me gustaría…" className="min-h-20 rounded-2xl bg-background/80 px-4 py-3 text-base leading-relaxed"
            value={next} onChange={event => setNext(event.target.value)} disabled={isPending} />
        </label>}

        {open && circlesReady && <fieldset className="min-w-0" disabled={isPending}>
          <legend className="mb-2 text-sm font-medium">¿Qué apoyo quieres? <span className="font-normal text-muted-foreground">(opcional)</span></legend>
          <div className="flex flex-wrap gap-2">
            {SUPPORT_KINDS.map(kind => (
              <button key={kind} type="button" aria-pressed={kind === support}
                onClick={() => setSupport(kind === support ? null : kind)}
                className={cn("inline-flex min-h-11 items-center gap-2 rounded-2xl border px-3 text-sm transition-colors",
                  kind === support ? "border-forest bg-forest text-white" : "border-hairline hover:bg-muted")}>
                <SupportLabel kind={kind} />
              </button>
            ))}
          </div>
        </fieldset>}

        {open && !experience && <p className="text-xs leading-relaxed text-muted-foreground lg:hidden">
          Habla desde tu experiencia, evita diagnósticos y respeta la privacidad de otras personas.
        </p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {open && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border/60 pt-3">
          {content && <>
            <span className={cn("mr-auto text-xs tabular-nums", charsLeft < 0 ? "text-destructive" : "text-muted-foreground")}>
              {charsLeft < 0 ? `Quita ${-charsLeft} caracteres` : `${charsLeft} disponibles`}
            </span>
            <Button type="button" className="min-h-11 rounded-full" variant="ghost" disabled={isPending}
              onClick={() => { if (window.confirm("¿Descartar este borrador?")) { setShare(""); setNext(""); setError(null); setSupport(null) } }}>
              Descartar
            </Button>
          </>}
          <ReviewButton skill={skill} content={content} pending={isPending} author={user.full_name} support={support} onConfirm={handleSubmit} />
        </div>}
      </CardContent>
    </Card>
  )
}
