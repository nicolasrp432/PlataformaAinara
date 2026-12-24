import * as React from "react"
import Link from "next/link"
import Image from "next/image"
import { Check } from "lucide-react"
import { BrandMark, Wordmark } from "@/components/ui/brand"

const INCLUDED = [
  "La primera clase de cada formación",
  "Tu diario privado",
  "Tu rueda de la vida",
]

/** Marco común de todas las pantallas de acceso: entrar, registrarse y recuperar la contraseña. */
export function AuthLayout({
  title,
  description,
  tabs,
  children,
}: {
  title: string
  description?: React.ReactNode
  tabs?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <main className="min-h-dvh [--color-primary-strong:#193f38] bg-[#faf9f5] text-[#193f38] lg:grid lg:grid-cols-[1.05fr_1fr] lg:p-4">
      <aside className="relative h-28 overflow-hidden rounded-b-[1.75rem] bg-[#10231f] lg:h-auto lg:rounded-[2rem]">
        <Image
          src="/mitra/puerta.webp"
          alt=""
          fill
          priority
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="object-cover object-[78%_62%] lg:object-[84%_50%]"
        />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#0d1d1a]/75 to-transparent lg:bg-gradient-to-t lg:from-[#0d1d1a]/90 lg:via-[#0d1d1a]/25" />
        <div className="relative flex h-full flex-col justify-center px-5 pt-[env(safe-area-inset-top)] sm:px-8 lg:justify-between lg:p-10">
          <Link href="/" className="inline-flex w-fit items-center gap-2.5 rounded-full" aria-label="Mitra, volver al inicio">
            <BrandMark size="md" />
            <Wordmark size="md" className="text-white" />
          </Link>
          <div className="hidden max-w-md text-white lg:block">
            <p className="text-balance font-display text-5xl font-medium leading-[1.05]">Entra. Es tu espacio.</p>
            <ul className="mt-6 space-y-2.5 text-white/90">
              {INCLUDED.map((item) => (
                <li key={item} className="flex items-center gap-2.5">
                  <Check className="size-4 shrink-0 text-[#f6d25c]" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </aside>
      <section className="mx-auto flex w-full max-w-[27rem] flex-col justify-center gap-5 px-5 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-6 sm:px-6 lg:py-10">
        <header className="space-y-1.5">
          <h1 className="text-balance font-display text-[2rem] font-medium leading-tight tracking-tight sm:text-4xl">{title}</h1>
          {description && <p className="text-pretty leading-relaxed text-[#55645e]">{description}</p>}
        </header>
        {tabs && <React.Suspense fallback={<div className="h-[3.25rem] rounded-full bg-[#ebe8dc]" />}>{tabs}</React.Suspense>}
        {children}
      </section>
    </main>
  )
}

/** El botón principal de estas pantallas. */
export const authButton =
  "h-12 w-full rounded-full bg-[#193f38] text-base text-white hover:bg-[#305b51] md:h-12"
