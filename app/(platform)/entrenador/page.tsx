import { WhyVideo } from "@/components/video/why-video"
import Image from "next/image"
import {
  ArrowRight,
  ArrowLeft,
  LockKeyhole,
  Footprints,
  UsersRound,
  CalendarDays,
  ChevronRight,
  Sun,
  Sparkles,
  Goal,
  Route,
  Sprout,
  ChartPie,
} from "lucide-react"
import { getAccessTier } from "@/lib/data-access"
import { hasFullAccess } from "@/lib/access"
import { requireUser } from "@/lib/guards"
import { skills, skillKeys } from "@/lib/practice"
import { readCoach, challengeFields } from "@/lib/emotional/coach-data"
import { type Challenge, outcomes } from "@/lib/emotional/coach"
import { createClient } from "@/lib/supabase/server"
import { DailyChallenge, PastChallenge } from "@/components/coach/daily"
import { SkillTileContent, skillTile } from "@/components/practice/skill-links"
import { PracticeShortcuts } from "@/components/practice/shortcuts"

export const metadata = { title: "Entrenador emocional", robots: { index: false, follow: false } }
const box = "min-w-0 space-y-4 rounded-xl bg-white ring-1 ring-forest/[.07] p-5 sm:p-6"
const link =
  "inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline-offset-4 hover:underline"
