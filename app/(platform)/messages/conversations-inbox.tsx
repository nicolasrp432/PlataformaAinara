"use client"

import * as React from "react"
import Link from "next/link"
import { createClient } from "@/lib/supabase/client"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Input } from "@/components/ui/input"
import { MessagesSquare, Search, Inbox } from "lucide-react"
import { getInitials, cn } from "@/lib/utils"
import { listConversationsAction } from "./actions"
import { NewMessageDialog } from "./new-message-dialog"

export interface ConversationItem {
  conversationId: string
  otherUser: {
    id: string
    full_name: string
    avatar_url: string | null
  } | null
  lastMessage: {
    body: string
    created_at: string
    sender_id: string
  } | null
  unreadCount: number
  lastMessageAt: string | null
}

interface ConversationsInboxProps {
  initialConversations: ConversationItem[]
  initialMore: boolean
  initialFailed: boolean
  currentUserId: string
  activeConversationId?: string
}

function formatRelativeTime(dateStr?: string | null) {
  if (!dateStr) return ""
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return "Ahora"
  if (mins < 60) return `${mins}m`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.floor(hours / 24)
  if (days === 1) return "Ayer"
  if (days < 7) return `${days}d`
  return new Date(dateStr).toLocaleDateString("es-ES", {
    month: "short",
    day: "numeric",
  })
}

