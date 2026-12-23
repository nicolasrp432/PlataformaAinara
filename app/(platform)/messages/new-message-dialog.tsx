"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Loader2, PenSquare, Search, Users } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { getInitials, cn } from "@/lib/utils"
import { startConversationAction } from "./actions"

interface SearchResult {
  id: string
  full_name: string | null
  avatar_url: string | null
  level?: number
  allow_direct_messages?: boolean
}

export function NewMessageDialog({ currentUserId }: { currentUserId: string }) {
  const router = useRouter()
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const [results, setResults] = React.useState<SearchResult[]>([])
  const [searchFailed, setSearchFailed] = React.useState(false)
  const [isSearching, setIsSearching] = React.useState(false)
  const [isPending, startTransition] = React.useTransition()
  const [pendingUserId, setPendingUserId] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (!open) {
      setQuery("")
      setResults([])
      setPendingUserId(null)
    }
  }, [open])

  // Búsqueda con debounce sobre el endpoint existente
  React.useEffect(() => {
    const trimmed = query.trim()
    setSearchFailed(false)
    if (!trimmed || !open) {
      setResults([])
      setIsSearching(false)
      return
    }

    const controller = new AbortController()
    setResults([])
    setIsSearching(true)
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/users/search?q=${encodeURIComponent(trimmed)}`, {signal: controller.signal})
        if (!res.ok) throw new Error()
        if (!controller.signal.aborted) {
          const data = await res.json()
          if (controller.signal.aborted) return
          setResults(
            (data.users || []).filter((u: SearchResult) => u.id !== currentUserId && u.allow_direct_messages !== false)
          )
        }
      } catch {
        if (!controller.signal.aborted) setSearchFailed(true)
      } finally {
        if (!controller.signal.aborted) setIsSearching(false)
      }
    }, 300)

    return () => { clearTimeout(timer); controller.abort() }
  }, [open, query, currentUserId])

  const handleSelect = (userId: string) => {
    if (isPending) return
    setPendingUserId(userId)
    startTransition(async () => {
      try {
        const result = await startConversationAction(userId)
        if (result?.error) {
          toast.error(result.error)
        } else if (result?.conversationId) {
          setOpen(false)
          router.push(`/messages/${result.conversationId}`)
          router.refresh()
        }
      } catch {
        toast.error("No se pudo abrir la conversación. Vuelve a intentarlo.")
      } finally {
        setPendingUserId(null)
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="min-h-11 gap-2 rounded-full bg-[#f6d25c] shadow-none">
          <PenSquare className="h-3.5 w-3.5" />
          Nuevo mensaje
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nuevo mensaje</DialogTitle>
          <DialogDescription>
            Busca a la persona con quien quieres conversar.
          </DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Buscar por nombre"
            type="search"
            maxLength={80}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Busca por nombre..."
            className="min-h-11 rounded-full pl-9 pr-10 text-base"
            autoFocus
          />
          {isSearching && (
            <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-primary" />
          )}
        </div>

        <div aria-live="polite" aria-busy={isSearching} className="max-h-72 overflow-y-auto space-y-0.5 -mx-1 px-1">
          {!query.trim() && (
            <div className="text-center py-8 text-muted-foreground space-y-1">
              <Users className="h-8 w-8 mx-auto opacity-30 text-primary" />
              <p className="text-xs">
                Escribe un nombre para encontrar a otros exploradores.
              </p>
            </div>
          )}

          {searchFailed && (
            <p className="py-6 text-center text-sm text-danger-strong">
              No se pudo completar la búsqueda. Vuelve a escribir el nombre.
            </p>
          )}
          {query.trim() && !isSearching && !searchFailed && results.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              <p className="text-xs">No se encontraron usuarios.</p>
            </div>
          )}

          {results.map((user) => {
            const isThisPending = isPending && pendingUserId === user.id
            return (
              <button
                key={user.id}
                type="button"
                onClick={() => handleSelect(user.id)}
                disabled={isPending}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl p-3 text-left transition-colors",
                  "hover:bg-muted/50 disabled:opacity-60"
                )}
              >
                <Avatar className="h-9 w-9 shrink-0">
                  <AvatarImage src={user.avatar_url ?? undefined} />
                  <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                    {getInitials(user.full_name || "?")}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold truncate">{user.full_name}</p>
                  <p className="text-2xs text-muted-foreground">
                    Nivel {user.level || 1}
                  </p>
                </div>
                {isThisPending && (
                  <Loader2 className="h-4 w-4 animate-spin text-primary shrink-0" />
                )}
              </button>
            )
          })}
        </div>
      </DialogContent>
    </Dialog>
  )
}
