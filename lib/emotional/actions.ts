"use server"
import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import {
  type EmotionalRecord,
  type EmotionalKind,
  type Revision,
  privatePayload,
  revision,
  kinds,
} from "./records"

async function session(owner: string) {
  const db = await createClient()
  const {
    data: { user },
  } = await db.auth.getUser()
  return user && user.id === owner ? db : null
}
function refresh() {
  revalidatePath("/entrenador", "layout")
  for (const path of ["/dashboard", "/reflexion", "/practicar", "/mi-mapa", "/mi-mapa/evolucion", "/acompanamiento", "/itinerario", "/quest", "/library", "/profile"]) revalidatePath(path)
}
const expired = { error: "La sesión cambió. Vuelve a entrar con tu cuenta." }
const changed = {
  error: "Este registro cambió o ya no existe. Actualiza la página antes de volver a intentarlo.",
}
export async function saveEmotionalRecord(
  owner: string,
  kind: EmotionalKind,
  payload: Record<string, unknown>,
  previous?: Revision
): Promise<{ record?: EmotionalRecord; error?: string }> {
  const parsed = privatePayload.safeParse(payload)
  if (
    !kinds.safeParse(kind).success ||
    !parsed.success ||
    (previous !== undefined && !revision.safeParse(previous).success)
  ) {
    return { error: "Revisa los datos. Cada texto admite hasta 2.000 caracteres." }
  }
  const db = await session(owner)
  if (!db) return expired
  const table = db.from("emotional_records")
  const query = previous
    ? table
        .update({ payload: parsed.data })
        .eq("user_id", owner)
        .eq("kind", kind)
        .eq("id", previous.id)
        .eq("updated_at", previous.updated_at)
    : table.insert({ user_id: owner, kind, payload: parsed.data })
  const { data, error } = await query.select().maybeSingle()
  if (error)
    return {
      error:
        "No se pudo guardar. Conservamos tu texto en esta pantalla para que lo intentes de nuevo.",
    }
  if (!data) return changed
  refresh()
  return { record: data as EmotionalRecord }
}

export async function deleteEmotionalRecord(
  owner: string,
  previous: Revision
): Promise<{ error?: string }> {
  if (!revision.safeParse(previous).success) return changed
  const db = await session(owner)
  if (!db) return expired
  const { data, error } = await db
    .from("emotional_records")
    .delete()
    .eq("user_id", owner)
    .eq("id", previous.id)
    .eq("updated_at", previous.updated_at)
    .select("id")
    .maybeSingle()
  if (error) return { error: "No se pudo eliminar. Inténtalo otra vez." }
  if (!data) return changed
  refresh()
  return {}
}
