"use client"

import Link from "next/link"
import { useState } from "react"
import { ArrowRight, Check, ChevronDown, LockKeyhole, Minus } from "lucide-react"
import {
  LIFETIME_INCLUDES,
  MEMBERSHIP_ADDS,
} from "@/lib/landing-content"
import { PLANS, SINGLE_SESSION_PRICE, planPrice } from "@/lib/pricing"
import { SignupButton } from "./signup-provider"
import { Magnetic } from "./landing-motion"
import styles from "./sales.module.css"

type PlanChoice = "free" | "lifetime" | "membership"

const PATH_HELPERS: { id: PlanChoice; label: string }[] = [
  { id: "free", label: "Quiero conocerlo primero" },
  { id: "lifetime", label: "Quiero todo para siempre" },
  { id: "membership", label: "Quiero mentoría con Ainara" },
]

const COMPARISON_ROWS = [
  {
    feature: "Primera clase de cada formación",
    free: true,
    lifetime: true,
    membership: true,
  },
  {
    feature: "Diario privado, Rueda de la vida y Carta natal",
    free: true,
    lifetime: true,
    membership: true,
  },
  {
    feature: "Todas las formaciones completas y futuras",
    free: false,
    lifetime: true,
    membership: true,
  },
  {
    feature: "Comunidad privada y certificados verificables",
    free: false,
    lifetime: true,
    membership: true,
  },
  {
    feature: "Acceso permanente sin cuotas mensuales",
    free: false,
    lifetime: true,
    membership: false,
  },
  {
    feature: "Mentoría 1 a 1 con Ainara y talleres en directo",
    free: false,
    lifetime: "Por sesión",
    membership: true,
  },
] as const

function CellValue({ value }: { value: boolean | string }) {
  if (typeof value === "string") {
    return (
      <span className="text-xs font-semibold text-[#7A5F0C]">{value}</span>
    )
  }
  if (value) {
    return (
      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#EEF3EA] text-[#236C58]">
        <Check size={14} aria-label="Incluido" />
      </span>
    )
  }
  return (
    <span className="inline-flex h-6 w-6 items-center justify-center text-[#193F38]/25">
      <Minus size={14} aria-label="No incluido" />
    </span>
  )
}

