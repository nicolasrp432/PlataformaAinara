import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  LockKeyhole,
  ArrowRight,
  Heart,
  Footprints,
  Flag,
  CalendarDays,
  ChevronDown,
} from "lucide-react"
import { requireUser } from "@/lib/guards"
import { readMonth } from "@/lib/emotional/month-data"
import { monthPath, monthRange, monthSummary, type MonthRange } from "@/lib/emotional/month"
import { compareMoments } from "@/lib/emotional/patterns"
import * as vocabulary from "@/lib/emotional/moments"
import { skillKeys, skills } from "@/lib/practice"
import { LIFE_AREAS, scoreChange } from "@/lib/life-wheel"
import { WheelChart } from "@/components/life-wheel/wheel-chart"
import { PracticeArt } from "@/components/practice/skill-links"
import { MonthReflection } from "@/components/monthly/month-reflection"

export const metadata = { title: "Mi revisión mensual", robots: { index: false, follow: false } }
const move =
  "inline-flex min-h-11 px-2.5 items-center justify-center gap-1 rounded-full bg-white text-xs font-bold hover:bg-[#ffdc68] sm:px-4 sm:text-sm"
const link =
  "inline-flex min-h-11 items-center gap-2 text-sm font-bold underline-offset-4 hover:underline"
const card =
  "min-w-0 scroll-mt-24 space-y-4 rounded-xl bg-white ring-1 ring-[#193f38]/[.07] p-5 sm:p-6"
const date = (v: string) =>
  new Date(v).toLocaleDateString("es-ES", { timeZone: "UTC", day: "numeric", month: "short" })
export default async function Review({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string }>
}) {
  const params = await searchParams
  const range = monthRange(params.mes, Date.now())
  const { index, period } = range
  const user = await requireUser(monthPath(index))
  const data = await readMonth(user.id, range)
  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-10 text-[#193f38] [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold dark:text-foreground">
        <a href="/entrenador" className={link}>
          <ArrowLeft size={17} aria-hidden />
          Entrenador
        </a>
        <span className="inline-flex items-center gap-2">
          <LockKeyhole size={15} aria-hidden />
          Solo tú
        </span>
      </div>
      <header className="space-y-4 rounded-xl bg-gradient-to-br from-[#dceee6] to-[#e6f0eb] p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
              <CalendarDays size={16} aria-hidden /> {period} · UTC
            </p>
            <h1 className="mt-2 text-balance font-display text-2xl tracking-tight sm:text-4xl">
              Mi revisión mensual
            </h1>
          </div>
          <nav aria-label="Cambiar mes" className="flex flex-wrap items-center gap-2">
            {index < 11 && (
              <a href={monthPath(index + 1)} className={move}>
                <ChevronLeft size={18} aria-hidden />
                <span>Mes anterior</span>
              </a>
            )}
            {index > 0 && (
              <a href={monthPath(index - 1)} className={move}>
                <span>Mes siguiente</span>
                <ChevronRight size={18} aria-hidden />
              </a>
            )}
            {index > 1 && (
              <a
                href={monthPath(0)}
                className="inline-flex min-h-11 items-center rounded-full bg-white px-4 text-sm font-bold hover:bg-[#ffdc68]"
              >
                Este mes
              </a>
            )}
          </nav>
        </div>
        {data ? (
          <Balance range={range} data={data} />
        ) : (
          <div role="alert">
            No pudimos leer el mes completo.{" "}
            <a className={link} href={monthPath(index)}>
              Reintentar
            </a>
          </div>
        )}
      </header>
      {data && <Details range={range} data={data} />}
      <MonthReflection owner={user.id} key={user.id + range.start} period={period} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#fff0ce] p-5">
        <p className="font-display text-2xl">¿Qué quieres probar la próxima semana?</p>
        <a className={link} href="/acompanamiento#objetivo">
          Revisar mi objetivo <ArrowRight size={18} aria-hidden />
        </a>
      </div>
    </div>
  )
}

type Props = { range: MonthRange; data: NonNullable<Awaited<ReturnType<typeof readMonth>>> }
function summarize({ data, range }: Props, start = range.start, end = range.until) {
  return monthSummary(data.rows, data.challenges, start, end, {
    moods: vocabulary.moods,
    keys: skillKeys,
  })
}

