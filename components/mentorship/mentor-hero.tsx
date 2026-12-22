import Image from "next/image"
import { CalendarDays, Clock, Globe2 } from "lucide-react"
import { MentorshipBookingDialog } from "@/components/mentorship/booking-dialog"
import { MENTOR_PROFILE, MENTOR_EXPERIENCE_LABEL } from "@/lib/mentor"
import { formatPriceDisplay } from "@/lib/pricing"

interface MentorHeroProps {
  mentor: {
    id: string
    name: string
    full_name: string
    session_price: number
    session_duration_minutes: number
    timezone: string
  }
  includedInMembership: boolean
  nextSlot?: string
  requestPending?: boolean
}

export function MentorHero({ mentor, includedInMembership, nextSlot, requestPending }: MentorHeroProps) {
  const available = !!nextSlot && (includedInMembership || mentor.session_price > 0)
  const estimate = mentor.id === "default-mentor"
  return (
    <section className="grid overflow-hidden mitra-surface rounded-3xl lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)]">
      <div className="relative min-h-60 bg-secondary lg:row-start-1 lg:min-h-full">
        <Image src={MENTOR_PROFILE.portrait} alt={`Retrato de ${MENTOR_PROFILE.name}`} fill
          sizes="(max-width: 1024px) 100vw, 45vw" priority className="object-cover object-top" />
        <span className="absolute bottom-4 left-4 rounded-lg bg-card/95 px-3 py-1 text-sm font-medium">
          {MENTOR_EXPERIENCE_LABEL}
        </span>
      </div>
      <div className="row-start-1 min-w-0 space-y-5 p-5 sm:p-8 lg:col-start-2">
        <div>
          <h2 className="font-display text-4xl font-medium leading-[1.05] tracking-tight text-forest">{MENTOR_PROFILE.name}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{MENTOR_PROFILE.title}</p>
        </div>
        <div className="space-y-3 rounded-2xl border border-hairline bg-secondary/60 p-5 text-sm">
          <p className="text-lg font-semibold">
            {includedInMembership ? "Sesión incluida en tu acceso"
              : mentor.session_price > 0 ? `${formatPriceDisplay(mentor.session_price)} por sesión${estimate ? " · orientativo" : ""}`
              : "Precio por confirmar"}
          </p>
          <p className="flex flex-wrap gap-x-4 gap-y-2 text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><Clock className="size-4" aria-hidden />{mentor.session_duration_minutes} min</span>
            <span className="inline-flex items-center gap-1.5"><Globe2 className="size-4" aria-hidden />{mentor.timezone}</span>
          </p>
          <p className="flex items-start gap-2">
            <CalendarDays className="mt-0.5 size-4 shrink-0 text-primary-strong" aria-hidden />
            {available ? `Próximo horario · ${new Date(nextSlot).toLocaleString("es-ES", {
              timeZone: mentor.timezone, day: "numeric", month: "long", hour: "2-digit", minute: "2-digit",
            })}` : requestPending ? "Tu solicitud está pendiente de revisión."
              : "Sin horarios para reservar ahora. Envía tu solicitud para coordinar una fecha."}
          </p>
        </div>
        {(available || !requestPending) && (
          <MentorshipBookingDialog mentor={{ ...mentor, included: includedInMembership }}
            triggerLabel={available ? "Elegir día y hora" : "Solicitar sesión"} requestPending={requestPending} />
        )}
        <p className="text-sm leading-relaxed text-muted-foreground">{MENTOR_PROFILE.bio}</p>
        <ul className="flex flex-wrap gap-2">
          {MENTOR_PROFILE.specialties.map(specialty => (
            <li key={specialty} className="rounded-full border border-hairline px-3 py-1 text-xs text-forest">{specialty}</li>
          ))}
        </ul>
      </div>
    </section>
  )
}
