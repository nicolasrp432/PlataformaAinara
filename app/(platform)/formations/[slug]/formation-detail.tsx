"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import Link from "next/link"
import Image from "next/image"
import { MediaImage } from "@/components/media/media-image"
import { 
  ArrowLeft, 
  Play, 
  Clock, 
  BookOpen, 
  Lock,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Sparkles
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"
import { DIFFICULTY_STYLES } from "@/lib/status-styles"
import { UpgradeButton } from "@/components/access/upgrade-button"
import { MENTOR_PROFILE } from "@/lib/mentor"

interface Lesson {
  id: string
  title: string
  description: string | null
  duration_seconds: number | null
  video_url: string | null
  is_free: boolean
  sort_order: number
}

interface Module {
  id: string
  title: string
  description: string | null
  sort_order: number
  lessons: Lesson[]
}

interface Formation {
  id: string
  title: string
  slug: string
  description: string | null
  thumbnail_url: string | null
  difficulty: string | null
  duration_minutes: number | null
  xp_reward: number | null
  is_premium: boolean
  modules: Module[]
  isEnrolled: boolean
  progress: number
  completedLessons: string[]
  /** true cuando la suscripción está activa (o es admin/mentor). */
  hasFullAccess: boolean
  /** ids de las lecciones que este usuario puede abrir ahora mismo. */
  unlockedLessons: string[]
}

interface FormationDetailProps {
  formation: Formation
  isLoggedIn: boolean
}

const difficultyLabels: Record<string, string> = {
  beginner: "Principiante",
  intermediate: "Intermedio",
  advanced: "Avanzado",
}

const difficultyColors = DIFFICULTY_STYLES

function formatDuration(seconds: number | null) {
  if (!seconds) return "0 min"
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  return `${hours}h ${mins > 0 ? `${mins}m` : ""}`
}

export function FormationDetail({ formation, isLoggedIn }: FormationDetailProps) {
  const router = useRouter()
  const [expandedModules, setExpandedModules] = useState<string[]>(() =>
    formation.modules.slice(0, 2).map((m) => m.id)
  )
  const [isEnrolling, setIsEnrolling] = useState(false)
  const [isEnrolledOptimistic, setIsEnrolledOptimistic] = useState(formation.isEnrolled)

  useEffect(() => {
    setIsEnrolledOptimistic(formation.isEnrolled)
  }, [formation.isEnrolled])

  const toggleModule = (moduleId: string) => {
    setExpandedModules((prev) =>
      prev.includes(moduleId)
        ? prev.filter((id) => id !== moduleId)
        : [...prev, moduleId]
    )
  }

  const unlocked = useMemo(() => new Set(formation.unlockedLessons), [formation.unlockedLessons])
  const completedSet = useMemo(() => new Set(formation.completedLessons), [formation.completedLessons])
  const expandedSet = useMemo(() => new Set(expandedModules), [expandedModules])
  const { hasFullAccess } = formation

  // Siguiente lección a la que ir. Para un usuario gratuito no tiene sentido
  // apuntar a una lección con candado: el botón principal debe llevar siempre
  // a algo que se pueda abrir, o desaparecer.
  const nextLesson = useMemo(() => {
    let firstIncomplete: { module: Module; lesson: Lesson } | null = null

    for (const moduleItem of formation.modules) {
      for (const lesson of moduleItem.lessons) {
        if (completedSet.has(lesson.id)) continue
        if (!firstIncomplete) firstIncomplete = { module: moduleItem, lesson }
        if (unlocked.has(lesson.id)) return { module: moduleItem, lesson }
      }
    }

    return hasFullAccess ? firstIncomplete : null
  }, [formation.modules, completedSet, unlocked, hasFullAccess])

  const totalLessons = useMemo(
    () => formation.modules.reduce((acc, m) => acc + m.lessons.length, 0),
    [formation.modules]
  )
  const completedCount = formation.completedLessons.length

  const handleEnroll = async () => {
    if (!isLoggedIn) {
      router.push("/login?redirect=" + encodeURIComponent(`/formations/${formation.slug}`))
      return
    }

    setIsEnrolling(true)
    setIsEnrolledOptimistic(true)
    try {
      const res = await fetch("/api/enroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ formationId: formation.id, slug: formation.slug }),
      })

      if (res.ok) {
        toast.success("¡Inscripción exitosa!", { description: "Ya puedes empezar la formación." })
        router.refresh()
      } else {
        setIsEnrolledOptimistic(false)
        toast.error("No se pudo inscribir. Inténtalo de nuevo.")
      }
    } catch (error) {
      console.error("Error enrolling:", error)
      setIsEnrolledOptimistic(false)
      toast.error("Error de conexión. Inténtalo de nuevo.")
    } finally {
      setIsEnrolling(false)
    }
  }

  return (
    <div className="space-y-8">
      {/* Back Button */}
      <Button
        variant="ghost"
        size="sm"
        className="text-muted-foreground hover:text-foreground"
        asChild
      >
        <Link href="/library">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Volver a la biblioteca
        </Link>
      </Button>

      {/* Hero Section — sidebar is first in DOM so it appears first on mobile naturally */}
      <div className="grid lg:grid-cols-3 gap-6 lg:gap-8">

        {/* Sidebar — primero en DOM → primero en mobile; col-start-3 en desktop */}
        <div className="lg:col-start-3 lg:row-start-1 space-y-6 min-w-0">
          {/* CTA Card */}
          <Card className="border-border/50 bg-card/50 backdrop-blur-sm overflow-hidden">
            <CardContent className="pt-6 space-y-4">
              {/* Thumbnail */}
              <div className="relative aspect-video bg-gradient-to-br from-primary/5 to-primary/10 rounded-lg overflow-hidden">
                <MediaImage
                  src={formation.thumbnail_url}
                  alt={formation.title}
                  title={formation.title}
                  seed={formation.slug || formation.id}
                  fill
                  sizes="(max-width: 1024px) 100vw, 33vw"
                  className="object-cover"
                />
                <div className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 hover:opacity-100 transition-opacity">
                  <div className="w-16 h-16 rounded-full bg-white/95 flex items-center justify-center shadow-xl">
                    <Play className="h-7 w-7 text-primary ml-1" />
                  </div>
                </div>
              </div>

              {isEnrolledOptimistic ? (
                <>
                  <div className="text-center py-2">
                    <p className="text-sm text-muted-foreground mb-1">Tu progreso</p>
                    <p className="text-3xl font-semibold text-foreground">{formation.progress}%</p>
                  </div>
                  {nextLesson ? (
                    <Button className="w-full bg-primary hover:bg-primary/90" size="lg" asChild>
                      <Link href={`/learn/${formation.slug}/${nextLesson.lesson.id}`}>
                        <Play className="h-5 w-5 mr-2" />
                        {formation.progress > 0 ? "Continuar" : "Comenzar"}
                      </Link>
                    </Button>
                  ) : (
                    <Button className="w-full" size="lg" disabled>
                      <CheckCircle2 className="h-5 w-5 mr-2" />
                      Completado
                    </Button>
                  )}
                </>
              ) : (
                <>
                  <div className="py-2 text-center">
                    <p className="mb-1 text-sm text-muted-foreground">
                      {hasFullAccess ? "Incluida en tu suscripción" : "Empieza gratis"}
                    </p>
                    <div className="mt-2 flex items-center justify-center gap-2">
                      <Sparkles className="h-5 w-5 text-primary" />
                      <span className="text-lg font-medium text-foreground">
                        +{formation.xp_reward || 500} XP al completar
                      </span>
                    </div>
                  </div>
                  <Button
                    className="w-full bg-primary hover:bg-primary/90"
                    size="lg"
                    onClick={handleEnroll}
                    disabled={isEnrolling}
                  >
                    {isEnrolling ? (
                      "Inscribiendo..."
                    ) : (
                      <>
                        <Play className="h-5 w-5 mr-2" />
                        {hasFullAccess ? "Comenzar formación" : "Ver la primera clase"}
                      </>
                    )}
                  </Button>
                </>
              )}

              {/* Puente al pago. Va después del botón principal a propósito:
                  primero se deja probar, después se propone pagar. */}
              {!hasFullAccess && (
                <div className="space-y-2 rounded-xl border border-primary/20 bg-primary/5 p-3.5">
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Con el plan gratuito ves la primera clase de esta formación.
                    Las {Math.max(totalLessons - 1, 0)} restantes se abren con la
                    suscripción.
                  </p>
                  <UpgradeButton size="default" label="Desbloquear todas las clases" />
                </div>
              )}

              <Separator className="bg-border/50" />

              {/* Instructor */}
              <div className="flex items-center gap-3">
                <Image
                  src={MENTOR_PROFILE.portrait}
                  alt={MENTOR_PROFILE.name}
                  width={48}
                  height={48}
                  className="h-12 w-12 shrink-0 rounded-full object-cover object-top ring-1 ring-primary/20"
                />
                <div className="min-w-0">
                  <p className="font-medium text-foreground">{MENTOR_PROFILE.name}</p>
                  <p className="truncate text-sm text-muted-foreground">
                    {MENTOR_PROFILE.title}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Left column — segundo en DOM → col 1-2 en desktop vía col-start-1 */}
        <div className="lg:col-span-2 lg:col-start-1 lg:row-start-1 space-y-6 min-w-0">
          {/* Title & Meta */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Badge
                variant="outline"
                className={cn(
                  "text-xs font-medium",
                  difficultyColors[formation.difficulty || "beginner"]
                )}
              >
                {difficultyLabels[formation.difficulty || "beginner"]}
              </Badge>
              {formation.is_premium && (
                <Badge className="bg-primary/90 text-primary-foreground border-0">
                  Premium
                </Badge>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-light tracking-tight text-foreground mb-4">
              {formation.title}
            </h1>
            <p className="text-base sm:text-lg text-muted-foreground leading-relaxed">
              {formation.description || "Una formación transformadora para tu desarrollo personal."}
            </p>
          </div>

          {/* Stats */}
          <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Clock className="h-5 w-5 text-primary/60" />
              <span>{formatDuration((formation.duration_minutes || 0) * 60)}</span>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <BookOpen className="h-5 w-5 text-primary/60" />
              <span>{totalLessons} lecciones</span>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <Sparkles className="h-5 w-5 text-primary/60" />
              <span>+{formation.xp_reward || 500} XP</span>
            </div>
          </div>

          {/* Progress (if enrolled) */}
          {isEnrolledOptimistic && (
            <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
              <CardContent className="pt-6">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between mb-2">
                  <span className="font-medium text-foreground">Tu progreso</span>
                  <span className="text-sm text-muted-foreground">
                    {completedCount} de {totalLessons} lecciones completadas
                  </span>
                </div>
                <Progress value={formation.progress} className="h-2 mb-4" />
                {nextLesson && (
                  <Button className="w-full overflow-hidden bg-primary hover:bg-primary/90" asChild>
                    <Link href={`/learn/${formation.slug}/${nextLesson.lesson.id}`}>
                      <Play className="h-4 w-4 shrink-0" />
                      <span className="truncate min-w-0 flex-1 text-left">
                        Continuar: {nextLesson.lesson.title}
                      </span>
                    </Link>
                  </Button>
                )}
                {!nextLesson && formation.progress === 100 && (
                  <div className="text-center py-2">
                    <Badge className="bg-success text-white border-0">
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      Formación completada
                    </Badge>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Curriculum */}
      <div>
        <h2 className="text-xl font-medium mb-4 text-foreground">Contenido de la formación</h2>
        <div className="space-y-3">
          {formation.modules.length === 0 ? (
            <Card className="border-border/50 bg-card/50">
              <CardContent className="py-8 text-center">
                <p className="text-muted-foreground">
                  El contenido de esta formación estará disponible pronto.
                </p>
              </CardContent>
            </Card>
          ) : (
            formation.modules.map((module, moduleIndex) => {
              const moduleCompletedLessons = module.lessons.filter(
                (l) => completedSet.has(l.id)
              ).length
              const isModuleComplete = moduleCompletedLessons === module.lessons.length && module.lessons.length > 0
              const isExpanded = expandedSet.has(module.id)

              return (
                <Card key={module.id} className="border-border/50 bg-card/50 backdrop-blur-sm overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    className="w-full text-left"
                    onClick={() => toggleModule(module.id)}
                  >
                    <CardHeader className="py-4 hover:bg-muted/50 transition-colors">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="shrink-0">
                            {isExpanded ? (
                              <ChevronDown className="h-5 w-5 text-muted-foreground" />
                            ) : (
                              <ChevronRight className="h-5 w-5 text-muted-foreground" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <CardTitle className="text-sm sm:text-base flex items-center gap-2 text-foreground flex-wrap">
                              <span className="text-muted-foreground font-normal whitespace-nowrap">
                                Módulo {moduleIndex + 1}:
                              </span>
                              <span className="truncate">{module.title}</span>
                              {isModuleComplete && (
                                <CheckCircle2 className="h-4 w-4 sm:h-5 sm:w-5 text-success shrink-0" />
                              )}
                            </CardTitle>
                            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                              {module.lessons.length} lecciones
                              {isEnrolledOptimistic && (
                                <span className="ml-2">
                                  · {moduleCompletedLessons}/{module.lessons.length} completadas
                                </span>
                              )}
                            </p>
                          </div>
                        </div>
                      </div>
                    </CardHeader>
                  </button>

                  {isExpanded && (
                    <CardContent className="pt-0">
                      <div className="space-y-1 border-t border-border/50 pt-4">
                        {module.lessons.map((lesson, lessonIndex) => {
                          const isCompleted = completedSet.has(lesson.id)
                          // El acceso ya no lo da la inscripción, lo da la
                          // suscripción: el servidor manda la lista de
                          // lecciones abiertas y aquí solo se pinta.
                          const canAccess = unlocked.has(lesson.id)

                          return (
                            <Link
                              key={lesson.id}
                              href={canAccess ? `/learn/${formation.slug}/${lesson.id}` : "#"}
                              aria-disabled={!canAccess}
                              className={cn(
                                "flex items-center gap-3 rounded-lg p-3 transition-colors",
                                canAccess
                                  ? "hover:bg-primary/5"
                                  : "cursor-not-allowed opacity-70"
                              )}
                              onClick={(e) => {
                                if (canAccess) return
                                e.preventDefault()
                                if (!isLoggedIn) {
                                  router.push("/login")
                                  return
                                }
                                toast("Esta clase está en la suscripción", {
                                  description:
                                    "Desbloquea la formación completa desde el botón dorado.",
                                })
                              }}
                            >
                              <div
                                className={cn(
                                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-medium",
                                  isCompleted
                                    ? "bg-success-soft text-success-strong"
                                    : canAccess
                                    ? "bg-muted text-muted-foreground"
                                    : "bg-muted/60 text-muted-foreground/70"
                                )}
                              >
                                {isCompleted ? (
                                  <CheckCircle2 className="h-5 w-5" />
                                ) : (
                                  lessonIndex + 1
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className={cn(
                                  "font-medium truncate",
                                  isCompleted ? "text-muted-foreground" : "text-foreground"
                                )}>
                                  {lesson.title}
                                </p>
                                {/* Sin duración registrada (p. ej. vídeo de YouTube)
                                    no se muestra "0 min", que confunde. */}
                                {lesson.duration_seconds ? (
                                  <p className="text-sm text-muted-foreground">
                                    {formatDuration(lesson.duration_seconds)}
                                  </p>
                                ) : (
                                  <p className="text-sm text-muted-foreground">
                                    {lesson.video_url ? "Vídeo" : "Lectura"}
                                  </p>
                                )}
                              </div>
                              <div className="flex shrink-0 items-center gap-2">
                                {canAccess && !hasFullAccess && (
                                  <Badge
                                    variant="outline"
                                    className="border-primary/30 text-xs text-primary"
                                  >
                                    Gratis
                                  </Badge>
                                )}
                                {!canAccess && (
                                  <Lock
                                    className="h-4 w-4 text-muted-foreground"
                                    aria-label="Requiere suscripción"
                                  />
                                )}
                              </div>
                            </Link>
                          )
                        })}
                      </div>
                    </CardContent>
                  )}
                </Card>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}
