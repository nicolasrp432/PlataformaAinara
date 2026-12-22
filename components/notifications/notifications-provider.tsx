"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { createClient } from "@/lib/supabase/client"
import { playMessageChime } from "@/components/messages/audio-chime"

interface NotificationsContextValue {
  /** No leídas de cualquier tipo (campana). */
  unreadTotal: number
  /** No leídas de tipo `new_message` (badge de Mensajes). */
  unreadMessages: number
  refresh: () => void
  decrementUnread: () => void
  clearUnread: () => void

}

const FALLBACK: NotificationsContextValue = {
  unreadTotal: 0,
  unreadMessages: 0,
  refresh: () => {},
  decrementUnread: () => {},
  clearUnread: () => {},
}

const NotificationsContext = React.createContext<NotificationsContextValue | null>(null)

export function NotificationsProvider({
  userId,
  children,
}: {
  userId: string
  children: React.ReactNode
}) {
  const router = useRouter()
  const [unreadTotal, setUnreadTotal] = React.useState(0)
  const [unreadMessages, setUnreadMessages] = React.useState(0)
  const channelRef = React.useRef<ReturnType<ReturnType<typeof createClient>["channel"]> | null>(
    null
  )

  const seq = React.useRef(0)
  const refresh = React.useCallback(async () => {
    const request = ++seq.current
    const supabase = createClient()
    const base = () =>
      supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .is("read_at", null)

    const [total, messages] = await Promise.all([
      base(),
      supabase.rpc("mitra_unread_messages"),
    ])

    if (seq.current !== request) return
    if (!total.error) setUnreadTotal(total.count ?? 0)
    if (!messages.error) setUnreadMessages(Number(messages.data ?? 0))
    else if (messages.error.code === "PGRST202" || messages.error.code === "42883") {
      const fallback = await base().or("kind.eq.new_message,link.ilike.%/messages/%")
      if (!fallback.error && seq.current === request) setUnreadMessages(fallback.count ?? 0)
    }
  }, [userId])

  React.useEffect(() => {
    refresh()

    const supabase = createClient()
    const channel = supabase.channel(`notifications:${userId}`)

    channelRef.current = channel

    // 1. Escuchar cambios de PostgreSQL en notifications para este usuario
    channel.on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "notifications",
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        scheduleRefresh()
        const row = payload.new as {
          id?: string
          title?: string
          body?: string
          link?: string
          kind?: string
        }

        // Si es un nuevo mensaje, alertar con sonido y toast
        if (row.kind === "new_message" || (row.link && row.link.includes("/messages/"))) {
          if (document.visibilityState === "visible" && window.location.pathname === row.link) {
            if (row.id) supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id",row.id).eq("user_id",userId).then(() => refresh())
            return
          }
          playMessageChime()
          toast(row.title || "Nuevo mensaje recibido", {
            description: "Abre la conversación para leer el mensaje.",
            action: row.link
              ? {
                  label: "Ver chat",
                  onClick: () => router.push(row.link!),
                }
              : undefined,
          })
        }
      }
    )

    let timer: ReturnType<typeof setTimeout> | undefined
    function scheduleRefresh() {
      if (document.visibilityState !== "visible") return
      clearTimeout(timer)
      timer = setTimeout(refresh, 200)
    }
    channel
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "conversation_participants", filter: `user_id=eq.${userId}` }, scheduleRefresh)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, scheduleRefresh)
      .on("system", {}, event => {
        if (event.extension === "postgres_changes" && event.status === "ok") scheduleRefresh()
      })
      .subscribe()
    window.addEventListener("online", scheduleRefresh)
    document.addEventListener("visibilitychange", scheduleRefresh)

    return () => {
      window.removeEventListener("online", scheduleRefresh)
      document.removeEventListener("visibilitychange", scheduleRefresh)
      clearTimeout(timer)
      supabase.removeChannel(channel)
    }
  }, [userId, refresh, router])

  const decrementUnread = React.useCallback(() => {
    setUnreadTotal((n) => Math.max(0, n - 1))
  }, [])

  const clearUnread = React.useCallback(() => {
    setUnreadTotal(0)
    // Leer avisos en la campana no abre las conversaciones.
  }, [])

  const value = React.useMemo<NotificationsContextValue>(
    () => ({
      unreadTotal,
      unreadMessages,
      refresh,
      decrementUnread,
      clearUnread,
    }),
    [unreadTotal, unreadMessages, refresh, decrementUnread, clearUnread]
  )

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>
}

export function useNotifications(): NotificationsContextValue {
  return React.useContext(NotificationsContext) ?? FALLBACK
}
