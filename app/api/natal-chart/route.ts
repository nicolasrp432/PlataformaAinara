import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { natalChartDataSchema, toNatalChartRow } from "@/lib/validations/natal-chart"

// GET /api/natal-chart            -> carta natal del usuario autenticado
// Birth data and charts are private, including when a userId is supplied.
export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "No autenticado" },{ status: 401 })
  const requested = request.nextUrl.searchParams.get("userId")
  if (requested && requested !== user.id) return NextResponse.json({ error: "Carta no disponible" },{ status: 404 })
  const targetId = user.id

  const { data, error } = await supabase
    .from("natal_charts")
    .select("*")
    .eq("user_id", targetId)
    .maybeSingle()

  if (error) {
    return NextResponse.json({ error: "No se pudo consultar la carta natal" }, { status: 503 })
  }

  return NextResponse.json({ data })
}

// POST /api/natal-chart -> guarda/actualiza la carta natal del usuario autenticado
export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 })
  }

  const parsed = natalChartDataSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos de carta natal inválidos" }, { status: 422 })
  }

  const { data: savedId, error } = await supabase.rpc("save_natal_chart", {
    p_chart: toNatalChartRow(parsed.data),
  })

  if (error || !savedId) {
    return NextResponse.json({ error: "No se pudo guardar la carta natal." }, { status: 503 })
  }

  return NextResponse.json({ success: true, id: savedId })
}
