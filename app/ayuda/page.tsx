import Image from "next/image"
import Link from "next/link"
import { ArrowLeft, MessageCircle, Phone } from "lucide-react"

export const metadata = { title: "Necesito ayuda" }

const callClass =
  "flex min-h-20 items-center gap-4 rounded-2xl px-5 py-4 transition-colors active:scale-[.99]"

export default function HelpPage() {
  return (
    <main className="mx-auto max-w-2xl px-5 pb-16 pt-6 text-forest sm:pt-10">
      <Link
        href="/dashboard"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium hover:underline"
      >
        <ArrowLeft size={18} aria-hidden="true" /> Volver a Mitra
      </Link>
      <h1 className="mt-6 text-4xl sm:text-5xl">Necesito apoyo ahora</h1>

      <section className="mt-8" aria-labelledby="peligro">
        <h2 id="peligro" className="text-2xl">
          Si hay peligro inmediato
        </h2>
        <p className="mt-2 text-muted-foreground">
          Fuera de España, llama al número de emergencias de tu país.
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <a href="tel:112" className={`${callClass} bg-forest text-white hover:bg-[#194d42]`}>
            <Phone size={22} aria-hidden="true" />
            <span>
              <span className="block font-display text-2xl leading-tight">112</span>
              <span className="text-sm text-white/80">Emergencias en España</span>
            </span>
          </a>
          <a href="tel:024" className={`${callClass} bg-primary hover:bg-primary/85`}>
            <Phone size={22} aria-hidden="true" />
            <span>
              <span className="block font-display text-2xl leading-tight">024</span>
              <span className="text-sm">Si piensas en el suicidio, o te preocupa alguien</span>
            </span>
          </a>
        </div>
        <div className="mt-4 flex flex-wrap gap-x-7">
          <a
            href="https://www2.cruzroja.es/web/cruzroja/chat-linea024"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold hover:underline"
          >
            <MessageCircle size={17} aria-hidden="true" /> Abrir el chat de Cruz Roja
          </a>
          <a
            href="https://www.sanidad.gob.es/linea024/home.htm"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center text-sm text-muted-foreground hover:underline"
          >
            Información del Ministerio de Sanidad
          </a>
        </div>
      </section>

      <section className="mt-12 grid items-center gap-6 sm:grid-cols-[1fr_9rem]" aria-labelledby="compania">
        <div>
          <h2 id="compania" className="text-2xl">
            Puedes pedir compañía
          </h2>
          <p className="mt-2 text-muted-foreground">
            Si te sirve, envía este mensaje a alguien de confianza.
          </p>
          <blockquote className="mt-4 font-display text-xl leading-snug">
            «Estoy pasando un momento difícil. ¿Puedes llamarme o quedarte conmigo un rato?»
          </blockquote>
        </div>
        <Image
          src="/mitra/10.webp"
          alt=""
          width={180}
          height={180}
          className="hidden mix-blend-multiply sm:block"
        />
      </section>

      <p className="mt-12 border-t border-hairline pt-6 text-sm leading-relaxed text-muted-foreground">
        Mitra es una herramienta educativa. El diario, los círculos y el asistente no ofrecen
        atención clínica ni se supervisan en tiempo real. Si necesitas apoyo profesional, contacta
        con tu centro de salud.
      </p>
    </main>
  )
}
