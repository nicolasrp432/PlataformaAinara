import "server-only"
import { createClient } from "@/lib/supabase/server"
import { listConversations } from "@/lib/services/messaging"
import type { ConversationItem } from "./conversations-inbox"

interface InboxRow {
  conversation_id: string
  last_message_at: string | null
  other_id: string | null
  full_name: string | null
  avatar_url: string | null
  body: string | null
  created_at: string | null
  sender_id: string | null
  unread_count: number
}

export async function inboxPage(userId: string, search = "", offset = 0) {
  const client = await createClient()
  const { data, error } = await client.rpc("mitra_inbox_page", { p_search: search, p_offset: offset })
  // Keep the existing inbox usable while the migration rolls out.
  if (error?.code === "PGRST202" || error?.code === "42883") {
    const query = search.trim().toLowerCase()
    const rows = (await listConversations(userId)).filter(row => !query ||
      row.otherUser?.full_name?.toLowerCase().includes(query) ||
      row.lastMessage?.body.toLowerCase().includes(query))
    return { conversations: rows.slice(offset, offset + 30), more: rows.length > offset + 30 }
  }
  if (error) throw new Error("No se pudo actualizar la bandeja.")
  const rows = (data ?? []) as InboxRow[]
  const conversations: ConversationItem[] = rows.slice(0, 30).map(row => ({
    conversationId: row.conversation_id,
    lastMessageAt: row.last_message_at,
    unreadCount: Number(row.unread_count),
    otherUser: row.other_id ? {
      id: row.other_id, full_name: row.full_name || "Miembro", avatar_url: row.avatar_url,
    } : null,
    lastMessage: row.body && row.created_at && row.sender_id ? {
      body: row.body, created_at: row.created_at, sender_id: row.sender_id,
    } : null,
  }))
  return { conversations, more: rows.length > 30 }
}
