"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { createClient } from "@/lib/supabase/client"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import {
  ArrowLeft,
  Loader2,
  Send,
  MessageCircle,
  Check,
  CheckCheck,
  ChevronDown,
  Sparkles,
  Smile,
} from "lucide-react"
import {
  sendMessageAction,
  markConversationReadAction,
  getLatestMessagesAction,
  getOlderMessagesAction,
} from "../actions"
import { cursorOf, mergeMessages } from "@/components/messages/message-list"
import { useNotifications } from "@/components/notifications/notifications-provider"
import { getInitials, cn } from "@/lib/utils"

export interface Message {
  id: string
  sender_id: string
  body: string
  created_at: string
  profiles: { id: string; full_name: string; avatar_url: string | null } | null
}

interface MessagesThreadProps {
  conversationId: string
  currentUserId: string
  canViewProfile: boolean
  otherUser: {
    id: string
    full_name: string
    avatar_url: string | null
    last_read_at?: string | null
    allow_direct_messages?: boolean
  } | null
  initialMessages: Message[]
}

const QUICK_EMOJIS = ["✨", "🙏", "💛", "💡", "🔥", "👍"]
const ICEBREAKERS = [
  "¿Tienes unos minutos para escucharme?",
  "Te leí en Círculos. ¿Quieres que te escuche o prefieres ideas?",
  "¿Te apetece ensayar una conversación conmigo?",
]

function formatMessageTime(dateStr: string) {
  try {
    return new Date(dateStr).toLocaleTimeString("es-ES", {
      hour: "2-digit",
      minute: "2-digit",
    })
  } catch {
    return ""
  }
}

function formatDateSeparator(dateStr: string) {
  const d = new Date(dateStr)
  const now = new Date()
  const isToday =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear()

  if (isToday) return "Hoy"

  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)
  const isYesterday =
    d.getDate() === yesterday.getDate() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getFullYear() === yesterday.getFullYear()

  if (isYesterday) return "Ayer"

  return d.toLocaleDateString("es-ES", {
    weekday: "short",
    day: "numeric",
    month: "long",
  })
}

