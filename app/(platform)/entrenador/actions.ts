"use server"
import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { revision } from "@/lib/emotional/records"
import { challengeFields } from "@/lib/emotional/coach-data"
import type { Challenge } from "@/lib/emotional/coach"
import { getToday } from "@/lib/zone"
import { z } from "zod"

const change = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("plan"),
    day: z.string().date(),
    skill: z.enum(["tiempo", "pausa", "apoyo", "celebrar"]),
    variant: z.number().int().min(0).max(6),
    brief: z.boolean(),
  }),
  z.object({
    op: z.literal("update"),
    version: revision,
    status: z.enum(["planned", "tried", "difficult", "skipped"]),
  }),
  z.object({ op: z.literal("delete"), version: revision }),
])
const stale = { error: "El día o el reto cambió. Actualiza la página para ver tu reto actual." }
export async function changeChallenge(
  owner: string,
  request: z.infer<typeof change>
): Promise<{ error?: string; record?: Challenge }> {
  const parsed = change.safeParse(request)
  if (!parsed.success) return { error: "Revisa los datos del reto." }
  const db = await createClient()
  const {
    data: { user },
  } = await db.auth.getUser()
  if (!user || user.id !== owner)
    return { error: "La sesión cambió. Vuelve a entrar con tu cuenta." }
  const action = parsed.data
  if (action.op === "plan" && action.day !== (await getToday())) return stale
  const table = db.from("daily_challenges")
  const query =
    action.op === "plan"
      ? table.insert({
          user_id: user.id,
          day: action.day,
          skill: action.skill,
          variant: action.variant,
          brief: action.brief,
        })
      : (action.op === "update" ? table.update({ status: action.status }) : table.delete())
          .eq("user_id", user.id)
          .eq("id", action.version.id)
          .eq("updated_at", action.version.updated_at)
  const { data, error } = await query.select(challengeFields).maybeSingle()
  if (error)
    return error.code === "23505"
      ? stale
      : { error: "No se pudo confirmar el cambio. Vuelve a consultar tu reto." }
  if (!data) return stale
  revalidatePath("/entrenador")
  revalidatePath("/entrenador/mes")
  // Un reto intentado suma un día de práctica.
  for (const path of ["/dashboard", "/reflexion", "/quest", "/profile"]) revalidatePath(path)
  return { record: data as Challenge }
}
