"use client"

import { useState, useTransition } from "react"
import { Trash2, MessageSquare, ExternalLink, Calendar } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { deleteCommentAdmin } from "./actions"
import Link from "next/link"

interface CommentProfile {
  full_name: string | null
  avatar_url: string | null
  role: string | null
}

interface CommentLesson {
  title: string
  module?: {
    formation?: {
      title: string
    }
  } | null
}

interface Comment {
  id: string
  content: string
  created_at: string
  user_id: string
  profiles: CommentProfile | null
  lessons: CommentLesson | null
}

export function CommentsClient({ initialComments }: { initialComments: Comment[] }) {
  const [isPending, startTransition] = useTransition()
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const handleDelete = (commentId: string) => {
    const item = initialComments.find(c => c.id === commentId)
    if (!item || isPending) return
    const author = item.profiles?.full_name || "Usuario"
    const origin = item.lessons?.title || "Comunidad"
    if (confirm(`¿Eliminar el comentario de ${author} en ${origin} y sus respuestas?\n\n«${item.content.slice(0, 130)}»`)) {
      setDeletingId(commentId)
      startTransition(async () => {
        try {
          const result = await deleteCommentAdmin(commentId)
          if (result.error) toast.error(result.error)
          else toast.success("Comentario eliminado")
        } catch { toast.error("No se pudo eliminar el comentario. Inténtalo de nuevo.") }
        finally { setDeletingId(null) }
      })
    }
  }

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString("es-ES", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: "UTC",
    })
  }

  return (
    <div className="space-y-6">
      {/* Comments List */}
      {initialComments.length === 0 ? (
        <Card className="border-dashed border-border/60">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <MessageSquare className="h-10 w-10 text-muted-foreground/40 mb-3" />
            <p className="font-medium text-muted-foreground">No se encontraron comentarios</p>
            <p className="text-sm text-muted-foreground/70 mt-1">
              Prueba con otra búsqueda o filtro.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {initialComments.map((comment) => {
            const isLessonComment = comment.lessons !== null
            const authorName = comment.profiles?.full_name ?? "Usuario Desconocido"
            const authorRole = comment.profiles?.role ?? "student"
            const lessonTitle = comment.lessons?.title
            // Safely grab formation title nested in module
            const formationTitle =
              comment.lessons?.module?.formation?.title || 
              "Formación"

            return (
              <Card
                key={comment.id}
                className="border-border/50 bg-card/60 backdrop-blur-md shadow-sm transition-[transform,background-color,border-color,color,box-shadow,opacity] hover:border-primary/20 hover:shadow-md"
              >
                <CardContent className="p-5 flex flex-col md:flex-row md:items-start gap-4">
                  {/* Avatar and metadata */}
                  <div className="flex md:flex-col items-center md:items-center gap-3 shrink-0 text-center md:w-32 min-w-0">
                    <Avatar className="h-10 w-10 border border-border">
                      <AvatarImage src={comment.profiles?.avatar_url ?? ""} className="object-cover" />
                      <AvatarFallback className="bg-primary/10 text-primary font-bold">
                        {authorName.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="text-left md:text-center min-w-0 flex-1">
                      <p className="font-semibold text-sm text-foreground truncate w-full" title={authorName}>
                        {authorName}
                      </p>
                      <Badge variant="secondary" className="mt-1 bg-primary/15 text-primary-strong text-xs uppercase font-bold tracking-wider px-2 py-0">
                        {authorRole === "admin" ? "Admin" : authorRole === "mentor" ? "Mentor" : "Alumno"}
                      </Badge>
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="flex-1 space-y-3 min-w-0">
                    {/* Origin Tag */}
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      {isLessonComment ? (
                        <>
                          <Badge variant="outline" className="text-primary-strong border-primary/20 bg-primary/5 text-xs">
                            Lección
                          </Badge>
                          <span className="truncate max-w-[200px] font-medium text-foreground" title={lessonTitle}>
                            {lessonTitle}
                          </span>
                          <span className="text-muted-foreground/60">•</span>
                          <span className="truncate max-w-[150px] italic">{formationTitle}</span>
                        </>
                      ) : (
                        <Badge variant="outline" className="text-primary-strong border-primary/30 bg-primary/10 text-xs">
                          Comunidad
                        </Badge>
                      )}
                      <span className="text-muted-foreground/60 ml-auto flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        <time dateTime={comment.created_at}>{formatDate(comment.created_at)} UTC</time>
                      </span>
                    </div>

                    {/* Content Text */}
                    <p className="text-foreground text-sm whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere]">
                      {comment.content}
                    </p>

                    {/* Actions Row */}
                    <div className="flex items-center gap-4 pt-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        asChild
                        className="text-xs text-muted-foreground hover:text-foreground h-8 px-2"
                      >
                        <Link href={`/u/${comment.user_id}`} target="_blank" rel="noreferrer" className="gap-1">
                          <ExternalLink className="h-3.5 w-3.5" />
                          Ver Perfil
                        </Link>
                      </Button>
                    </div>
                  </div>

                  {/* Delete Button */}
                  <div className="self-end md:self-start shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={isPending || deletingId === comment.id}
                      aria-label={`Eliminar comentario de ${comment.profiles?.full_name || "usuario"}`}
                      onClick={() => handleDelete(comment.id)}
                      className="text-danger-strong hover:text-danger-strong hover:bg-danger-soft size-11 rounded-lg"
                      title="Eliminar Comentario"
                    >
                      <Trash2 className="h-4.5 w-4.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
