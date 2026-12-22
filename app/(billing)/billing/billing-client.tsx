"use client"

import { useStripeRedirect } from "@/components/access/billing-portal-button"
import Link from "next/link"
import { ArrowLeft, CalendarDays, Check, CircleCheck, Infinity, Loader2 } from "lucide-react"
import { CONTROLLER } from "@/components/legal/legal-doc"
import { Button } from "@/components/ui/button"
import { PLANS, managesSubscription, planPrice } from "@/lib/pricing"

interface BillingClientProps {
  subscription: {
    status: string
    current_period_end: string | null
    cancel_at_period_end: boolean
  } | null
  included: boolean
  hasCustomer: boolean
  hasLifetimeAccess: boolean
  unavailable: boolean
  from: string
  reason?: string
  checkout?: string
  retrySession?: string
}

const destinations: Record<string, string> = {
  quest: "Rutina y logros",
  taberna: "Comunidad",
  mentorship: "Mentoría",
  assistant: "Asistente IA",
  u: "los perfiles de la comunidad",
  learn: "esta clase",
  formations: "esta formación",
  library: "Cursos",
  dashboard: "Inicio",
}
const subscriptionLabels: Record<string, string> = {
  active: "Suscripción activa",
  trialing: "Periodo de prueba",
  past_due: "Revisa tu pago",
  unpaid: "Pago pendiente",
  paused: "Suscripción en pausa",
  incomplete: "Pago en curso",
}
const benefits = {
  lifetime: ["Cursos completos, comunidad y asistente IA", "Certificados y seguimiento de tu progreso", "Mentoría disponible por sesión, con coste aparte"],
  membership: ["Cursos completos, comunidad y asistente IA", "Mentoría individual incluida y talleres en directo", "Cancelación disponible en el portal de pagos"],
}

