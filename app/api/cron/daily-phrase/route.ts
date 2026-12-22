import { NextResponse } from "next/server"
import { supabaseAdmin } from "@/lib/supabase/admin"
import { phraseForDate } from "@/lib/daily-phrases"

export const dynamic = "force-dynamic"

/**
 * Cron diario (vercel.json → 07:00 UTC): envía la frase del día a quienes la tienen activada como notificación in-app. Vercel añade automáticamente
 * `Authorization: Bearer ${CRON_SECRET}` cuando la env var está definida.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new NextResponse("Unauthorized", { status: 401 })
  }

  const now = new Date()
  const today = now.toISOString().slice(0, 10)

  try {
    const { data: recipients, error } = await supabaseAdmin().rpc("deliver_daily_phrase", {
      p_day: today, p_phrase: phraseForDate(now),
    })
    if (!error && typeof recipients === "number") {
      return NextResponse.json({ ok: true, skipped: recipients === 0, phrase_date: today, recipients })
    }
  } catch {
    // The server client can reject a missing or mismatched project credential.
    console.error("[cron/daily-phrase] Supabase no disponible")
  }
  return NextResponse.json({ error: "No se pudo entregar la frase." }, { status: 503 })
}
