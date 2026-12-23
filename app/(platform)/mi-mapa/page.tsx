import { WhyVideo } from "@/components/video/why-video"
import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { redirect } from "next/navigation"
import {
  ArrowLeft,
  ArrowRight,
  ChartPie,
  MoonStar,
  Settings2,
} from "lucide-react"
import { getAuthUser, getUserProfile } from "@/lib/data-access"
import { createClient } from "@/lib/supabase/server"
import { LIFE_AREAS, type LifeWheelInput } from "@/lib/life-wheel"
import { readEmotionalRecords } from "@/lib/emotional/server"
import { WheelChart } from "@/components/life-wheel/wheel-chart"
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
        <h1 className="font-display text-4xl">Mi cielo de origen</h1>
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
    .select("scores,focus")
    .eq("user_id", owner)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle()
  const scores = data?.scores as LifeWheelInput["scores"] | undefined
  const focus = LIFE_AREAS.find((area) => area.key === data?.focus)?.label

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-8 text-forest [overflow-wrap:anywhere]">
      <header className="space-y-2 border-b border-hairline pb-6 dark:text-foreground">
        <p className="mitra-eyebrow">Autoconocimiento</p>
        <h1 className="font-display text-4xl font-medium leading-[1.05] tracking-tight sm:text-5xl">Mi mapa</h1>
        <p className="text-muted-foreground">Hay muchas formas de conocerte. Elige la que te sirva hoy.</p>
        <WhyVideo id="mapa" className="!mt-5" />
      </header>
      {/* La rueda es el mapa de verdad: se enseña, no se enlaza en una lista. */}
      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <Link
          href="/rueda-de-la-vida"
          className="mitra-surface group grid items-center gap-4 rounded-3xl p-6 transition-shadow duration-300 hover:shadow-[0_12px_32px_#1b2b2914] sm:grid-cols-2 sm:p-8"
        >
          {scores ? (
            <WheelChart scores={scores} />
          ) : (
            <span className="mx-auto grid size-32 place-items-center rounded-full bg-forest-soft">
              <ChartPie size={56} strokeWidth={1.2} aria-hidden />
            </span>
          )}
          <span>
            <span className="mitra-eyebrow">Rueda de la vida</span>
            <strong className="my-2 block font-display text-3xl font-medium leading-tight">
              {focus ?? "Tu primer retrato"}
            </strong>
            <span className="block text-muted-foreground">
              {focus ? "La prioridad que elegiste la última vez." : "Valora ocho áreas y elige una prioridad."}
            </span>
            <span className="mt-5 inline-flex items-center gap-2 font-semibold">
              {focus ? "Abrir mi rueda" : "Empezar"} <ArrowRight size={18} aria-hidden className="transition-transform duration-200 group-hover:translate-x-0.5" />
            </span>
          </span>
        </Link>
        <a
          href="/mi-mapa/evolucion"
          className="group flex h-full flex-col justify-between gap-8 rounded-3xl bg-stage p-6 text-[#fffdf9] shadow-[0_16px_48px_#0e1a2a22] transition-transform duration-300 hover:-translate-y-0.5 sm:p-8"
        >
          <Image
            src="/mitra/11.webp"
            width={80}
            height={80}
            alt=""
            className="size-12 shrink-0 rounded-full bg-[#fffdf9] object-contain p-1 sm:size-20"
          />
          <span>
            <span className="text-sm font-semibold text-primary-soft">
              Semana privada
            </span>
            <strong className="my-1 block font-display text-3xl font-medium">Mi evolución</strong>
            <span>Compara tus emociones y prácticas semana a semana.</span>
          </span>
          <span className="inline-flex items-center gap-2 font-semibold text-primary-soft">
              Ver mis semanas <ArrowRight size={18} aria-hidden />
            </span>
        </a>
      </div>

      <section className="space-y-4 pt-2">
        <h2 className="font-display text-2xl font-medium dark:text-foreground">Conocerme mejor</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
          <Tile title="Mis patrones" detail="Emociones, situaciones y necesidades" art={6} href="/reflexion#patrones" />
          <Tile title="Señales del cuerpo" detail="Sensaciones, energía y descanso" art={8} href="/mi-mapa?vista=cuerpo" />
          <Tile title="Personalidad" detail="Cinco tendencias y sus matices" art={11} href="/mi-mapa?vista=personalidad" />
          <Tile title="Temperamento" detail="Intensidad, atención y recuperación" art={0} href="/mi-mapa?vista=temperamento" />
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-hairline pt-4 dark:text-foreground">
        <Link href="/mi-mapa?vista=carta" className="group inline-flex min-h-11 items-center gap-3">
          <MoonStar size={20} aria-hidden />
          <span>
            <strong className="block">Carta natal</strong>
            <span className="text-sm text-muted-foreground">Exploración simbólica · Opcional</span>
          </span>
          <ArrowRight size={18} aria-hidden className="transition-transform duration-200 group-hover:translate-x-0.5" />
        </Link>
        <Link href="/profile/settings" className="inline-flex min-h-11 items-center gap-2 text-sm hover:underline">
          <Settings2 size={18} aria-hidden /> Privacidad y preferencias
        </Link>
      </div>
    </div>
  )
}

function Tile({ title, detail, href, art }: { title: string; detail: string; href: string; art: number }) {
  return (
    <Link
      href={href}
      className="mitra-surface flex flex-col rounded-3xl p-4 transition-shadow duration-300 hover:shadow-[0_12px_32px_#1b2b2914] sm:p-6"
    >
      <Image src={`/mitra/${art}.webp`} alt="" width={96} height={96} className="mb-4 size-16 object-contain mix-blend-multiply sm:size-20" />
      <strong className="block font-display text-lg font-medium leading-tight sm:text-xl">{title}</strong>
      <span className="mt-1 text-sm text-muted-foreground">{detail}</span>
    </Link>
  )
}