export function ConversationsInbox({
  initialConversations,
  initialMore,
  initialFailed,
  currentUserId,
  activeConversationId,
}: ConversationsInboxProps) {
  const [conversations, setConversations] =
    React.useState<ConversationItem[]>(initialConversations)
  const [search, setSearch] = React.useState("")

  const [more, setMore] = React.useState(initialMore)
  const [failed, setFailed] = React.useState(initialFailed)
  const [busy, setBusy] = React.useState(false)
  const [syncedAt, setSyncedAt] = React.useState<Date | null>(null)
  const viewport = React.useRef<HTMLDivElement>(null)
  const request = React.useRef(0)
  const offset = React.useRef(initialConversations.length)
  const restore = React.useRef(0)
  const restoreDepth = React.useRef(0)
  const key = `mitra:messages:${currentUserId}:inbox`

  React.useEffect(() => {
    if (!initialFailed) setSyncedAt(new Date())
    try {
      const state = JSON.parse(sessionStorage.getItem(key) ?? "{}")
      if (typeof state.search === "string") setSearch(state.search.slice(0, 100))
      if (Number.isFinite(state.scroll)) restore.current = state.scroll
      if (Number.isSafeInteger(state.depth)) restoreDepth.current = state.depth
      if (viewport.current && !state.search) viewport.current.scrollTop = restore.current
    } catch { /* Optional, scoped to this tab. */ }
  }, [key, initialFailed])

  function rememberView() {
    try {
      sessionStorage.setItem(key, JSON.stringify({ search, scroll: viewport.current?.scrollTop ?? 0, depth: offset.current }))
    } catch { /* Navigation still works when storage is disabled. */ }
  }

  const load = React.useCallback(async (mode: "search" | "more" | "refresh") => {
    if (mode === "refresh" && (document.visibilityState !== "visible" || !viewport.current?.clientHeight)) return
    const seq = ++request.current
    const start = mode === "more" ? offset.current : 0
    if (mode !== "refresh") setBusy(true)
    try {
      const result = await listConversationsAction(currentUserId, search.trim(), start)
      if (seq !== request.current) return
      if ("error" in result) throw new Error()
      const rows = [...result.conversations]
      let hasMore = result.more
      // Only fetch the extra pages a returning reader had actually opened.
      while (mode === "search" && hasMore && rows.length < restoreDepth.current) {
        const extra = await listConversationsAction(currentUserId, search.trim(), rows.length)
        if (seq !== request.current) return
        if ("error" in extra || !extra.conversations.length) break
        rows.push(...extra.conversations)
        hasMore = extra.more
      }
      setConversations(prev => {
        if (mode === "search" || (mode === "refresh" && !result.more)) return rows
        const seen = new Set(rows.map(row => row.conversationId))
        const older = prev.filter(row => !seen.has(row.conversationId))
        return mode === "more" ? [...older, ...rows] : [...rows, ...older]
      })
      if (mode !== "refresh" || offset.current <= 30 || !result.more) {
        setMore(hasMore)
        offset.current = start + rows.length
      }
      setFailed(false)
      setSyncedAt(new Date())
      if (mode === "search" && restore.current) {
        requestAnimationFrame(() => { if (viewport.current) viewport.current.scrollTop = restore.current })
      }
    } catch {
      if (seq === request.current) setFailed(true)
    } finally {
      if (seq === request.current) setBusy(false)
    }
  }, [currentUserId, search])

  React.useEffect(() => {
    request.current++
    const timer = setTimeout(() => load("search"), 300)
    return () => clearTimeout(timer)
  }, [load])

  const refreshInbox = React.useRef(load)
  React.useEffect(() => { refreshInbox.current = load }, [load])

  React.useEffect(() => {
    const supabase = createClient()
    let connected = false
    let debounce: ReturnType<typeof setTimeout> | undefined
    const schedule = () => {
      clearTimeout(debounce)
      debounce = setTimeout(() => refreshInbox.current("refresh"), 450)
    }
    const channel = supabase.channel(`inbox:${currentUserId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, schedule)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "conversation_participants", filter: `user_id=eq.${currentUserId}` }, schedule)
      .on("system", {}, event => {
        if (event.extension !== "postgres_changes") return
        connected = event.status === "ok"
        if (connected) schedule()
      })
      .subscribe(status => { if (status !== "SUBSCRIBED") connected = false })
    let lastPoll = Date.now()
    const interval = setInterval(() => {
      if (connected && Date.now() - lastPoll < 60_000) return
      lastPoll = Date.now()
      schedule()
    }, 15_000)
    window.addEventListener("focus", schedule)
    window.addEventListener("online", schedule)
    document.addEventListener("visibilitychange", schedule)
    return () => {
      clearTimeout(debounce)
      clearInterval(interval)
      window.removeEventListener("focus", schedule)
      window.removeEventListener("online", schedule)
      document.removeEventListener("visibilitychange", schedule)
      supabase.removeChannel(channel)
    }
  }, [currentUserId])

  return (
    <div className="flex flex-col h-full bg-card border-r border-[#dee5da] overflow-hidden">
      {/* ── Cabecera de la bandeja ──────────────────────────────────── */}
      <div className="p-3 sm:p-4 border-b border-[#dee5da] shrink-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex size-10 items-center justify-center rounded-xl bg-[#dfeee0]">
              <MessagesSquare aria-hidden className="size-5 text-[#193f38]" />
            </div>
            <div>
              <h1 className="font-display text-2xl leading-tight tracking-tight text-[#193f38]">
                Mensajes
              </h1>
              <p className="text-xs text-muted-foreground leading-tight">
                Conversaciones privadas
              </p>
            </div>
          </div>
          <NewMessageDialog currentUserId={currentUserId} />
        </div>

        {/* Buscador de chats */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          <Input
            type="search"
            aria-label="Buscar conversaciones"
            value={search}
            maxLength={100}
            onChange={(e) => {
              restore.current = 0
              restoreDepth.current = 0
              if (viewport.current) viewport.current.scrollTop = 0
              setSearch(e.target.value)
              setConversations([])
              setBusy(true)
              setMore(false)
            }}
            placeholder="Buscar por persona o mensaje…"
            className="min-h-11 pl-9 pr-3 text-base rounded-full bg-card border-[#b8c5bd]"
          />
        </div>
      </div>

      {failed && (
        <div role="status" className="bg-warning-soft px-4 py-2 text-xs text-warning-strong">
          No se pudo actualizar. {syncedAt && `Última sincronización a las ${syncedAt.toLocaleTimeString("es-ES")}.`}
          <button type="button" className="min-h-11 px-2 font-semibold underline" onClick={() => load("refresh")}>Reintentar</button>
        </div>
      )}
      {/* ── Lista de conversaciones con scroll ──────────────────────── */}
      <div ref={viewport} aria-busy={busy} className="flex-1 overflow-y-auto divide-y divide-border/30 px-2 py-1.5 space-y-0.5">
        {(busy || failed) && !conversations.length ? (busy ? <p className="p-4 text-sm">Buscando…</p> : null) : conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 px-4 text-center text-muted-foreground space-y-3 [overflow-wrap:anywhere]">
            <div className="size-12 rounded-2xl bg-[#dfeee0] flex items-center justify-center">
              <Inbox className="size-5 text-[#193f38]" />
            </div>
            {search.trim() ? (
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Sin resultados para &ldquo;{search}&rdquo;
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Prueba buscando por otro nombre o limpia el filtro.
                </p>
              </div>
            ) : (
              <div>
                <p className="text-sm font-semibold text-foreground">
                  No tienes conversaciones todavía
                </p>
                <p className="text-xs text-muted-foreground mt-0.5 max-w-[200px] mx-auto leading-relaxed">
                  Inicia un chat desde el botón &ldquo;Nuevo mensaje&rdquo; o visitando el perfil de otro explorador.
                </p>
              </div>
            )}
          </div>
        ) : (
          conversations.map((conv) => {
            const isSelected = activeConversationId === conv.conversationId
            return (
              <Link
                key={conv.conversationId}
                prefetch={false}
                aria-current={isSelected ? "page" : undefined}
                onClick={rememberView}
                href={`/messages/${conv.conversationId}`}
                className={cn(
                  "flex items-center gap-3 p-3 rounded-xl transition-all duration-150 relative group",
                  isSelected
                    ? "bg-[#dfeee0] border border-transparent"
                    : "hover:bg-muted/50 border border-transparent hover:border-border/40"
                )}
              >
                {/* Avatar con fallback */}
                <div className="relative shrink-0">
                  <Avatar className="h-11 w-11 ring-1 ring-border/80 group-hover:ring-primary/40 transition-colors">
                    <AvatarImage src={conv.otherUser?.avatar_url ?? undefined} />
                    <AvatarFallback className="text-xs bg-primary/10 text-primary font-semibold">
                      {getInitials(conv.otherUser?.full_name ?? "?")}
                    </AvatarFallback>
                  </Avatar>
                  {conv.unreadCount > 0 && (
                    <span aria-label={`${conv.unreadCount} mensajes sin leer`} className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-bold text-primary-foreground shadow-xs ring-2 ring-background">
                      {conv.unreadCount > 9 ? "9+" : conv.unreadCount}
                    </span>
                  )}
                </div>

                {/* Contenido */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1 mb-0.5">
                    <span
                      className={cn(
                        "text-sm truncate leading-tight",
                        isSelected || conv.unreadCount > 0
                          ? "font-bold text-foreground"
                          : "font-semibold text-foreground/90"
                      )}
                    >
                      {conv.otherUser?.full_name ?? "Explorador"}
                    </span>
                    {conv.lastMessageAt && (
                      <span className="text-xs text-muted-foreground shrink-0 font-medium">
                        {formatRelativeTime(conv.lastMessageAt)}
                      </span>
                    )}
                  </div>

                  {conv.lastMessage ? (
                    <p
                      className={cn(
                        "text-sm truncate leading-snug",
                        conv.unreadCount > 0
                          ? "font-medium text-foreground"
                          : "text-foreground/80"
                      )}
                    >
                      {conv.lastMessage.sender_id === currentUserId ? "Tú: " : ""}
                      {conv.lastMessage.body}
                    </p>
                  ) : (
                    <p className="text-xs text-[#416857] italic truncate leading-snug">
                      Conversación iniciada
                    </p>
                  )}
                </div>
              </Link>
            )
          })
        )}
        {more && <button className="min-h-11 w-full text-sm font-semibold text-primary-strong" type="button" disabled={busy} onClick={() => load("more")}>
          {busy ? "Cargando…" : "Más conversaciones"}
        </button>}
      </div>
    </div>
  )
}
