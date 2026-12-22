"use server"
import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { planFields } from "@/lib/emotional/goals"
import { revision } from "@/lib/emotional/records"
import { z } from "zod"
const change = z.discriminatedUnion("op", [
  z.object({ op: z.literal("create"), fields: planFields }),
  z.object({ op: z.literal("edit"), fields: planFields, version: revision }),
  z.object({ op: z.literal("close"), status: z.enum(["done", "archived"]), version: revision }),
  z.object({ op: z.literal("remove"), version: revision }),
])
const stale = "Tu objetivo ha cambiado. Recarga la página antes de volver a intentarlo."
export async function changeGoal(owner: string, request: z.infer<typeof change>) {
  const parsed = change.safeParse(request)
  if (!parsed.success)
    return { error: "Revisa el área, la habilidad, los días y el paso que quieres dar." }
  const db = await createClient()
  const {
    data: { user },
  } = await db.auth.getUser()
  if (!user || user.id !== owner)
    return { error: "La sesión cambió. Vuelve a entrar con tu cuenta." }
  const action = parsed.data
  const table = db.from("weekly_goals")
  const query =
    action.op === "create"
      ? table.insert({ user_id: user.id, ...action.fields })
      : (action.op === "remove"
          ? table.delete()
          : table
              .update(action.op === "edit" ? action.fields : { status: action.status })
              .eq("status", "active")
        )
          .eq("user_id", user.id)
          .eq("id", action.version.id)
          .eq("updated_at", action.version.updated_at)
  const { data, error } = await query.select("id").maybeSingle()
  if (error)
    return {
      error:
        error.code === "23505"
          ? stale
          : "No se pudo confirmar el cambio. Tu objetivo sigue disponible para revisarlo.",
    }
  if (!data) return { error: stale }
  revalidatePath("/entrenador", "layout")
  for (const path of [
    "/acompanamiento",
    "/dashboard",
    "/mi-mapa/evolucion",
    "/practicar",
    "/itinerario",
  ])
    revalidatePath(path)
  return { success: true }
}
