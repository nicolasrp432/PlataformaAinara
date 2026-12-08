"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTransition } from "react"
import { toast } from "sonner"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Loader2, Trash2, MessageSquare, Send } from "lucide-react"
import { addProfileCommentAction, deleteProfileCommentAction } from "./actions"
import { getInitials } from "@/lib/utils"

interface ProfileComment {
  id: string
  content: string
  created_at: string
  author_id: string
  profiles: { id: string; full_name: string; avatar_url: string | null } | null
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
  })
}

interface ProfileWallProps {
  profileId: string
  initialComments: ProfileComment[]
  currentUserId: string | null
  currentUser?: {
    full_name: string
    avatar_url: string | null
  } | null
}

export function ProfileWall({
  profileId,
  initialComments,
  currentUserId,
  currentUser,
}: ProfileWallProps) {
  const router = useRouter()
  const [comments, setComments] = React.useState(initialComments)
  const [text, setText] = React.useState("")
  const [isPending, startTransition] = useTransition()

  React.useEffect(() => {
    setComments(initialComments)
  }, [initialComments])

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const trimmed = text.trim()
    if (!trimmed || !currentUserId) return

    const formData = new FormData()
    formData.set("content", trimmed)

    const optimistic: ProfileComment = {
      id: `temp-${Date.now()}`,
      content: trimmed,
      created_at: new Date().toISOString(),
      author_id: currentUserId,
      profiles: currentUser
        ? {
            id: currentUserId,
            full_name: currentUser.full_name,
            avatar_url: currentUser.avatar_url,
          }
        : null,
    }

    setComments((prev) => [optimistic, ...prev])
    setText("")

    startTransition(async () => {
      const result = await addProfileCommentAction(profileId, formData)
      if (result?.error) {
        toast.error(result.error)
        setComments((prev) => prev.filter((c) => c.id !== optimistic.id))
        setText(trimmed)
        return
      }
      toast.success("Mensaje publicado en el muro.")
      router.refresh()
    })
  }

  const handleDelete = (commentId: string) => {
    const previous = comments
    setComments((prev) => prev.filter((c) => c.id !== commentId))

    startTransition(async () => {
      const result = await deleteProfileCommentAction(commentId, profileId)
      if (result?.error) {
        toast.error(result.error)
        setComments(previous)
        return
      }
      router.refresh()
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-primary-strong" aria-hidden="true" />
          <h2 className="font-display text-xl font-medium text-foreground">Muro</h2>
        </div>
        <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold tabular-nums text-muted-foreground">
          {comments.length}
        </span>
      </div>

      {/* Formulario rápido */}
      {currentUserId && (
        <form onSubmit={handleSubmit} className="space-y-2.5">
          <Textarea
            name="content"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={2}
            placeholder="Deja un mensaje en el muro…"
            aria-label="Deja un mensaje en el muro"
            maxLength={1000}
            required
            disabled={isPending}
            className="min-h-[76px] resize-none rounded-2xl border-border/40 bg-secondary/50 px-3.5 py-2.5 text-sm focus-visible:bg-card"
          />
          <div className="flex items-center justify-between gap-2">
            {text.length > 0 ? (
              <span className="text-3xs tabular-nums text-muted-foreground">
                {text.length}/1000
              </span>
            ) : (
              <span />
            )}
            <Button
              type="submit"
              size="sm"
              disabled={isPending || !text.trim()}
              className="h-9 gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-accent"
            >
              {isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Publicar
            </Button>
          </div>
        </form>
      )}

      {/* Lista de comentarios */}
      {comments.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border/40 bg-secondary/30 py-8 text-center text-xs text-muted-foreground">
          Sé el primero en dejar un mensaje.
        </p>
      ) : (
        <div className="space-y-2.5">
          {comments.map((comment) => {
            const authorName = comment.profiles?.full_name ?? "Miembro"
            const isTemp = comment.id.startsWith("temp-")

            return (
              <article
                key={comment.id}
                className={`flex gap-3 rounded-2xl border border-border/30 bg-secondary/45 p-3.5 transition-opacity ${
                  isTemp ? "opacity-65" : ""
                }`}
              >
                <Link
                  href={`/u/${comment.author_id}`}
                  className="shrink-0"
                  aria-label={`Ver perfil de ${authorName}`}
                >
                  <Avatar className="h-8 w-8 ring-1 ring-primary/25">
                    <AvatarImage src={comment.profiles?.avatar_url ?? undefined} alt={authorName} />
                    <AvatarFallback className="bg-primary/15 text-xs font-semibold text-primary-strong">
                      {getInitials(authorName)}
                    </AvatarFallback>
                  </Avatar>
                </Link>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/u/${comment.author_id}`}
                      className="truncate text-xs font-semibold text-foreground hover:text-primary-strong transition-colors"
                    >
                      {authorName}
                    </Link>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="text-3xs text-muted-foreground">
                        {formatDate(comment.created_at)}
                      </span>
                      {currentUserId === comment.author_id && !isTemp && (
                        <button
                          type="button"
                          onClick={() => handleDelete(comment.id)}
                          aria-label="Eliminar mensaje"
                          title="Eliminar"
                          className="rounded-md p-1 text-muted-foreground/70 transition-colors hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-foreground/90">
                    {comment.content}
                  </p>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
