import { NextResponse, type NextRequest } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { billingOrigin } from "@/lib/pricing"
import { fulfillCheckout } from "@/lib/services/subscription"

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const sessionId = params.get("session_id")
  const from = billingOrigin(params.get("from"))
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.redirect(new URL("/login?redirect=/billing", request.url))

  const pending = new URL("/billing", request.url)
  pending.searchParams.set("checkout", "pending")
  pending.searchParams.set("from", from)
  if (!sessionId || !/^cs_[A-Za-z0-9_]{1,250}$/.test(sessionId)) return NextResponse.redirect(pending)
  pending.searchParams.set("session_id", sessionId)
  try {
    if (!await fulfillCheckout(sessionId, user.id)) return NextResponse.redirect(pending)
  } catch {
    console.error("[billing/success] No se pudo confirmar el pago")
    return NextResponse.redirect(pending)
  }

  const destination = new URL(from, request.url)
  if (from === "/dashboard") destination.searchParams.set("checkout", "success")
  return NextResponse.redirect(destination)
}