function Balance(props: Props) {
  const { range } = props
  const current = summarize(props)
  const paired =
    range.shared === range.days ? current : summarize(props, range.start, range.pairedUntil)
  const before = summarize(props, range.from, range.previousUntil)
  const symbols = [Heart, Footprints, Flag]
  const singular = ["Emoción anotada", "Día de práctica", "Reto intentado"]
  const items = [
    [
      "Emociones anotadas",
      "emociones",
      current.moments.length,
      paired.moments.length,
      before.moments.length,
    ],
    ["Días de práctica", "retos", current.practiceDays, paired.practiceDays, before.practiceDays],
    ["Retos intentados", "retos", current.attempts, paired.attempts, before.attempts],
  ] as const
  return (
    <div id="balance" className="space-y-4">
      <p className="text-sm">
        {range.index === 0 ? "Desde el día 1 hasta ahora" : "Mes completo"}. ¿Qué te gustaría
        recordar?
      </p>
      <div className="grid grid-cols-3 divide-x divide-[#193f38]/10 overflow-hidden rounded-[18px] bg-white/90">
        {items.map(([label, anchor, count], i) => {
          const Icon = symbols[i]
          return (
            <a
              href={"#" + anchor}
              key={label}
              className="flex min-w-0 flex-col items-center gap-1 px-1 py-3 text-center transition-colors hover:bg-white focus-visible:outline-offset-[-3px] sm:px-3 sm:py-4 lg:flex-row lg:gap-2 lg:text-left"
            >
              <span className="flex items-center gap-2">
                <Icon size={17} aria-hidden className="hidden text-[#337261] min-[380px]:block" />
                <strong className="font-display text-2xl tabular-nums sm:text-3xl">{count}</strong>
              </span>
              <span className="grow text-balance text-xs font-semibold sm:text-sm">
                {count === 1 ? singular[i] : label}
              </span>
              <ChevronRight size={16} className="hidden shrink-0 lg:block" aria-hidden />
            </a>
          )
        })}
      </div>
      <details className="group rounded-[18px] bg-white/65 px-4 text-sm">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 py-3 font-semibold">
          Comparar con {range.previous}
          <ChevronDown
            size={17}
            aria-hidden
            className="shrink-0 transition-transform group-open:rotate-180"
          />
        </summary>
        <p>
          {range.shared === 1
            ? "Día 1 de ambos meses"
            : "Días 1 a " + range.shared + " de ambos meses"}{" "}
          en UTC.{" "}
          {range.index === 0 && range.days === range.shared ? "El día de hoy sigue abierto. " : ""}
          Los recuentos reflejan lo que guardaste y pueden cambiar según cuánto anotaste.
        </p>
        <table className="my-2 w-full table-fixed text-right text-xs tabular-nums sm:text-sm">
          <thead>
            <tr>
              <th className="w-[38%] text-left" scope="col">
                Actividad
              </th>
              <th scope="col">{range.previous}</th>
              <th scope="col">{range.current}</th>
            </tr>
          </thead>
          <tbody>
            {items.map(([label, , , a, b]) => (
              <tr key={label} className="border-t">
                <th className="py-2 text-left font-medium" scope="row">
                  {label}
                </th>
                <td>{b}</td>
                <td className="font-bold">{a}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      <div className="flex flex-wrap gap-x-5 text-sm">
        <a className={link} href="#rueda">
          Ver mi rueda
        </a>
        <a className={link} href="#revision">
          Escribir mi reflexión <ArrowRight size={16} aria-hidden />
        </a>
      </div>
    </div>
  )
}

const outcomes = {
  planned: "Sin revisar",
  tried: "Lo probé",
  difficult: "Me costó",
  skipped: "No hubo ocasión",
}

function Details(props: Props) {
  const {
    data: { latest, before },
    range,
  } = props
  const { moments, moodDays, skills: practice, status, attempts, timeline } = summarize(props)
  const { mood, situation, body, repeatedNeed } = compareMoments(moments, [], vocabulary)
  const focus = LIFE_AREAS.find((a) => a.key === latest?.focus)
  return (
    <>
      <div className="grid items-start gap-5 md:grid-cols-2">
        <section id="emociones" className={card}>
          <h2 className="font-display text-2xl sm:text-3xl">Lo que sentí</h2>
          {mood.current ? (
            <>
              <p>
                Registraste cómo te sentías en {moodDays === 1 ? "un día" : moodDays + " días"} de{" "}
                {range.current}.
              </p>
              <ul className="space-y-3">
                {mood.rows.map((row) => (
                  <li key={row.label} className="text-sm">
                    <span className="flex justify-between gap-2">
                      <strong>{row.label}</strong>
                      {row.current} de {mood.current}
                    </span>
                    <span aria-hidden className="mt-1 block h-2 rounded-full bg-[#edeae3]">
                      <span
                        className="block h-full rounded-full bg-[#236451]"
                        style={{ width: (row.current / mood.current) * 100 + "%" }}
                      />
                    </span>
                  </li>
                ))}
              </ul>
              {situation || body || repeatedNeed ? (
                <div className="space-y-2 rounded-2xl bg-[#eee8fa] p-4 text-sm">
                  {situation && (
                    <p>
                      Elegiste «{situation.left}» junto con «{situation.right}» en {situation.count}{" "}
                      de {situation.total} registros con contexto.
                    </p>
                  )}
                  {body && (
                    <p>
                      Marcaste «{body.left}» en «{body.right}» en {body.count} de {body.total}{" "}
                      registros con sensación y zona.
                    </p>
                  )}
                  {repeatedNeed && (
                    <p>
                      Elegiste «{repeatedNeed.value}» en {repeatedNeed.count} de{" "}
                      {repeatedNeed.total} registros con necesidad.
                    </p>
                  )}
                  <p className="font-semibold">¿Qué fue distinto las otras veces?</p>
                  {repeatedNeed && (
                    <a
                      className={link}
                      href={"/practicar?tipo=" + vocabulary.suggestPractice(repeatedNeed.value)}
                    >
                      Ensayar «{skills[vocabulary.suggestPractice(repeatedNeed.value)].title}»
                      <ArrowRight size={16} aria-hidden />
                    </a>
                  )}
                </div>
              ) : (
                <p className="text-sm">
                  Aún no destaca una coincidencia. Buscamos una respuesta o combinación repetida sin
                  empates en al menos tres registros con esos campos.
                </p>
              )}
            </>
          ) : (
            <p>
              Este mes no hay emociones marcadas. Las respuestas del diario sin una emoción elegida
              quedan fuera del recuento.
            </p>
          )}
          <a className={link} href="/momento">
            Registrar cómo me siento <ArrowRight size={16} aria-hidden />
          </a>
        </section>
        <section id="retos" className={card}>
          <h2 className="font-display text-2xl sm:text-3xl">Del ensayo al día a día</h2>
          {practice.some((s) => s.count) ? (
            <ul className="space-y-2">
              {practice
                .filter((s) => s.count)
                .map(({ skill, count }) => (
                  <li key={skill}>
                    <a
                      href={"/practicar?tipo=" + skill}
                      className="flex items-center gap-2 rounded-2xl bg-[#f6f1e6] p-2 text-sm hover:underline"
                    >
                      <PracticeArt index={skills[skill].art} size={42} />
                      <strong className="grow">{skills[skill].theme}</strong>
                      <span>
                        {count} {count === 1 ? "ensayo" : "ensayos"}
                      </span>
                      <ChevronRight size={16} aria-hidden />
                    </a>
                  </li>
                ))}
            </ul>
          ) : (
            <p>No hay ensayos guardados para este mes.</p>
          )}
          <div className="space-y-2 rounded-2xl bg-[#fff0ce] p-4 text-sm">
            <h3 className="font-bold">Retos cotidianos</h3>
            <p>
              Intentados · {attempts}. Incluimos las veces que te costó probarlos (
              {status.difficult}).
            </p>
            <p>
              Sin revisar · {status.planned}{" "}
              <span className="ml-3">Sin ocasión · {status.skipped}</span>
            </p>
            <p>
              {status.difficult
                ? "¿Qué haría más fácil volver a intentarlo?"
                : attempts
                  ? "¿Qué te ayudó a pasar del ensayo a la acción?"
                  : "Puedes empezar por un gesto pequeño en un momento cotidiano."}
            </p>
            {timeline.length > 0 && (
              <details>
                <summary className="min-h-11 cursor-pointer py-3 font-semibold">
                  Ver retos por día
                </summary>
                <ul className="divide-y divide-[#193f38]/15">
                  {timeline.map(({ day, skill, status }) => (
                    <li
                      key={day}
                      className="flex flex-wrap items-baseline justify-between gap-1 py-2"
                    >
                      <span>
                        <time dateTime={day}>{date(day)}</time> · {skills[skill].theme}
                      </span>
                      <strong>{outcomes[status]}</strong>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
          <a href="/entrenador" className={link}>
            Ir al entrenador <ArrowRight size={16} aria-hidden />
          </a>
        </section>
      </div>
      <section id="rueda" className={card}>
        <h2 className="font-display text-2xl sm:text-3xl">Rueda de la Vida</h2>
        {latest === undefined || before === undefined ? (
          <p role="status">No se pudieron leer las ruedas de estos meses.</p>
        ) : latest && focus ? (
          <div className="grid items-center gap-4 sm:grid-cols-[1fr_1.4fr]">
            <div className="mx-auto w-full max-w-[340px]">
              <WheelChart scores={latest.scores} active={latest.focus} previous={before?.scores} />
            </div>
            <div className="space-y-3">
              <p className="text-sm">Última rueda del mes · {date(latest.created_at)} UTC</p>
              <h3 className="font-display text-2xl">Elegiste cuidar {focus.label.toLowerCase()}</h3>
              <p>{focus.question}</p>
              <p className="text-sm">
                {before
                  ? "La línea discontinua muestra la rueda del " +
                    date(before.created_at) +
                    ", la última hasta el día " +
                    range.shared +
                    " de " +
                    range.previous +
                    "."
                  : "No hay una rueda para comparar en el periodo anterior."}
              </p>
              <details>
                <summary className="cursor-pointer py-3 font-semibold">Ver las ocho áreas</summary>
                <ul className="divide-y">
                  {LIFE_AREAS.map((a) => (
                    <li key={a.key} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
                      {a.label}
                      <strong>
                        {latest.scores[a.key]}/10
                        {before
                          ? " · " + scoreChange(latest.scores[a.key], before.scores[a.key])
                          : ""}
                      </strong>
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          </div>
        ) : (
          <p>
            No guardaste una rueda en {range.current}. Al completarla podrás revisar tu prioridad y
            comparar tus valoraciones.
          </p>
        )}
        <a href="/rueda-de-la-vida" className={link}>
          Abrir mi rueda <ArrowRight size={16} aria-hidden />
        </a>
      </section>
    </>
  )
}
