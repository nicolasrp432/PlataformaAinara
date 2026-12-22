import { notFound, redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { getConversationMessages } from "@/lib/services/messaging"
import { ConversationsInbox } from "../conversations-inbox"
import { hasFullAccess } from "@/lib/access"
import { getAccessTier } from "@/lib/data-access"
import { inboxPage } from "../inbox-data"
import { MessagesThread } from "./messages-thread"

interface PageProps {
  params: Promise<{ conversationId: string }>
}

export const metadata = { title: { absolute: "Conversación · Mitra" } }

export default async function ConversationPage({ params }: PageProps) {
  const { conversationId } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  // 1. Cargar mensajes del hilo
  const [messages, inbox, tier] = await Promise.all([
    getConversationMessages(conversationId, user.id),
    inboxPage(user.id).catch(() => null),
    getAccessTier(user.id),
  ])

  if (messages === null) notFound()

  // 2. Obtener información del otro participante
  const client = supabase

  const { data: participants } = await client
    .from("conversation_participants")
    .select("user_id, last_read_at, profiles:member_profiles(id, full_name, avatar_url, allow_direct_messages)")
    .eq("conversation_id", conversationId)
    .neq("user_id", user.id)
    .limit(1)

  const rawProfiles = participants?.[0]?.profiles
  const otherProfile = (Array.isArray(rawProfiles) ? rawProfiles[0] : rawProfiles) as {
    id: string
    full_name: string
    avatar_url: string | null
    allow_direct_messages: boolean
  } | null

  const other = otherProfile
    ? {
        ...otherProfile,
        last_read_at: participants?.[0]?.last_read_at ?? null,
      }
    : null

  const safeMessages = (messages ?? []).map((m) => {
    const rawP = (m as Record<string, unknown>).profiles
    const profiles = (Array.isArray(rawP) ? rawP[0] : rawP) as {
      id: string
      full_name: string
      avatar_url: string | null
    } | null
    return {
      id: m.id as string,
      sender_id: m.sender_id as string,
      body: m.body as string,
      created_at: m.created_at as string,
      profiles,
    }
  })

  return (
    <div className="messaging-workspace @container mx-auto flex max-w-7xl overflow-hidden">
      <h1 className="sr-only @min-[660px]:hidden">Conversación con {other?.full_name || "un miembro de Mitra"}</h1>
      {/* Columna Izquierda: Lista de conversaciones (visible en escritorio; oculta en móvil para dar foco al chat) */}
      <div className="hidden @min-[660px]:block @min-[660px]:w-[300px] @min-[920px]:w-[350px] h-full shrink-0">
        <ConversationsInbox
          key={user.id}
          initialConversations={inbox?.conversations ?? []}
          initialMore={inbox?.more ?? false}
          initialFailed={!inbox}
          currentUserId={user.id}
          activeConversationId={conversationId}
        />
      </div>

      {/* Columna Derecha: Hilo de chat activo (ocupa 100% en móvil y el resto en escritorio) */}
      <div className="flex-1 w-full h-full overflow-hidden flex flex-col bg-background/50">
        <MessagesThread key={user.id + conversationId}
          canViewProfile={hasFullAccess(tier)}
          conversationId={conversationId}
          currentUserId={user.id}
          otherUser={other}
          initialMessages={safeMessages}
        />
      </div>
    </div>
  )
}
