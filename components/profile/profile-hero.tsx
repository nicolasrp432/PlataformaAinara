import Image from "next/image"
import type { ReactNode } from "react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { getInitials } from "@/lib/utils"

/** Cabecera de identidad compartida por el perfil propio y el público. */
export function ProfileHero({
  name,
  avatarUrl,
  detail,
  bio,
  facts,
  actions,
}: {
  name: string
  avatarUrl?: string | null
  detail?: ReactNode
  bio?: ReactNode
  facts: { label: string; value: ReactNode }[]
  actions?: ReactNode
}) {
  return (
    <header className="ainara-panel !p-0 text-forest [overflow-wrap:anywhere]">
      <div aria-hidden className="relative h-32 overflow-hidden rounded-t-[calc(1.5rem-1px)] sm:h-48">
        <Image unoptimized priority fill src="/mitra/colinas.webp" alt="" className="object-cover object-[50%_64%]" />
      </div>
      <div className="px-5 pb-5 sm:px-8 sm:pb-7">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <Avatar className="relative -mt-12 size-24 shrink-0 border-4 border-card bg-card sm:-mt-16 sm:size-32">
            <AvatarImage alt="" src={avatarUrl || undefined} />
            <AvatarFallback className="bg-forest font-display text-3xl font-medium text-white sm:text-4xl">
              {getInitials(name)}
            </AvatarFallback>
          </Avatar>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
        <h1 className="mt-4 font-display text-3xl font-medium leading-tight tracking-tight sm:text-4xl">{name}</h1>
        {detail && <p className="mt-1 text-muted-foreground">{detail}</p>}
        {bio && <div className="mt-4 max-w-prose whitespace-pre-wrap leading-relaxed">{bio}</div>}
        <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3 border-t border-hairline pt-4">
          {facts.map(({ label, value }) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="font-display text-2xl font-medium leading-tight tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </header>
  )
}
