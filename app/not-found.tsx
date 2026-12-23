import Image from "next/image"
import Link from "next/link"

export const metadata = { title: "Página no encontrada" }

export default function NotFound() {
  return (
    <main className="relative isolate flex min-h-svh flex-col justify-end overflow-hidden bg-stage px-6 pb-14 text-white sm:justify-center sm:px-[8vw] sm:pb-0">
      <Image
        src="/mitra/puerta.webp"
        alt=""
        fill
        priority
        sizes="100vw"
        className="-z-10 object-cover object-[72%_50%]"
      />
      <span
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-t from-stage via-stage/70 to-transparent sm:bg-gradient-to-r"
      />
      <h1 className="max-w-lg text-4xl text-white sm:text-6xl">Esta puerta no lleva a ningún sitio</h1>
      <p className="mt-4 max-w-md text-white/80">
        La página no existe o ha cambiado de lugar. Lo que has guardado sigue en tu cuenta.
      </p>
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Link
          href="/dashboard"
          className="inline-flex min-h-12 items-center rounded-full bg-primary px-7 font-semibold text-primary-foreground"
        >
          Ir a mi espacio
        </Link>
        <Link href="/" className="inline-flex min-h-12 items-center font-semibold hover:underline">
          Volver a la portada
        </Link>
      </div>
    </main>
  )
}
