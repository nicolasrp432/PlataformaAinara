import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { redirect } from "next/navigation"
import {
  ArrowLeft,
  ArrowRight,
  ChartPie,
  ChevronRight,
  Eye,
  Fingerprint,
  MoonStar,
  Settings2,
} from "lucide-react"
import { getAuthUser, getUserProfile } from "@/lib/data-access"
import { createClient } from "@/lib/supabase/server"
import { LIFE_AREAS } from "@/lib/life-wheel"
import { readEmotionalRecords } from "@/lib/emotional/server"
import { ChartPanel } from "@/components/profile/chart-panel"
import { isSection } from "@/components/profile/map-content"
import { MapExercise } from "@/components/profile/map-exercise"

export const metadata: Metadata = {
  title: "Mi mapa",
  description: "Explora tus tendencias, tu ritmo de reacción y las señales de tu cuerpo.",
}

export default async function MapPage({
  searchParams,
}: {
  searchParams: Promise<{ vista?: string }>
}) {
  const [user, { vista }] = await Promise.all([getAuthUser(), searchParams])
  if (!user) redirect("/login")

  let content
  if (vista === "carta") {
    const profile = await getUserProfile(user.id)
    if (!profile) throw new Error("No se pudo consultar el perfil.")
    content = (
      <>
        <h1 className="font-serif text-4xl">Mi cielo de origen</h1>
        <ChartPanel
          userData={{
            id: user.id,
            full_name: profile.full_name || user.user_metadata?.full_name || "Usuario",
            birth_date: profile.birth_date || null,
            birth_city: profile.birth_city || null,
            birth_time: profile.birth_time || null,
          }}
        />
      </>
    )
  } else if (isSection(vista)) {
    const records = await readEmotionalRecords("map")
    const history =
      records?.filter((entry) => entry.user_id === user.id && entry.payload.section === vista) ??
      null
    content = (
      <MapExercise key={user.id + vista} owner={user.id} section={vista} history={history} />
    )
  } else {
    return <MapHome owner={user.id} />
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4 pb-8 text-forest [overflow-wrap:anywhere] dark:text-foreground">
      <Link
        href="/mi-mapa"
        className="inline-flex min-h-11 items-center gap-2 font-semibold hover:underline"
      >
        <ArrowLeft size={18} aria-hidden /> Mi mapa
      </Link>
      {content}
    </div>
  )
}

async function MapHome({ owner }: { owner: string }) {
  const db = await createClient()
  const { data } = await db
    .from("life_wheel_entries")
    .select("focus")
    .eq("user_id", owner)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle()
  const focus = LIFE_AREAS.find((area) => area.key === data?.focus)?.label

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-8 text-forest [overflow-wrap:anywhere]">
      <header className="space-y-2 border-b border-hairline pb-6 dark:text-foreground">
        <p className="mitra-eyebrow">Autoconocimiento</p>
        <h1 className="font-display text-4xl font-medium leading-[1.05] tracking-tight sm:text-5xl">Mi mapa</h1>
        <p className="text-muted-foreground">Hay muchas formas de conocerte. Elige la que te sirva hoy.</p>
      </header>
      <a
        href="/mi-mapa/evolucion"
        className="group flex items-center gap-3 rounded-3xl bg-stage p-5 text-[#fffdf9] shadow-[0_16px_48px_#0e1a2a22] transition-transform duration-300 hover:-translate-y-0.5 sm:gap-5 sm:p-7"
      >
        <Image
          src="/mitra/11.webp"
          width={80}
          height={80}
          alt=""
          className="size-12 shrink-0 rounded-full bg-[#fffdf9] object-contain p-1 sm:size-20"
        />
        <span className="grow">
          <span className="text-xs font-bold uppercase tracking-[0.12em] text-primary-soft">
            Semana privada
          </span>
          <strong className="my-1 block font-display text-3xl font-medium">Mi evolución</strong>
          <span>Compara tus emociones y prácticas semana a semana.</span>
        </span>
        <ArrowRight className="shrink-0" aria-hidden />
      </a>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section className="mitra-surface space-y-2 rounded-3xl p-4 sm:p-7">
          <h2 className="flex items-center gap-2 pb-2 font-display text-2xl font-medium">
            <Eye aria-hidden /> Lo que observo
          </h2>
          <Destination
            title="Mis patrones"
            detail="Emociones, situaciones y necesidades"
            art={6}
            href="/reflexion#patrones"
          />
          <Destination
            title="Señales del cuerpo"
            detail="Sensaciones, energía y descanso"
            art={8}
            href="/mi-mapa?vista=cuerpo"
          />
          <Destination
            title="Rueda de la vida"
            detail={
              focus ? `Tu última prioridad · ${focus}` : "Ocho áreas para elegir una prioridad"
            }
            href="/rueda-de-la-vida"
          />
        </section>
        <div className="space-y-5">
          <section className="mitra-surface space-y-2 rounded-3xl p-4 sm:p-7">
            <h2 className="flex items-center gap-2 pb-2 font-display text-2xl font-medium">
              <Fingerprint aria-hidden /> Cómo suelo reaccionar
            </h2>
            <Destination
              title="Personalidad"
              detail="Cinco tendencias y sus matices"
              art={11}
              href="/mi-mapa?vista=personalidad"
            />
            <Destination
              title="Temperamento"
              detail="Intensidad, atención y recuperación"
              art={0}
              href="/mi-mapa?vista=temperamento"
            />
          </section>
          <section className="mitra-surface space-y-3 rounded-3xl p-5 sm:p-7">
            <p className="mitra-eyebrow">
              Exploración simbólica · Opcional
            </p>
            <div className="flex items-center gap-4">
              <Image
                src="/mitra/7.webp"
                width={84}
                height={84}
                alt=""
                className="size-20 object-contain mix-blend-multiply"
              />
              <div>
                <h2 className="font-display text-2xl font-medium">Carta natal</h2>
                <p className="text-sm">Explora los símbolos y elige una pregunta para tu diario.</p>
              </div>
            </div>
            <Link
              href="/mi-mapa?vista=carta"
              className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-forest px-4 font-semibold text-white transition-colors hover:bg-forest-muted"
            >
              <MoonStar size={18} aria-hidden /> Abrir la carta <ArrowRight size={18} aria-hidden />
            </Link>
          </section>
          <Link
            href="/profile/settings"
            className="inline-flex min-h-11 items-center gap-2 hover:underline dark:text-foreground"
          >
            <Settings2 size={18} aria-hidden /> Privacidad y preferencias
          </Link>
        </div>
      </div>
    </div>
  )
}

function Destination({
  title,
  detail,
  href,
  art,
}: {
  title: string
  detail: string
  href: string
  art?: number
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-2xl p-3 transition-colors hover:bg-secondary sm:p-4"
    >
      {art === undefined ? (
        <span className="grid size-11 shrink-0 sm:size-14 place-items-center rounded-full bg-[#ffedb4]">
          <ChartPie size={31} strokeWidth={1.6} aria-hidden />
        </span>
      ) : (
        <Image
          src={`/mitra/${art}.webp`}
          alt=""
          width={64}
          height={64}
          className="size-11 shrink-0 sm:size-14 object-contain mix-blend-multiply"
        />
      )}
      <span className="min-w-0 flex-1">
        <strong className="block text-base sm:text-lg">{title}</strong>
        <span className="text-sm">{detail}</span>
      </span>
      <ChevronRight className="shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5" size={19} aria-hidden />
    </Link>
  )
}
