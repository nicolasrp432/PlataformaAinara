import Link from "next/link"
import Image from "next/image"
import { BrandMark, Wordmark } from "@/components/ui/brand"

export function AuthLayout({
  register,
  children,
}: {
  register?: boolean
  children: React.ReactNode
}) {
  const logo = (
    <Link
      href="/"
      className="inline-flex items-center gap-2.5 rounded-lg"
      aria-label="Mitra, volver al inicio"
    >
      <BrandMark size="md" />
      <Wordmark size="md" />
    </Link>
  )
  return (
    <main className="grid min-h-dvh bg-[#faf9f5] text-[#193f38] lg:grid-cols-2">
      <aside className="hidden flex-col items-start m-4 rounded-3xl bg-[#dfeee0] p-10 lg:flex">
        {logo}
        <div className="m-auto max-w-lg py-12 text-center">
          <Image
            src="/mitra/colinas.webp"
            alt=""
            width={900}
            height={580}
            sizes="(min-width: 1024px) 420px, 1px"
            className="mx-auto mb-8 w-full max-w-[420px] rounded-2xl"
          />
          <p className="text-balance font-display text-4xl leading-tight xl:text-5xl">
            {register ? "Empieza por escucharte." : "Vuelve a tu práctica."}
          </p>
          <p className="mx-auto mt-4 max-w-sm text-pretty leading-relaxed">
            {register
              ? "Registra un momento, elige una práctica o descubre tu primera clase. Tú marcas el ritmo."
              : "Recuerda cómo te sentiste, retoma tu reto o dedica unos minutos a tu diario."}
          </p>
        </div>
      </aside>
      <section className="m-auto w-full max-w-[28rem] space-y-6 px-5 py-8 [&_input]:bg-white [&_input]:border-border/50 [&_button[type=submit]]:rounded-full [&_button[type=submit]]:bg-[#193f38] [&_button[type=submit]]:text-white [&_button[type=submit]]:hover:bg-[#305b51] sm:px-8 [&_input]:min-h-11 [&_button]:min-h-11">
        <div className="flex items-center justify-between rounded-xl bg-[#dfeee0] py-2 pl-4 pr-3 lg:hidden">
          {logo}
          <Image
            alt=""
            width={64}
            height={64}
            src="/mitra/11.webp"
            className="size-14 mix-blend-multiply"
          />
        </div>
        <header className="space-y-2 text-center">
          <h1 className="font-display text-3xl tracking-tight sm:text-4xl">
            {register ? "Crea tu cuenta" : "Hola de nuevo"}
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {register
              ? "La primera clase de cada curso es gratuita."
              : "Entra y sigue donde lo dejaste."}
          </p>
        </header>
        {children}
      </section>
    </main>
  )
}