export function BillingClient({
  subscription, included, hasCustomer, hasLifetimeAccess, unavailable, from, reason, checkout, retrySession,
}: BillingClientProps) {
  const { busy, error, openStripe } = useStripeRedirect()
  const status = subscription?.status ?? "inactive"
  const managed = managesSubscription(status)
  const active = status === "active" || status === "trialing"
  const granted = included && !managed
  const section = from.split("/")[1]
  const destination = destinations[section] ?? "esta sección"
  const canReturn = included || hasLifetimeAccess || active || !["quest", "taberna", "mentorship", "assistant", "u"].includes(section)
  const pending = checkout === "pending"
  const retryUrl = pending && retrySession
    ? "/billing/success?" + new URLSearchParams({ session_id: retrySession, from }).toString()
    : "/billing?" + new URLSearchParams({ from }).toString()
  const period = subscription?.current_period_end && new Date(subscription.current_period_end)
    .toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" })

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 pb-20 pt-5 sm:pt-8">
      <Link href={canReturn ? from : "/dashboard"} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium hover:underline">
        <ArrowLeft className="size-4" aria-hidden />
        Volver a {canReturn && destinations[section] ? destination : "mi espacio"}
      </Link>
      <header className="max-w-2xl space-y-3">
        <p className="text-xs font-bold uppercase tracking-widest text-primary-strong">Mitra · Acceso y pagos</p>
        <h1 className="text-balance font-display text-3xl tracking-tight sm:text-4xl">
          {reason && !included && !unavailable && !hasLifetimeAccess && !active
            ? `Elige cómo acceder a ${destination}`
            : "Tu acceso a Mitra"}
        </h1>
        {!unavailable && !pending && (
          <p className="text-pretty leading-relaxed text-muted-foreground">
            {granted ? "Tu cuenta ya incluye los cursos y el acompañamiento. No necesitas suscribirte."
              : reason === "membership" && !active ? "Esta opción requiere Acompañamiento mensual."
              : hasLifetimeAccess ? "Tu acceso permanente se conserva aunque canceles el acompañamiento."
              : active ? "Tienes acceso completo mientras tu suscripción esté activa."
              : "Ambas opciones abren todos los cursos. Elige la que prefieras. Puedes seguir probando la primera clase de cada curso gratis."}
          </p>
        )}
      </header>

      {unavailable || pending ? (
        <div role="status" className="space-y-4 rounded-2xl border border-warning-border bg-warning-soft p-5 text-warning-strong">
          <p>{unavailable ? "No hemos podido comprobar tu acceso. Vuelve a intentarlo antes de comprar."
            : "Estamos confirmando tu pago. Evita repetir la compra. Si en unos minutos no aparece el acceso, escríbenos."}</p>
          <Button asChild variant="outline" className="h-auto min-h-11 whitespace-normal leading-snug">
            <a href={retryUrl}>Comprobar mi acceso</a>
          </Button>
        </div>
      ) : (
        <>
          {checkout === "canceled" && (
            <p role="status" className="rounded-xl bg-card p-4 text-sm">Has salido del pago. Puedes volver a elegir cuando quieras.</p>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            {([PLANS.lifetime, PLANS.membership]).map(plan => {
              const permanent = plan.id === "lifetime"
              const owned = permanent ? hasLifetimeAccess : managed || granted
              const Icon = permanent ? Infinity : CalendarDays
              return (
                <section key={plan.id} className="flex min-w-0 flex-col gap-5 rounded-3xl border border-border/35 bg-card p-5 sm:p-7">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/20 text-primary-strong">
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <h2 className="font-display text-xl font-medium">{plan.name}</h2>
                  </div>
                  {owned ? (
                    <div className="space-y-2">
                      <p className="flex items-center gap-2 font-semibold">
                        {(permanent || active || granted) && <CircleCheck className="size-5 text-success-strong" aria-hidden />}
                        {permanent ? "Acceso permanente activo" : granted ? "Acompañamiento incluido" : subscriptionLabels[status]}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {permanent ? "Ya tienes el contenido para siempre."
                          : granted ? "Si tienes dudas sobre tu acceso, contacta con el equipo de Mitra."
                          : !active ? "Consulta tu suscripción en el portal de pagos."
                          : period ? `${subscription?.cancel_at_period_end ? "Finaliza" : "Próxima renovación"} el ${period}`
                          : "Consulta la fecha de renovación en el portal."}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <p className="font-display text-3xl tabular-nums">{planPrice(plan)} <span className="font-sans text-sm font-medium">{permanent ? "una vez" : "al mes"}</span></p>
                      <p className="text-sm text-muted-foreground">{permanent ? "Sin cuotas ni renovaciones." : "Renovación mensual automática."}</p>
                    </div>
                  )}
                  <ul className="mb-auto space-y-3 border-t border-border/25 pt-4 text-sm leading-relaxed">
                    {benefits[plan.id].map(detail => (
                      <li key={detail} className="flex items-start gap-2">
                        <Check className="mt-1 size-4 shrink-0 text-primary-strong" aria-hidden />{detail}
                      </li>
                    ))}
                  </ul>
                  {!owned && (
                    <Button disabled={busy !== null} onClick={() => openStripe(plan.id, from)}
                      variant={permanent && !active && !granted ? "default" : "outline"}
                      className="h-auto min-h-12 w-full whitespace-normal text-center leading-snug">
                      {busy === plan.id && <Loader2 className="size-4 animate-spin" aria-hidden />}
                      {permanent ? "Comprar acceso permanente" : "Suscribirme al mes"}
                    </Button>
                  )}
                </section>
              )
            })}
          </div>
          {(hasCustomer || managed) && (
            <Button className="h-auto min-h-11 w-full whitespace-normal leading-snug sm:w-auto" variant="outline"
              disabled={busy !== null} onClick={() => openStripe("portal")}>
              {busy === "portal" && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {managed ? "Gestionar suscripción y pagos" : "Consultar mis pagos"}
            </Button>
          )}
        </>
      )}

      {error && <p role="alert" className="rounded-xl border border-danger-border bg-danger-soft p-4 text-sm text-danger-strong">{error}</p>}
      <footer className="flex flex-wrap gap-x-5 gap-y-2 text-sm leading-relaxed text-muted-foreground">
        <p>Revisarás el importe en Stripe antes de confirmar.</p>
        <Link href="/terms" className="font-semibold underline underline-offset-4">Condiciones de compra</Link>
        <a href={`mailto:${CONTROLLER.email}`} className="font-semibold underline underline-offset-4">Contactar con el equipo</a>
      </footer>
    </div>
  )
}
