"use server"

import { createClient } from "@/lib/supabase/server"
import {
  startConversation,
  sendMessage,
  markConversationRead,
  getConversationMessages,
} from "@/lib/services/messaging"
import { revalidatePath } from "next/cache"
import { inboxPage } from "./inbox-data"
import { z } from "zod"

export async function startConversationAction(otherUserId: string) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { error: "No autorizado" }
  if (!z.string().uuid().safeParse(otherUserId).success) return { error: "Usuario inválido" }
  if (user.id === otherUserId) return { error: "No puedes enviarte mensajes a ti mismo" }

  const admin = supabase
  const { data: profile, error: profileError } = await admin
    .from("member_profiles")
    .select("allow_direct_messages, full_name")
    .eq("id", otherUserId)
    .maybeSingle()

  if (profileError || !profile) return { error: "Usuario no encontrado" }
  if (profile.allow_direct_messages === false) {
    return { error: "Este usuario no acepta mensajes directos" }
  }

  let conversationId: string
  try {
    const result = await startConversation(user.id, otherUserId)
    conversationId = result.conversationId
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No se pudo iniciar la conversación" }
  }

  revalidatePath("/messages")
  return { success: true, conversationId }
}

const messageSchema = z.object({
  body: z
    .string().trim()
    .min(1, "El mensaje no puede estar vacío")
    .max(2000, "Máximo 2000 caracteres"),
})

export async function sendMessageAction(conversationId: string, formData: FormData) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { error: "No autorizado" }

  const id = z.string().uuid().safeParse(formData.get("id"))
  if (!id.success || !z.string().uuid().safeParse(conversationId).success || formData.get("owner") !== user.id) {
    return { error: "Vuelve a abrir la conversación para enviar." }
  }
  const rawBody = formData.get("body")
  const parsed = messageSchema.safeParse({ body: rawBody })
  if (!parsed.success) {
    const issue = parsed.error.issues[0]?.message ?? "Mensaje inválido"
    return { error: issue }
  }

  try {
    const msg = await sendMessage(conversationId, user.id, parsed.data.body, id.data)
    return {
      success: true,
      message: msg,
    }
  } catch {
    return { error: "No se pudo confirmar el envío. Revisa la conexión y vuelve a intentarlo." }
  }
}

export async function markConversationReadAction(conversationId: string, through: string) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { error: "No autorizado" }

  try {
    if (!z.string().uuid().safeParse(conversationId).success || !z.string().datetime({ offset: true }).safeParse(through).success) return { error: "Lectura inválida." }
    await markConversationRead(conversationId, user.id, through)
    return { success: true }
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Error al marcar como leído" }
  }
}

const cursorSchema = z.object({ created_at: z.string().datetime({ offset: true }),id: z.string().uuid() })
async function messagePage(conversationId: string,cursor: unknown,direction: "before" | "after") {
  if (!z.string().uuid().safeParse(conversationId).success) return { error: "Conversación inválida",messages: [] }
  const parsed = cursorSchema.safeParse(cursor)
  if (!parsed.success) return { error: "Página inválida",messages: [] }
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) return { error: "No autorizado",messages: [] }
  try {
    const messages = await getConversationMessages(conversationId,user.id,{ limit: 50,[direction]: parsed.data })
    if (!messages) return { error: "Conversación no disponible",messages: [] }
    return { messages: messages.map(message => {
      const raw = message.profiles
      return { ...message,profiles: Array.isArray(raw) ? raw[0] ?? null : raw }
    }) }
  } catch { return { error: "No se pudieron actualizar los mensajes",messages: [] } }
}
export async function getLatestMessagesAction(conversationId: string,cursor: { created_at: string; id: string }) {
  return messagePage(conversationId,cursor,"after")
}
export async function getOlderMessagesAction(conversationId: string,cursor: { created_at: string; id: string }) {
  return messagePage(conversationId,cursor,"before")
}

export async function listConversationsAction(owner: string, search: string, offset: number) {
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) return { error: "No autorizado" }
  if (owner !== user.id || typeof search !== "string" || search.length > 100 || !Number.isSafeInteger(offset) || offset < 0) {
    return { error: "Revisa la búsqueda o vuelve a abrir la bandeja." }
  }
  try { return await inboxPage(user.id, search, offset) }
  catch { return { error: "No se pudo actualizar la bandeja." } }
}
