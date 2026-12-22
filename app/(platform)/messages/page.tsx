import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { inboxPage } from "./inbox-data"
import { ConversationsInbox } from "./conversations-inbox"
import { MessagesSquare, LockKeyhole } from "lucide-react"

export const metadata = { title: { absolute: "Mensajes · Mitra" } }

export default async function MessagesPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const inbox = await inboxPage(user.id).catch(() => null)

  return (
    <div className="messaging-workspace @container mx-auto flex max-w-7xl overflow-hidden">
      <div className="w-full @min-[660px]:w-[300px] @min-[920px]:w-[350px] h-full shrink-0">
        <ConversationsInbox
          key={user.id}
          initialConversations={inbox?.conversations ?? []}
          initialMore={inbox?.more ?? false}
          initialFailed={!inbox}
          currentUserId={user.id}
        />
      </div>

      {/* Columna Derecha: Estado inicial vacío en escritorio (oculto en móvil hasta seleccionar un chat) */}
      <div className="hidden flex-1 flex-col items-center justify-center bg-[#edf5eb] p-8 text-center text-[#193f38] @min-[660px]:flex">
        <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-[#d6e8d8]">
          <MessagesSquare aria-hidden className="size-7" />
        </div>
        <h2 className="font-display text-2xl tracking-tight">Tus conversaciones</h2>
        <p className="mt-2 max-w-xs text-sm leading-relaxed">
          Elige una conversación de la lista o pulsa «Nuevo mensaje» para escribir a alguien.
        </p>
        <p className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium">
          <LockKeyhole aria-hidden className="size-4" /> Solo para participantes
        </p>
      </div>
    </div>
  )
}