export function PricingSection() {
  const [focusPlan, setFocusPlan] = useState<PlanChoice>("lifetime")
  const lifetimePrice = planPrice(PLANS.lifetime)
  const membershipPrice = planPrice(PLANS.membership)

  return (
    <section
      id="precios"
      className={styles.section}
      aria-labelledby="pricing-title"
    >
      <div className={styles.container}>
        <div
          className="mx-auto max-w-2xl text-center"
          data-gsap="reveal"
        >
          <h2 id="pricing-title" className={styles.displayTitle}>
            Un acceso claro. <em>Una decisión tuya.</em>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-[#535D59]">
            Empieza gratis. Si quieres continuar, elige acceso permanente o acompañamiento mensual. No necesitas contratar ambos.
          </p>

          {/* Interactive decision helper */}
          <div
            className="mt-7 hidden items-center sm:inline-flex justify-center gap-1.5 rounded-full border border-[#193F38]/12 bg-[#F3EFE6] p-1.5"
            role="group"
            aria-label="Destacar modalidad según tu objetivo"
          >
            {PATH_HELPERS.map((item) => {
              const active = focusPlan === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFocusPlan(item.id)}
                  aria-pressed={active}
                  className={`min-h-10 rounded-full px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer sm:text-sm ${
                    active
                      ? "bg-[#193F38] text-white shadow-sm"
                      : "text-[#535D59] hover:text-[#193F38]"
                  }`}
                >
                  {item.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* 3-Column Pricing Cards Grid */}
        <div
          className={`${styles.pricingGrid} mt-12`}
          data-gsap="reveal-group"
        >
          {/* Gratis */}
          <div data-gsap="reveal-item">
            <article
              className={styles.priceCardBase}
              data-highlighted={focusPlan === "free" ? "true" : "false"}
            >
              <h3 className="font-display text-2xl font-medium text-[#193F38]">
                Tu primer paso
              </h3>
              <p className={`${styles.priceAmount} text-[#193F38]`}>Gratis</p>
              <p className="mt-1.5 text-sm text-[#535D59]">
                Sin tarjeta ni compromiso.
              </p>

              <div className="mt-6">
                <SignupButton
                  variant="outline"
                  className={`${styles.ctaOutline} w-full`}
                >
                  Crear mi cuenta
                </SignupButton>
              </div>

              <ul className="mt-7 space-y-3.5 text-sm text-[#193F38]">
                {[
                  "Primera clase de cada formación",
                  "Diario privado de reflexión",
                  "Rueda de la vida y perfil personal",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check
                      size={16}
                      className="mt-0.5 shrink-0 text-[#236C58]"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>
          </div>

          {/* Pago único */}
          <div data-gsap="reveal-item" className="h-full">
            <div className="h-full">
              <article className={styles.priceCardFeaturedInner}>
                <h3 className="font-display text-2xl font-medium text-[#F8F5EF] sm:text-[1.75rem]">
                  {PLANS.lifetime.name}
                </h3>

                <p className={`${styles.priceAmount} text-[#F6D25C]`}>
                  {lifetimePrice}
                </p>
                <p className="mt-1.5 text-sm text-[#DCE5E0]/80">
                  {PLANS.lifetime.billingNote}
                </p>

                <div className="mt-6">
                  <Magnetic strength={6}>
                    <SignupButton className={`${styles.ctaGold} w-full`}>
                      <span>Empezar gratis ahora</span>
                      <ArrowRight size={16} aria-hidden="true" />
                    </SignupButton>
                  </Magnetic>
                </div>

                <ul className="mt-7 space-y-3.5 text-sm text-[#F8F5EF]">
                  {LIFETIME_INCLUDES.map((item) => (
                    <li key={item.title} className="flex items-start gap-2.5">
                      <Check
                        size={16}
                        className="mt-0.5 shrink-0 text-[#F6D25C]"
                        aria-hidden="true"
                      />
                      <span>
                        <strong className="block font-semibold text-white">
                          {item.title}
                        </strong>
                        <small className="mt-0.5 block text-xs leading-relaxed text-[#DCE5E0]/75">
                          {item.body}
                        </small>
                      </span>
                    </li>
                  ))}
                </ul>

                <p className="mt-6 border-t border-white/12 pt-4 text-xs text-[#DCE5E0]/75">
                  Mentoría individual disponible con pago por sesión ({SINGLE_SESSION_PRICE} €).
                </p>
              </article>
            </div>
          </div>

          {/* Acompañamiento mensual */}
          <div data-gsap="reveal-item">
            <article
              className={`${styles.priceCardBase} ${styles.priceCardChampagne}`}
              data-highlighted={focusPlan === "membership" ? "true" : "false"}
            >
              <h3 className="font-display text-2xl font-medium text-[#193F38]">
                {PLANS.membership.name}
              </h3>

              <p className={`${styles.priceAmount} text-[#193F38]`}>
                {membershipPrice}
                <span className={styles.priceAmountUnit}>/mes</span>
              </p>
              <p className="mt-1.5 text-sm text-[#535D59]">
                {PLANS.membership.billingNote}
              </p>

              <div className="mt-6">
                <SignupButton className={`${styles.ctaPine} w-full`}>
                  Empezar con acompañamiento
                </SignupButton>
              </div>

              <p className="mt-4 text-sm text-[#7A5F0C]">
                Una sesión suelta cuesta {SINGLE_SESSION_PRICE} €.
              </p>

              <p className="mt-6 text-sm font-semibold text-[#193F38]">
                Acceso completo activo, y además:
              </p>
              <ul className="mt-3.5 space-y-3.5 text-sm text-[#193F38]">
                {MEMBERSHIP_ADDS.map((item) => (
                  <li key={item.title} className="flex items-start gap-2.5">
                    <Check
                      size={16}
                      className="mt-0.5 shrink-0 text-[#7A5F0C]"
                      aria-hidden="true"
                    />
                    <span>
                      <strong className="block font-semibold text-[#193F38]">
                        {item.title}
                      </strong>
                      <small className="mt-0.5 block text-xs leading-relaxed text-[#535D59]">
                        {item.body}
                      </small>
                    </span>
                  </li>
                ))}
              </ul>

              <p className="mt-6 border-t border-[#193F38]/12 pt-4 text-xs leading-relaxed text-[#535D59]">
                Si además tienes acceso permanente, lo conservas intacto al cancelar la suscripción.
              </p>
            </article>
          </div>
        </div>

        {/* La tabla completa, para quien quiera comparar línea a línea */}
        <details className={styles.compare}>
          <summary>
            Comparar los tres planes línea a línea
            <ChevronDown size={18} aria-hidden="true" />
          </summary>
        <div className="mt-4 overflow-x-auto rounded-2xl bg-[#FFFDF9]">
          <table className="w-full min-w-[34rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#193F38]/10 bg-[#F3EFE6]/70">
                <th className="px-5 py-4 font-display text-base font-medium text-[#193F38]">
                  Comparativa rápida de servicios
                </th>
                <th className="px-4 py-4 text-center text-xs font-semibold text-[#535D59]">
                  Gratis
                </th>
                <th className="px-4 py-4 text-center text-xs font-semibold text-[#193F38]">
                  Acceso completo
                </th>
                <th className="px-4 py-4 text-center text-xs font-semibold text-[#7A5F0C]">
                  Acompañamiento
                </th>
              </tr>
            </thead>
            <tbody>
              {COMPARISON_ROWS.map((row) => (
                <tr
                  key={row.feature}
                  className="border-b border-[#193F38]/8 last:border-b-0"
                >
                  <td className="px-5 py-3.5 font-medium text-[#193F38]">
                    {row.feature}
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <CellValue value={row.free} />
                  </td>
                  <td className="bg-[#FAF6E8]/60 px-4 py-3.5 text-center">
                    <CellValue value={row.lifetime} />
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <CellValue value={row.membership} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </details>

        {/* Stripe Trust Pill */}
        <div className="mt-10 flex justify-center" data-gsap="reveal">
          <p className="flex max-w-xl items-start gap-2.5 text-sm text-[#535D59]">
            <LockKeyhole size={16} className="mt-0.5 shrink-0 text-[#236C58]" aria-hidden="true" />
            <span>
              El pago se realiza dentro de tu cuenta a través de Stripe. Consulta las{" "}
              <Link
                href="/terms"
                className="font-semibold text-[#193F38] underline decoration-[#B8902E]/60 underline-offset-4 hover:text-[#236C58]"
              >
                condiciones de compra y acceso
              </Link>{" "}
              antes de elegir.
            </span>
          </p>
        </div>
      </div>
    </section>
  )
}
