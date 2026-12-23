"use client"

import { useState, useTransition } from "react"
import { Trash2 } from "lucide-react"
import { AdminEmpty } from "@/components/admin/empty"
import { getInitials } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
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
    <>
      {initialComments.length === 0 ? (
        <AdminEmpty image={10} title="No hay comentarios aquí"><p>Prueba con otra búsqueda o cambia el origen.</p></AdminEmpty>
      ) : (
        <ul className="divide-y divide-hairline rounded-xl border border-hairline bg-card px-5 sm:px-6">
          {initialComments.map((comment) => {
            const authorName = comment.profiles?.full_name ?? "Usuario desconocido"
            const role = comment.profiles?.role
            const origin = comment.lessons
              ? [comment.lessons.title, comment.lessons.module?.formation?.title].filter(Boolean).join(" · ")
              : "Círculos"
            return (
              <li key={comment.id} className="flex items-start gap-3 py-5 sm:gap-4">
                <Avatar className="size-10 shrink-0">
                  <AvatarImage alt="" src={comment.profiles?.avatar_url ?? undefined} className="object-cover" />
                  <AvatarFallback className="bg-forest-soft text-sm font-semibold text-forest">{getInitials(authorName)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  <p className="text-sm text-muted-foreground">
                    <Link href={`/u/${comment.user_id}`} target="_blank" rel="noreferrer" className="text-base font-semibold text-forest underline-offset-4 hover:underline">
                      {authorName}
                    </Link>
                    {role === "admin" ? " · Administración" : role === "mentor" ? " · Mentoría" : ""}
                    {" · "}<time dateTime={comment.created_at}>{formatDate(comment.created_at)} UTC</time>
                  </p>
                  <p className="mt-1 whitespace-pre-wrap leading-relaxed text-forest">{comment.content}</p>
                  <p className="mt-1.5 text-sm text-muted-foreground">En {origin}</p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={isPending || deletingId === comment.id}
                  aria-label={`Eliminar comentario de ${comment.profiles?.full_name || "usuario"}`}
                  onClick={() => handleDelete(comment.id)}
                  className="size-11 shrink-0 rounded-full text-muted-foreground hover:bg-danger-soft hover:text-danger-strong"
                  title="Eliminar comentario"
                >
                  <Trash2 size={18} aria-hidden />
                </Button>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