export function MessagesThread({
  conversationId,
  currentUserId,
  canViewProfile,
  otherUser,
  initialMessages,
}: MessagesThreadProps) {
  const router = useRouter()
  const disabled = otherUser?.allow_direct_messages === false
  const [messages, setMessages] = React.useState<Message[]>(initialMessages)
  const [body, setBody] = React.useState("")
  const [isPending, setIsPending] = React.useState(false)
  const [otherLastRead, setOtherLastRead] = React.useState<string | null>(
    otherUser?.last_read_at ?? null
  )
  const [otherOnline, setOtherOnline] = React.useState(false)
  const [isOtherTyping, setIsOtherTyping] = React.useState(false)
  const [showScrollBottom, setShowScrollBottom] = React.useState(false)

  const [hasOlder,setHasOlder] = React.useState(initialMessages.length >= 100)
  const [loadingOlder,setLoadingOlder] = React.useState(false)
  const pollCursorRef = React.useRef<{ created_at: string; id: string }>(initialMessages.length ? cursorOf(initialMessages[initialMessages.length - 1]) : { created_at: "1970-01-01T00:00:00.000Z",id: "00000000-0000-4000-8000-000000000000" })
  const messagesRef = React.useRef(messages)
  React.useEffect(() => { messagesRef.current = messages }, [messages])
  const sendingRef = React.useRef(false)
  const scrollAreaRef = React.useRef<HTMLDivElement>(null)
  const bottomRef = React.useRef<HTMLDivElement>(null)
  const textareaRef = React.useRef<HTMLTextAreaElement>(null)
  const typingTimeoutRef = React.useRef<NodeJS.Timeout | null>(null)
  const lastTypingBroadcastRef = React.useRef<number>(0)
  const channelRef = React.useRef<ReturnType<ReturnType<typeof createClient>["channel"]> | null>(
    null
  )

  const draftKey = `mitra:messages:${currentUserId}:${conversationId}`
  const retryId = React.useRef<string | null>(null)
  const [sendError, setSendError] = React.useState<string | null>(null)
  const [showEmojis, setShowEmojis] = React.useState(false)
  const [offline, setOffline] = React.useState(false)
  const [pendingId, setPendingId] = React.useState<string | null>(null)
  const { refresh } = useNotifications()
  const chatRef = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    const viewport = window.visualViewport
    const panel = chatRef.current?.closest<HTMLElement>(".messaging-workspace")
    if (!viewport || !panel) return
    const adjust = () => {
      if (viewport.height >= window.innerHeight - 80 || viewport.scale !== 1) {
        panel.style.removeProperty("height")
        panel.style.removeProperty("min-height")
      } else {
        const top = Math.max(0, panel.getBoundingClientRect().top - viewport.offsetTop)
        panel.style.minHeight = "0"
        panel.style.height = `${Math.max(160, viewport.height - top - 8)}px`
      }
    }
    viewport.addEventListener("resize", adjust)
    return () => {
      viewport.removeEventListener("resize", adjust)
      panel.style.removeProperty("height")
      panel.style.removeProperty("min-height")
    }
  }, [])
  const lastReceipt = React.useRef("")

  React.useEffect(() => {
    try {
      const draft = JSON.parse(sessionStorage.getItem(draftKey) ?? "{}")
      if (typeof draft.body === "string" && draft.body.length <= 2000) {
        setBody(draft.body)
        if (typeof draft.id === "string") retryId.current = draft.id
      }
    } catch { /* Optional, scoped to this tab. */ }
  }, [draftKey])

  function editBody(next: string, id: string | null = null) {
    retryId.current = id
    setBody(next)
    setSendError(null)
    try {
      if (next) sessionStorage.setItem(draftKey, JSON.stringify({ body: next, id }))
      else sessionStorage.removeItem(draftKey)
    } catch { /* Sending still works without web storage. */ }
  }

  const acknowledge = React.useCallback(() => {
    if (document.visibilityState !== "visible") return
    const area = scrollAreaRef.current
    if (!area || area.scrollHeight - area.scrollTop - area.clientHeight > 90) return
    const message = messagesRef.current.findLast(row => row.sender_id !== currentUserId)
    if (!message || lastReceipt.current === message.id) return
    lastReceipt.current = message.id
    markConversationReadAction(conversationId, message.created_at)
      .then(result => {
        if (result.error) lastReceipt.current = ""
        else refresh()
      })
      .catch(() => { lastReceipt.current = "" })
  }, [conversationId, currentUserId, refresh])

  // Desplazamiento automático al fondo
  const scrollToBottom = React.useCallback((behavior: ScrollBehavior = "smooth") => {
    const area = scrollAreaRef.current
    requestAnimationFrame(() => {
      area?.scrollTo({ top: area.scrollHeight, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : behavior })
      acknowledge()
    })
  }, [acknowledge])

  // Desplazarse al cargar
  React.useEffect(() => {
    scrollToBottom("auto")
  }, [scrollToBottom])

  // Detectar si el usuario ha hecho scroll hacia arriba
  const handleScroll = () => {
    if (!scrollAreaRef.current) return
    const { scrollTop, scrollHeight, clientHeight } = scrollAreaRef.current
    const distanceToBottom = scrollHeight - scrollTop - clientHeight
    setShowScrollBottom(distanceToBottom > 90)
    if (distanceToBottom <= 90) acknowledge()
  }

  // ── Multi-Transport Realtime Engine ──────────────────────────────────────
  React.useEffect(() => {
    const supabase = createClient()
    const channel = supabase.channel(`chat:${conversationId}`, {
      config: { private: true, broadcast: { self: false }, presence: { key: currentUserId } },
    })

    channelRef.current = channel

    // 2. Transporte Broadcast: Indicador de escritura
    channel.on("broadcast", { event: "typing" }, (event) => {
      const payload = event.payload as { userId: string }
      if (payload.userId === otherUser?.id) {
        setIsOtherTyping(true)
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
        typingTimeoutRef.current = setTimeout(() => {
          setIsOtherTyping(false)
        }, 3000)
      }
    })

    // 3. Transporte Broadcast: Recibo de lectura
    channel.on("broadcast", { event: "read" }, (event) => {
      const payload = event.payload as { readAt: string; userId: string }
      if (payload.userId === otherUser?.id) {
        setOtherLastRead(payload.readAt)
      }
    })

    // 4. Transporte Postgres Changes (respaldo de persistencia en base de datos)
    channel.on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter: `conversation_id=eq.${conversationId}`,
      },
      async (payload) => {
        const raw = payload.new as {
          id: string
          conversation_id: string
          sender_id: string
          body: string
          created_at: string
        }
        if (!active || raw.conversation_id !== conversationId) return
        const area = scrollAreaRef.current
        const pinned = !area || area.scrollHeight - area.scrollTop - area.clientHeight < 90
        const item = { ...raw, profiles: raw.sender_id === currentUserId ? null : otherUser }
        setMessages(prev => mergeMessages(prev, [item]))
        if (pinned) scrollToBottom("auto")
      }
    )

    channel.on("presence", { event: "sync" }, () => {
      setOtherOnline(Boolean(otherUser && channel.presenceState()[otherUser.id]?.length))
    })
    channel.on("postgres_changes", { event: "UPDATE", schema: "public", table: "conversation_participants", filter: `conversation_id=eq.${conversationId}` }, payload => {
      const row = payload.new as { user_id: string; last_read_at: string | null }
      if (row.user_id === otherUser?.id) setOtherLastRead(row.last_read_at)
    })
    // 5. Smart Polling & Tab Focus Synchronization
    let active = true
    let connected = false
    let syncing = false
    const syncLatest = async () => {
      if (syncing || !active || document.visibilityState !== "visible") return
      syncing = true
      try {
        for (let page = 0; page < 5 && active; page++) {
          const res = await getLatestMessagesAction(conversationId,pollCursorRef.current)
          if (!active) break
          setOffline(Boolean(res.error))
          if (res.error || !res.messages.length) break
          const received = res.messages as unknown as Message[]
          pollCursorRef.current = cursorOf(received.at(-1)!)
          const area = scrollAreaRef.current
          const pinned = !area || area.scrollHeight - area.scrollTop - area.clientHeight < 90
          setMessages(prev => mergeMessages(prev, received))
          if (pinned) scrollToBottom("auto")
          if (res.messages.length < 50) break
        }
      } catch { if (active) setOffline(true) }
      finally { syncing = false }
    }

    // Joining a private channel can precede the database subscription.
    // Read the gap again when Postgres Changes confirms delivery is ready.
    channel.on("system", {}, event => {
      if (!active || event.extension !== "postgres_changes") return
      connected = event.status === "ok"
      if (connected) void syncLatest()
    })
    channel.subscribe(status => {
      if (!active) return
      if (status === "SUBSCRIBED") {
        void channel.track({ userId: currentUserId })
      } else {
        connected = false
        setOtherOnline(false)
      }
    })

    const handleFocus = () => {
      if (document.visibilityState !== "visible") return
      syncLatest()
      acknowledge()
    }

    window.addEventListener("online", handleFocus)
    window.addEventListener("focus", handleFocus)
    document.addEventListener("visibilitychange", handleFocus)

    let lastPoll = Date.now()
    const pollInterval = setInterval(() => {
      if (document.visibilityState === "visible" && (!connected || Date.now() - lastPoll >= 30_000)) {
        lastPoll = Date.now()
        acknowledge()
        syncLatest()
      }
    }, 5000)

    return () => {
      active = false
      supabase.removeChannel(channel)
      window.removeEventListener("online", handleFocus)
      window.removeEventListener("focus", handleFocus)
      document.removeEventListener("visibilitychange", handleFocus)
      clearInterval(pollInterval)
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
    }
  }, [conversationId, currentUserId, otherUser, scrollToBottom, acknowledge])

  const loadOlder = async () => {
    const first = messagesRef.current.find(message => message.id !== pendingId)
    if (!first || loadingOlder) return
    setLoadingOlder(true)
    const area = scrollAreaRef.current
    const oldHeight = area?.scrollHeight ?? 0
    const oldTop = area?.scrollTop ?? 0
    try {
      const result = await getOlderMessagesAction(conversationId, cursorOf(first))
      if (result.error) { toast.error(result.error); return }
      setHasOlder(result.messages.length === 50)
      setMessages(prev => { const ids = new Set(prev.map(message => message.id)); return [...(result.messages as unknown as Message[]).filter(message => !ids.has(message.id)),...prev] })
      requestAnimationFrame(() => { if (area) area.scrollTop = oldTop + area.scrollHeight - oldHeight })
    } catch { toast.error("No se pudieron cargar los mensajes anteriores.") }
    finally { setLoadingOlder(false) }
  }

  // Difundir evento de escritura
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    editBody(e.target.value)
    e.target.style.height = "auto"
    e.target.style.height = `${Math.min(e.target.scrollHeight,128)}px`

    const now = Date.now()
    if (now - lastTypingBroadcastRef.current > 1500) {
      lastTypingBroadcastRef.current = now
      channelRef.current?.send({
        type: "broadcast",
        event: "typing",
        payload: { userId: currentUserId },
      })
    }
  }

  // Enviar mensaje
  const handleSendText = async (textToSend: string) => {
    const trimmed = textToSend.trim()
    if (disabled || !trimmed || sendingRef.current || trimmed.length > 2000) return
    const id = retryId.current ?? crypto.randomUUID()
    sendingRef.current = true
    editBody(textToSend, id)
    setPendingId(id)
    setIsPending(true)
    setShowEmojis(false)
    const optimistic: Message = {
      id, sender_id: currentUserId, body: trimmed, created_at: new Date().toISOString(), profiles: null,
    }
    setMessages(prev => mergeMessages(prev, [optimistic]))
    scrollToBottom("smooth")
    const formData = new FormData()
    formData.set("body", trimmed)
    formData.set("id", id)
    formData.set("owner", currentUserId)
    let failure = "No se pudo confirmar el envío. Vuelve a intentarlo."
    try {
      const result = await sendMessageAction(conversationId, formData)
      if (!result.message) {
        failure = result.error ?? failure
        throw new Error()
      }
      setMessages(prev => mergeMessages(prev, [result.message as Message]))
      editBody("")
      if (textareaRef.current) textareaRef.current.style.height = ""
    } catch {
      setSendError(failure)
      setMessages(prev => prev.filter(row => row.id !== id))
    } finally {
      sendingRef.current = false
      setIsPending(false)
      setPendingId(null)
      requestAnimationFrame(() => textareaRef.current?.focus())
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      handleSendText(body)
    }
  }

  const handleQuickEmoji = (emoji: string) => {
    if (body.length + emoji.length <= 2000) editBody(body + emoji)
    setShowEmojis(false)
    textareaRef.current?.focus()
  }

  return (
    <div ref={chatRef} className="flex flex-col h-full w-full bg-[#f5f8f3] overflow-hidden relative">
      {/* ── Header del hilo ─────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-[#dee5da] bg-card shrink-0 sm:px-4 sm:py-3 z-10">
        <div className="flex items-center gap-3 min-w-0">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => router.push("/messages")}
            className="@min-[660px]:hidden min-h-11 min-w-11 text-muted-foreground hover:text-foreground shrink-0 rounded-lg -ml-1"
            aria-label="Volver a la lista de mensajes"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>

          {otherUser ? (
            <Link
              href={canViewProfile ? `/u/${otherUser.id}?thread=${conversationId}` : "/billing?reason=access&from=%2Ftaberna"}
              className="flex items-center gap-3 min-w-0 group hover:opacity-90 transition-opacity"
              title={canViewProfile ? "Ver perfil" : "El perfil requiere acceso completo"}
            >
              <div className="relative shrink-0">
                <Avatar className="h-9 w-9 ring-1 ring-border group-hover:ring-primary/40 transition-colors">
                  <AvatarImage src={otherUser.avatar_url ?? undefined} />
                  <AvatarFallback className="text-xs bg-primary/10 text-primary font-semibold">
                    {getInitials(otherUser.full_name ?? "?")}
                  </AvatarFallback>
                </Avatar>
                {otherOnline && <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-success-solid ring-2 ring-background" />}
              </div>
              <div className="min-w-0">
                <span className="text-sm font-bold truncate block group-hover:text-primary transition-colors leading-tight text-foreground">
                  {otherUser.full_name}
                </span>
                <span className="text-xs text-muted-foreground block leading-tight flex items-center gap-1 mt-0.5">
                  <span>{!canViewProfile ? "Perfil · Requiere acceso completo" : otherOnline ? "En línea · Ver perfil" : "Ver perfil"}</span>
                </span>
              </div>
            </Link>
          ) : (
            <div className="flex items-center gap-2.5">
              <Avatar className="h-9 w-9 shrink-0">
                <AvatarFallback className="text-xs bg-muted">?</AvatarFallback>
              </Avatar>
              <span className="text-sm font-bold">Conversación</span>
            </div>
          )}
        </div>
      </div>

      {offline && <div role="status" className="bg-warning-soft px-4 py-2 text-xs text-warning-strong">Sin conexión. Reintentando…</div>}
      {/* ── Lista de mensajes ───────────────────────────────────────────── */}
      <div
        ref={scrollAreaRef}
        onScroll={handleScroll}
        className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 [overflow-anchor:none]"
      >
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center py-3 text-center text-muted-foreground space-y-3 [overflow-wrap:anywhere] sm:py-8 sm:px-4">
            <div className="h-14 w-14 rounded-3xl bg-[#eee9f9] text-[#49405d] flex items-center justify-center">
              <MessageCircle className="h-7 w-7" />
            </div>
            <div className="max-w-sm">
              <p className="text-sm font-bold text-foreground">
                Inicia una conversación con {otherUser?.full_name ?? "este explorador"}
              </p>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                Pregunta si es buen momento para hablar. Respeta sus límites y evita compartir detalles de otras personas.
              </p>
            </div>

            {/* Sugerencias de apertura */}
            <div className="pt-2 w-full max-w-sm space-y-2">
              <p className="text-xs font-semibold text-muted-foreground/80 uppercase tracking-wider text-left pl-1">
                Elige una frase y adáptala
              </p>
              <div className="flex flex-col gap-1.5">
                {ICEBREAKERS.map((text, i) => (
                  <button
                    key={i}
                    type="button"
                    disabled={disabled || isPending || Boolean(body)}
                    onClick={() => { editBody(text); textareaRef.current?.focus() }}
                    className="min-h-11 w-full text-left text-sm px-3.5 py-2 rounded-2xl bg-card hover:bg-[#dfeee0] border border-[#dee5da] text-[#193f38] transition-colors disabled:opacity-60 flex items-center justify-between group"
                  >
                    <span>{text}</span>
                    <Sparkles className="h-3 w-3 opacity-0 group-hover:opacity-100 text-primary transition-opacity shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {hasOlder && <div className="flex justify-center py-3"><Button variant="outline" size="sm" onClick={loadOlder} disabled={loadingOlder}>{loadingOlder ? "Cargando…" : "Cargar mensajes anteriores"}</Button></div>}

        {/* Agrupación de mensajes con separadores de fecha */}
        {messages.map((msg, index) => {
          const isOwn = msg.sender_id === currentUserId
          const prevMsg = messages[index - 1]
          const isFirstOfDay =
            !prevMsg ||
            new Date(prevMsg.created_at).toDateString() !==
              new Date(msg.created_at).toDateString()

          // Determinar estado de lectura para mensajes propios
          const isRead =
            isOwn &&
            otherLastRead &&
            new Date(otherLastRead).getTime() >= new Date(msg.created_at).getTime()

          return (
            <React.Fragment key={msg.id}>
              {isFirstOfDay && (
                <div className="flex justify-center my-3">
                  <span className="text-xs px-3 py-0.5 rounded-full bg-muted/60 text-muted-foreground border border-border/40 font-medium shadow-2xs">
                    {formatDateSeparator(msg.created_at)}
                  </span>
                </div>
              )}

              <div
                className={cn(
                  "flex gap-2.5 items-end",
                  isOwn ? "flex-row-reverse" : "flex-row"
                )}
              >
                {!isOwn && (
                  <Avatar className="h-7 w-7 shrink-0 ring-1 ring-border/50 mb-0.5">
                    <AvatarImage src={msg.profiles?.avatar_url ?? otherUser?.avatar_url ?? undefined} />
                    <AvatarFallback className="text-xs bg-primary/10 text-primary font-semibold">
                      {getInitials(msg.profiles?.full_name ?? otherUser?.full_name ?? "?")}
                    </AvatarFallback>
                  </Avatar>
                )}

                <div
                  className={cn(
                    "max-w-[82%] sm:max-w-[70%] group flex flex-col",
                    isOwn ? "items-end" : "items-start"
                  )}
                >
                  <div
                    className={cn(
                      "px-4 py-2.5 text-sm leading-relaxed shadow-xs relative break-words select-text",
                      isOwn
                        ? "bg-[#193f38] text-white rounded-2xl rounded-br-xs font-normal"
                        : "bg-card text-foreground border border-[#dee5da] rounded-2xl rounded-bl-xs"
                    )}
                  >
                    <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{msg.body}</p>
                  </div>

                  {/* Metadatos: Hora y Doble Check */}
                  <div
                    className={cn(
                      "flex items-center gap-1 mt-1 px-1 text-xs font-medium",
                      isOwn ? "text-muted-foreground" : "text-muted-foreground/80"
                    )}
                  >
                    <span>{formatMessageTime(msg.created_at)}</span>
                    {pendingId === msg.id ? <span role="status">Enviando…</span> : isOwn && (
                      <span
                        title={isRead ? "Leído" : "Enviado"}
                        className={cn(
                          "inline-flex items-center",
                          isRead ? "text-primary font-bold" : "text-muted-foreground/60"
                        )}
                      >
                        {isRead ? (
                          <CheckCheck className="h-3.5 w-3.5" />
                        ) : (
                          <Check className="h-3 w-3" />
                        )}
                        <span className="ml-1 text-muted-foreground">{isRead ? "Leído" : "Enviado"}</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </React.Fragment>
          )
        })}

        {/* Indicador de escritura */}
        {isOtherTyping && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground px-2 pt-1 animate-fadeIn">
            <Avatar className="h-5 w-5 shrink-0 ring-1 ring-border">
              <AvatarImage src={otherUser?.avatar_url ?? undefined} />
              <AvatarFallback className="text-xs">
                {getInitials(otherUser?.full_name ?? "?")}
              </AvatarFallback>
            </Avatar>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-muted/60 border border-border/40 text-xs font-medium">
              <span>{otherUser?.full_name?.split(" ")[0]} está escribiendo</span>
              <span className="flex gap-0.5">
                <span className="h-1 w-1 rounded-full bg-primary animate-bounce [animation-delay:-0.3s]" />
                <span className="h-1 w-1 rounded-full bg-primary animate-bounce [animation-delay:-0.15s]" />
                <span className="h-1 w-1 rounded-full bg-primary animate-bounce" />
              </span>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Botón flotante para saltar al fondo si hay scroll */}
      {showScrollBottom && (
        <button
          type="button"
          onClick={() => scrollToBottom("smooth")}
          className="absolute bottom-24 right-6 h-11 w-11 rounded-full bg-card border border-border shadow-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:border-primary/40 transition-all z-20"
          aria-label="Ir al último mensaje"
        >
          <ChevronDown className="h-4 w-4" />
        </button>
      )}

      {disabled ? (
        <p className="border-t bg-card p-4 text-sm text-muted-foreground" role="status">
          Esta persona ha desactivado los mensajes privados. Puedes consultar el historial.
        </p>
      ) : <div className="p-2 sm:p-3 border-t border-[#dee5da] bg-card shrink-0 space-y-2">
        {sendError && <p role="alert" className="text-sm text-destructive">{sendError}</p>}
        {showEmojis && <div className="flex flex-wrap items-center gap-1 px-1">
          <span className="text-xs text-muted-foreground/70 mr-1 font-medium hidden sm:inline">
            Reacción rápida:
          </span>
          {QUICK_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => handleQuickEmoji(emoji)}
              className="min-h-11 min-w-11 text-lg px-2 py-0.5 rounded-lg hover:bg-muted/60 transition-colors active:scale-95"
            >
              {emoji}
            </button>
          ))}
        </div>}

        {/* Caja de redacción con botón de envío */}
        <div className="flex gap-2 items-end">
          <Button type="button" className="h-11 w-11 shrink-0" variant="ghost" size="icon"
            disabled={isPending} aria-label="Reacciones rápidas" aria-expanded={showEmojis}
            onClick={() => setShowEmojis(value => !value)}><Smile /></Button>
          <Textarea
            readOnly={isPending}
            ref={textareaRef}
            aria-label="Escribe un mensaje"
            value={isPending ? "" : body}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            rows={1}
            placeholder="Escribe un mensaje…"
            maxLength={2000}
            className="min-w-0 flex-1 resize-none bg-card border-[#b8c5bd] text-base min-h-[44px] max-h-32 rounded-xl px-3.5 py-2.5 focus-visible:ring-primary/20 leading-relaxed"
          />
          <Button
            type="button"
            size="icon"
            onClick={() => handleSendText(body)}
            disabled={!body.trim() || isPending}
            className="shrink-0 h-11 w-11 rounded-full bg-[#ffdc68] font-medium"
            aria-label={sendError ? "Reintentar envío" : "Enviar mensaje privado"}
            title="Enviar mensaje (Enter)"
          >
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin text-primary-foreground" />
            ) : (
              <Send className="h-4 w-4 text-primary-foreground" />
            )}
          </Button>
        </div>
      </div>}
    </div>
  )
}
