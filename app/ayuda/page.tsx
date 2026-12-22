import Link from "next/link"
import { LifeBuoy } from "lucide-react"

export const metadata = { title: "Necesito ayuda" }

export default function HelpPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-6 p-5 py-10 text-[#193f38]">
      <Link href="/dashboard" className="inline-block py-2 font-bold underline">
        ← Volver a Mitra
      </Link>
      <LifeBuoy size={40} aria-hidden />
      <h1 className="font-display text-4xl">Necesito apoyo ahora</h1>
      <section className="space-y-4 rounded-3xl border bg-[#fffdf9] p-6">
        <h2 className="font-display text-2xl">Si hay peligro inmediato</h2>
        <p>
          Llama al número de emergencias de tu país. Si estás en España, llama al{" "}
          <a href="tel:112" className="font-bold underline">
            112
          </a>
          .
        </p>
        <p>
          En España, si tienes pensamientos de suicidio o te preocupa alguien cercano, puedes llamar
          al{" "}
          <a href="tel:024" className="font-bold underline">
            024
          </a>{" "}
          o{" "}
          <a
            href="https://www2.cruzroja.es/web/cruzroja/chat-linea024"
            className="font-bold underline"
            rel="noreferrer"
          >
            abrir el chat de Cruz Roja
          </a>
          .
        </p>
        <a
          className="inline-block py-2 text-sm underline"
          rel="noreferrer"
          href="https://www.sanidad.gob.es/linea024/home.htm"
        >
          Información del Ministerio de Sanidad
        </a>
      </section>
      <h2 className="font-display text-2xl">Puedes pedir compañía</h2>
      <p>Si te sirve, envía un mensaje a alguien de confianza.</p>
      <blockquote className="rounded-2xl bg-[#dfefe1] p-5">
        «Estoy pasando un momento difícil. ¿Puedes llamarme o quedarte conmigo un rato?»
      </blockquote>
      <p>
        Mitra es una herramienta educativa. El diario, los círculos y el asistente no ofrecen
        atención clínica ni se supervisan en tiempo real. Si necesitas apoyo profesional, contacta
        con tu centro de salud.
      </p>
    </main>
  )
}