async function previous(owner: string, day: string, offset: number) {
  const db = await createClient()
  const { data, error } = await db
    .from("daily_challenges")
    .select(challengeFields)
    .eq("user_id", owner)
    .lt("day", day)
    .order("day", { ascending: false })
    .range(offset * 7, offset * 7 + 7)
  return error ? null : (data as Challenge[])
}
export default async function CoachPage({
  searchParams,
}: {
  searchParams: Promise<{ habilidad?: string; pagina?: string }>
}) {
  const [user, query] = await Promise.all([requireUser("/entrenador"), searchParams])
  const page =
    typeof query.pagina === "string" && /^[1-9]\d{0,3}$/.test(query.pagina)
      ? Number(query.pagina)
      : 0
  const [data, tier] = await Promise.all([
    readCoach(user.id, query.habilidad),
    getAccessTier(user.id),
  ])
  const { focus, pace, range, goal, area, history, today, day, dailyError, partial } = data
  const { skill } = focus,
    current = skills[skill]
  const past = dailyError ? null : await previous(user.id, day, page)
  const exercise = "/entrenador/ejercicio?habilidad=" + skill + "&modo="
  const historyHref = (index: number) =>
    "/entrenador?habilidad=" + skill + "&pagina=" + index + "#historial"
  const month = new Date(day).toLocaleDateString("es-ES", { timeZone: "UTC", month: "long" })
  return (
    <div className="mx-auto max-w-5xl space-y-4 pb-8 sm:space-y-5 text-forest [overflow-wrap:anywhere]">
      <header className="space-y-2 dark:text-foreground">
        <div className="flex items-center justify-between gap-2 text-sm font-semibold">
          <a
            className="inline-flex min-h-11 items-center gap-2 hover:underline"
            href="/acompanamiento"
          >
            <ArrowLeft size={17} aria-hidden />
            Mi guía
          </a>
          <span className="inline-flex gap-2 items-center">
            <LockKeyhole size={15} aria-hidden />
            Práctica privada
          </span>
        </div>
        <h1 className="pb-2 font-display text-[clamp(1.45rem,7vw,2rem)] tracking-tight sm:text-4xl">
          Entrenador emocional
        </h1>
        <WhyVideo id="entrenador" className="-mt-3" />
        <PracticeShortcuts
          name="Entrenador"
          items={[
            { href: "#sesion", label: "Ejercicio", icon: Sparkles },
            { href: "#reto", label: "Reto de hoy", short: "Reto", icon: Footprints },
            {
              href: "/entrenador/mes",
              label: "Revisión mensual",
              short: "Revisión",
              icon: CalendarDays,
            },
            ...(hasFullAccess(tier)
              ? [
                  {
                    href: "#comunidad",
                    label: "Círculo de práctica",
                    short: "Círculo",
                    icon: UsersRound,
                  },
                ]
              : []),
          ]}
        />
      </header>
      {(partial || dailyError) && (
        <p role="alert" className="rounded-2xl bg-[#fff0ce] p-4">
          Faltan datos para personalizar tu sesión. Puedes elegir otro ejercicio.{" "}
          <a className={link} href="/entrenador">
            Reintentar
          </a>
        </p>
      )}
      <section
        id="sesion"
        className="relative isolate scroll-mt-24 overflow-hidden rounded-xl bg-[#fff0ce]"
      >
        <div className="absolute right-0 top-0 -z-10 h-24 w-[47%] md:h-full md:w-[46%]">
          <Image
            src="/mitra/colinas.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 767px) 52vw, 460px"
            className="object-cover object-[72%_center]"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#fff0ce] via-[#fff0ce]/40 to-transparent md:via-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#fff0ce] via-[#fff0ce]/45 to-transparent md:hidden" />
        </div>
        <div className="space-y-3 p-4 sm:p-6 md:w-[60%] lg:p-7">
          <div className="flex max-w-[60%] items-center gap-2 text-sm font-semiboldr">
            <Sun size={18} aria-hidden />
            {pace.label}
          </div>
          <h2 className="max-w-[65%] text-balance font-display text-2xl leading-tight tracking-tight sm:text-3xl md:max-w-none lg:text-4xl">
            {current.title}
          </h2>
          <p className="text-sm leading-relaxed sm:text-base">
            {focus.reason} {pace.reason}
          </p>
          {area && (
            <p className="inline-flex items-center gap-2 text-sm font-semibold">
              <ChartPie size={17} aria-hidden />
              Escenario · {area}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 pt-1 sm:justify-start">
            <a
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#194d42] px-4 py-3 text-center text-sm font-semibold sm:w-auto text-white hover:bg-[#236c58]"
              href={exercise + (pace.brief ? "breve" : "completo")}
            >
              {pace.brief ? "Empezar ensayo breve" : "Ensayar con un obstáculo"}
              <ArrowRight size={17} aria-hidden />
            </a>
            <a className={link} href={exercise + (pace.brief ? "completo" : "breve")}>
              {pace.brief ? "Probar con un obstáculo" : "Hacerlo más breve"}
            </a>
          </div>
        </div>
      </section>
      <nav aria-label="Elegir habilidad" className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
        {skillKeys.map((k) => (
          <a
            key={k}
            href={"/entrenador?habilidad=" + k + "#sesion"}
            aria-current={k === skill ? "true" : undefined}
            className={skillTile}
          >
            <SkillTileContent skill={k} selected={k === skill} />
          </a>
        ))}
      </nav>
      <div className="grid items-start gap-5 lg:grid-cols-[1.07fr_1fr]">
        <div className="min-w-0 space-y-5">
          <section id="reto" className="scroll-mt-24 space-y-4 rounded-xl bg-[#dfeee0] p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-2xl sm:text-3xl">
              <Footprints aria-hidden size={24} />
              Reto de hoy
            </h2>
            {today && today.skill !== skill && (
              <p>Tu reto se conserva aunque ensayes otra habilidad.</p>
            )}
            {dailyError ? (
              <p role="status">No se pudo consultar tu reto.</p>
            ) : (
              <DailyChallenge
                key={user.id + day + skill + (today?.updated_at ?? "new")}
                owner={user.id}
                day={day}
                skill={skill}
                brief={pace.brief}
                history={history}
                record={today}
              />
            )}
            <p className="border-t border-forest/10 pt-3 text-sm text-[#3d6056]">
              Un reto al día (UTC). Puedes volver después o dejarlo pasar sin perder puntos.
            </p>
          </section>
          <section className={box + " scroll-mt-24"} id="historial">
            <h2 className="font-display text-2xl">Mis últimos siete días</h2>
            {dailyError ? (
              <p>No se pudo consultar la semana.</p>
            ) : (
              <ol className="grid grid-cols-7 gap-1">
                {range.days.map((d) => {
                  const row = history.find((c) => c.day === d.iso)
                  return (
                    <li key={d.iso} className="flex flex-col items-center gap-1 text-sm">
                      <span>{d.weekday}</span>
                      <span
                        className={
                          "inline-flex aspect-square w-full max-w-10 items-center justify-center rounded-full " +
                          (row?.status === "tried" || row?.status === "difficult"
                            ? "bg-[#194d42] font-semibold text-white"
                            : row
                              ? "bg-[#f6d25c]"
                              : "bg-[#f5f1e7]")
                        }
                      >
                        {d.number}
                        <span className="sr-only">
                          {" "}
                          · {row ? outcomes[row.status] : "Sin reto"}
                        </span>
                      </span>
                    </li>
                  )
                })}
              </ol>
            )}
            {!dailyError && (
              <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold">
                <li className="inline-flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-[#194d42]" aria-hidden />
                  Lo probé o me costó
                </li>
                <li className="inline-flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-[#f6d25c]" aria-hidden />
                  Pendiente o sin ocasión
                </li>
              </ul>
            )}
            <h3 className="font-semibold">Retos anteriores</h3>
            {past === null ? (
              <p>No se pudo consultar el historial.</p>
            ) : past.length ? (
              past
                .slice(0, 7)
                .map((c) => <PastChallenge key={c.id + c.updated_at} owner={user.id} record={c} />)
            ) : (
              <p>Aquí podrás revisar cada reto a partir del día siguiente.</p>
            )}
            <div className="flex flex-wrap justify-between gap-2 text-sm">
              {page > 0 && (
                <a href={historyHref(page - 1)} className={link}>
                  Más recientes
                </a>
              )}
              {past && past.length > 7 && (
                <a href={historyHref(page + 1)} className={link}>
                  Más antiguos
                </a>
              )}
            </div>
          </section>
        </div>
        <div className="min-w-0 space-y-5">
          <section className="space-y-3 rounded-xl bg-[#eee9f9] p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-2xl sm:text-3xl">
              <CalendarDays size={23} aria-hidden />
              Mi mes de {month}
            </h2>
            <p>Repasa tus emociones, los días de práctica y los retos que probaste.</p>
            <a href="/entrenador/mes" className={link}>
              Hacer mi revisión mensual
              <ArrowRight size={17} aria-hidden />
            </a>
          </section>
          {hasFullAccess(tier) && (
            <section id="comunidad" className={box + " scroll-mt-24"}>
              <h2 className="flex items-center gap-2 font-display text-2xl">
                <UsersRound size={23} aria-hidden />
                Practicar en compañía
              </h2>
              <p>
                Esta semana en «{current.theme}» puedes leer, responder o compartir tu experiencia.
              </p>
              <a className={link} href={"/taberna?habilidad=" + skill + "&experiencia=1"}>
                Ver la experiencia del círculo
                <ChevronRight size={17} aria-hidden />
              </a>
            </section>
          )}
          <nav
            aria-label="Seguir entrenando"
            className="grid gap-1 rounded-xl bg-white p-3 ring-1 ring-forest/[.07]"
          >
            {[
              {
                href: "/acompanamiento#objetivo",
                label: goal ? "Revisar mi objetivo" : "Elegir un objetivo",
                icon: Goal,
              },
              {
                href: "/itinerario?habilidad=" + skill,
                label: "Seguir mi itinerario",
                icon: Route,
              },
              { href: "/practicar", label: "Mis ensayos en Mi jardín", icon: Sprout },
              { href: "/rueda-de-la-vida", label: "Revisar mi Rueda de la Vida", icon: ChartPie },
            ].map(({ href, label, icon: Icon }) => (
              <a
                key={href}
                href={href}
                className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold hover:bg-forest-soft"
              >
                <Icon size={18} aria-hidden />
                <span className="grow">{label}</span>
                <ChevronRight size={16} aria-hidden />
              </a>
            ))}
          </nav>
        </div>
      </div>
    </div>
  )
}
