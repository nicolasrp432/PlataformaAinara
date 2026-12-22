import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

/**
 * Portabilidad de datos (art. 20 RGPD).
 *
 * Devuelve un JSON descargable con las categorías indicadas en Privacidad para el usuario
 * autenticado. Usa el cliente sujeto a RLS a propósito: la propia base de datos
 * garantiza que nadie pueda exportar datos ajenos, aunque manipule la petición.
 */
export async function GET() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 })
  }

  const owner = user.id
  async function rows(table: string, field = "user_id", columns = "*", order = "id") {
    const records: unknown[] = []
    const size = 500
    while (true) {
      const start = records.length
      const { data, error, count } = await supabase.from(table)
        .select(columns, { count: "exact" })
        .eq(field, owner).order(order).range(start, start + size - 1)
      if (error || !data) throw new Error(table)
      records.push(...data)
      if (count === null ? data.length < size : records.length >= count) return records
      if (!data.length) throw new Error(table)
    }
  }

  async function collect() {
    const [perfil, natal, diario, publicaciones, progreso, inscripciones, mensajes,
      comentarios, notificaciones, rueda, certificados, cuestionarios, sesiones,
      conversaciones, chat, emociones, circulos, objetivos, retos, bajas] = await Promise.all([
      rows("profiles", "id"), rows("natal_charts"), rows("daily_reflections"),
      rows("reflections"), rows("user_progress"), rows("enrollments"),
      rows("messages", "sender_id"), rows("profile_comments", "author_id"),
      rows("notifications"), rows("life_wheel_entries"), rows("certificates"),
      rows("quiz_attempts"),
      rows("mentorship_sessions", "user_id", "id,mentor_id,user_id,scheduled_at,duration_minutes,status,user_notes,created_at"),
      rows("ai_conversations"),
      rows("ai_messages", "ai_conversations.user_id", "*,ai_conversations!inner(user_id)"),
      rows("emotional_records"),
      rows("circle_follows", "user_id", "skill,created_at", "skill"),
      rows("weekly_goals"),
      rows("daily_challenges"),
      rows("deletion_requests", "user_id", "id,status,reason,requested_at,due_at,completed_at"),
    ])
    if (perfil.length !== 1) throw new Error("profiles")
    return {
      perfil: perfil[0], carta_natal: natal[0] ?? null, diario_privado: diario,
      reflexiones_publicas: publicaciones, progreso, inscripciones, mensajes_enviados: mensajes,
      comentarios_en_perfiles: comentarios, notificaciones, rueda_de_la_vida: rueda,
      certificados, cuestionarios, mentorias: sesiones, conversaciones_ia: conversaciones,
      mensajes_ia: chat, solicitudes_baja: bajas, entrenamiento_emocional: emociones, circulos_seguidos: circulos, objetivos_semanales: objetivos, retos_cotidianos: retos,
    }
  }

  const records = await collect().catch(() => null)
  if (!records) {
    return NextResponse.json({ error: "No pudimos preparar el archivo completo. Inténtalo de nuevo." },
      { status: 503, headers: { "Cache-Control": "no-store" } })
  }

  const payload = {
    meta: {
      exportedAt: new Date().toISOString(),
      platform: "Mitra",
      note:
        "Copia de los datos personales asociados a tu cuenta, en cumplimiento del derecho de portabilidad (art. 20 RGPD).",
    },
    cuenta: {
      id: user.id,
      email: user.email,
      created_at: user.created_at,
      last_sign_in_at: user.last_sign_in_at,
      metadata: user.user_metadata,
    },
    ...records,
  }

  const fecha = new Date().toISOString().slice(0, 10)

  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="mitra-mis-datos-${fecha}.json"`,
      "Cache-Control": "no-store",
    },
  })
}
