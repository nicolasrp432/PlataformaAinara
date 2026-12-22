"use client"

import { useState } from "react"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { PlanId } from "@/lib/pricing"

export function useStripeRedirect() {
  const [busy, setBusy] = useState<PlanId | "portal" | null>(null)
  const [error, setError] = useState("")

  async function openStripe(action: PlanId | "portal", from = "/dashboard") {
    setBusy(action)
    setError("")
    try {
      const portal = action === "portal"
      const response = await fetch(portal ? "/api/checkout/portal" : "/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: portal ? undefined : JSON.stringify({ plan: action, from }),
      })
      const data = await response.json().catch(() => null)
      if (response.ok && data?.url) {
        window.location.assign(data.url)
        return
      }
      setError(data?.error ?? "No se pudo abrir Stripe. Inténtalo de nuevo.")
    } catch {
      setError("Se interrumpió la conexión con Stripe. Comprueba tu conexión e inténtalo de nuevo.")
    }
    setBusy(null)
  }

  return { busy, error, openStripe }
}

export function BillingPortalButton() {
  const { busy, error, openStripe } = useStripeRedirect()
  return (
    <div className="space-y-2">
      <Button className="h-auto min-h-11 w-full whitespace-normal leading-snug" variant="outline"
        disabled={busy !== null} onClick={() => openStripe("portal")}>
        {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
        Gestionar suscripción y pagos
      </Button>
      {error && <p role="alert" className="text-sm text-danger-strong">{error}</p>}
    </div>
  )
}
