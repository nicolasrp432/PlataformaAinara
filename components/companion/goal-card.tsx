"use client"
import { useState } from "react"
import { ArrowRight, Check, ChevronDown, Goal, Trash2 } from "lucide-react"
import { LIFE_AREAS, type LifeAreaKey } from "@/lib/life-wheel"
import { AreaIcon } from "@/components/life-wheel/area-icon"
import { skills, skillKeys, type Skill } from "@/lib/practice"
import { wheelSteps } from "@/lib/wheel-steps"
import { areaSkills, type WeeklyGoal } from "@/lib/emotional/goals"
import { useZone } from "@/components/layout/zone"
import { changeGoal } from "@/app/(platform)/acompanamiento/actions"

type Request = Parameters<typeof changeGoal>[1]
const field =
  "mt-1 block min-h-12 w-full rounded-[16px] border border-forest/25 bg-[#f9faf7] px-3 py-2 font-normal text-forest"
const action =
  "min-h-11 rounded-full border border-forest/25 px-4 py-2 text-sm font-semibold hover:bg-[#f5f1e7] disabled:opacity-60"
const primary =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#194d42] px-5 py-3 font-semibold text-white hover:bg-[#236c58] disabled:opacity-60"
function label(key: LifeAreaKey) {
  return LIFE_AREAS.find((a) => a.key === key)?.label
}
type Props = {
  owner: string
  active: WeeklyGoal | null
  history: WeeklyGoal[] | null
  area?: LifeAreaKey
  focus?: LifeAreaKey
  intention?: string
  days: number | null
  initialSkill?: Skill
}

export function GoalCard({
  owner,
  active,
  history,
  area,
  focus,
  intention,
  days,
  initialSkill,
}: Props) {
  const zone = useZone()
  const original = active?.area ?? area ?? focus ?? "growth"
  const [selected, select] = useState(original)
  const [skill, train] = useState<Skill>(
    active?.skill ?? (area || focus ? areaSkills[original] : (initialSkill ?? areaSkills[original]))
  )
  const [target, aim] = useState(active?.target ?? 2)
  const [step, write] = useState(active?.step ?? "")
  const [editing, edit] = useState(!active)
  const [pending, setPending] = useState<Request | null>(null)
  const [error, warn] = useState("")
  const [busy, wait] = useState(false)
  const reset = active && (active.skill !== skill || active.area !== selected)
  function changeArea(key: LifeAreaKey) {
    if (key === selected) return
    select(key)
    train(areaSkills[key])
  }
  function cancel() {
    select(original)
    train(active?.skill ?? areaSkills[original])
    write(active?.step ?? "")
    aim(active?.target ?? 2)
    edit(false)
    warn("")
  }
  async function submit(request: Request) {
    if (busy) return
    wait(true)
    warn("")
    try {
      const result = await changeGoal(owner, request)
      if (result.success) {
        // A hash-only change doesn't reload the server-rendered goal or recommendation.
        const anchor =
          request.op === "remove" || request.op === "close" ? "#objetivo" : "#sugerencia"
        window.history.replaceState(window.history.state, "", "/acompanamiento" + anchor)
        window.location.reload()
        return
      }
      warn(result.error ?? "Revisa el objetivo e inténtalo otra vez.")
    } catch {
      warn("No pudimos confirmar el cambio. Revisa Mi guía antes de repetirlo.")
    }
    wait(false)
  }
  const request = () => {
    const fields = { area: selected, skill, target, step }
    return submit(active ? { op: "edit", fields, version: active } : { op: "create", fields })
  }
  const example = wheelSteps[selected]
  return (
    <section
      id="objetivo"
      className="scroll-mt-24 space-y-4 rounded-xl bg-white ring-1 ring-forest/[.07] p-5 text-forest sm:p-6"
    >
      <h2 className="flex items-center gap-2 font-display text-2xl sm:text-3xl">
        <Goal size={23} aria-hidden />
        Mi objetivo semanal
      </h2>
      {area && active && area !== active.area && !editing && !pending && (
        <div className="space-y-2 rounded-2xl bg-[#fff0ce] p-4 text-sm">
          <p>
            Tu rueda propone «{label(area)}». Puedes adaptar tu objetivo actual o cerrarlo para
            empezar otro.
          </p>
          <button
            className="min-h-11 font-semibold underline"
            onClick={() => {
              changeArea(area)
              edit(true)
            }}
          >
            Explorar esta área
          </button>
        </div>
      )}
      {!editing && active && (
        <>
          <div className="flex items-center gap-2 font-semibold">
            <AreaIcon area={active.area} />
            {label(active.area)} · {skills[active.skill].theme}
          </div>
          <p className="whitespace-pre-wrap rounded-2xl bg-[#f6f1e6] p-4">{active.step}</p>
          {days === null ? (
            <p role="status">No se pudo calcular el progreso.</p>
          ) : (
            <div className="space-y-2">
              <p className="text-sm font-semibold">
                {days} de {active.target} {active.target === 1 ? "día" : "días"} de práctica{" "}
                {days >= active.target && "· Meta alcanzada"}
              </p>
              <div aria-hidden className="flex gap-2">
                {Array.from({ length: active.target }, (_, i) => (
                  <span
                    key={i}
                    className={
                      "h-2 flex-1 rounded-full " + (i < days ? "bg-[#194d42]" : "bg-[#e3dfd5]")
                    }
                  />
                ))}
              </div>
              <p className="text-sm">
                Cuentan los días con ensayos de esta habilidad desde que la elegiste, dentro de los
                últimos siete días.
              </p>
            </div>
          )}
          <a
            className="inline-flex min-h-11 items-center gap-2 font-semibold underline"
            href={"/itinerario?habilidad=" + active.skill}
          >
            Abrir el itinerario <ArrowRight size={16} aria-hidden />
          </a>
          {!pending && (
            <div className="flex flex-wrap gap-2">
              <button className={action} onClick={() => edit(true)}>
                Ajustar objetivo
              </button>
              <button
                className={action}
                onClick={() => setPending({ op: "close", version: active, status: "done" })}
              >
                Marcar como logrado
              </button>
              <button
                className={action}
                onClick={() => setPending({ op: "close", version: active, status: "archived" })}
              >
                Archivar
              </button>
              <button
                className="min-h-11 px-2 text-sm font-semibold text-red-800 underline"
                onClick={() => setPending({ op: "remove", version: active })}
              >
                Eliminar objetivo
              </button>
            </div>
          )}
        </>
      )}
      {editing && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void request()
          }}
        >
          <fieldset disabled={busy || !!pending} className="min-w-0 space-y-4">
            <p className="text-sm">
              {!active && focus && selected === focus
                ? "Partimos del foco de tu última rueda. "
                : ""}
              Elige una acción y cuántos días te gustaría ensayar la habilidad que te ayuda a dar
              ese paso.
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <label className="min-w-0 font-semibold">
                Área de la vida
                <select
                  className={field}
                  value={selected}
                  onChange={(e) => changeArea(e.target.value as LifeAreaKey)}
                >
                  {LIFE_AREAS.map((a) => (
                    <option key={a.key} value={a.key}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="min-w-0 font-semibold">
                Habilidad
                <select
                  className={field}
                  value={skill}
                  onChange={(e) => train(e.target.value as Skill)}
                >
                  {skillKeys.map((k) => (
                    <option key={k} value={k}>
                      {skills[k].theme}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="space-y-2 rounded-2xl bg-[#f5f0e5] p-3 text-sm">
              <p>{example.question}</p>
              <div className="flex flex-wrap gap-2">
                {[
                  [focus === selected ? intention : "", "Usar mi paso de la rueda"],
                  [example.step, "Usar ejemplo"],
                  [example.tiny, "Probar algo más pequeño"],
                ].map(([value, title]) =>
                  value ? (
                    <button
                      key={title}
                      type="button"
                      className="min-h-11 rounded-xl bg-white px-3 font-semibold hover:underline"
                      onClick={() => write(value)}
                    >
                      {title}
                    </button>
                  ) : null
                )}
              </div>
            </div>
            <label className="block font-semibold">
              Mi paso concreto
              <textarea
                required
                rows={3}
                className={field}
                value={step}
                onChange={(e) => write(e.target.value)}
                maxLength={500}
                placeholder={example.step}
              />
            </label>
            <fieldset className="min-w-0">
              <legend className="font-semibold">Días de práctica por semana</legend>
              <div className="mt-2 grid grid-cols-7 gap-1">
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <button
                    type="button"
                    key={n}
                    aria-pressed={target === n}
                    aria-label={n + (n === 1 ? " día" : " días")}
                    className="min-h-11 rounded-xl border border-forest/20 font-semibold aria-pressed:bg-[#194d42] aria-pressed:text-white"
                    onClick={() => aim(n)}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </fieldset>
            <p className="text-sm">
              {reset
                ? "Cambiar de área o habilidad reinicia el recuento de esta meta. Conservas tus ensayos en Mi jardín."
                : "Este objetivo es privado. Tu intención diaria y tu itinerario se conservan."}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="submit" className={primary} disabled={!step.trim()}>
                {busy ? "Guardando…" : active ? "Guardar cambios" : "Crear objetivo"}
                <Check size={17} aria-hidden />
              </button>
              {active && (
                <button type="button" className={action} onClick={cancel}>
                  Cancelar
                </button>
              )}
            </div>
          </fieldset>
        </form>
      )}
      {history === null ? (
        <p role="status">No se pudo leer el historial.</p>
      ) : (
        history.length > 0 && (
          <details className="border-t pt-2">
            <summary className="flex min-h-11 cursor-pointer items-center justify-between font-semibold">
              Objetivos anteriores <ChevronDown size={16} aria-hidden />
            </summary>
            <p className="pb-2 text-sm">Tus últimos doce objetivos cerrados.</p>
            {history.map((g) => (
              <div key={g.id} className="space-y-1 border-t py-3 text-sm">
                <p className="font-semibold">
                  {g.status === "done" ? "Logrado" : "Archivado"} · {label(g.area)} ·{" "}
                  {new Date(g.updated_at).toLocaleDateString("es-ES", { timeZone: zone })}
                </p>
                <p>{g.step}</p>
                <p>
                  {skills[g.skill].theme} · {g.target} {g.target === 1 ? "día" : "días"} por semana
                </p>
                <button
                  disabled={busy || !!pending}
                  className="inline-flex min-h-11 items-center gap-1 text-red-800 underline"
                  onClick={() => setPending({ op: "remove", version: g })}
                >
                  <Trash2 size={16} aria-hidden />
                  Eliminar del historial
                </button>
              </div>
            ))}
          </details>
        )
      )}
      {pending && (pending.op === "close" || pending.op === "remove") && (
        <div
          role="group"
          aria-label="Confirmar cambio"
          className="space-y-3 rounded-2xl bg-[#fff0ce] p-4"
        >
          <p>
            {pending.op === "remove"
              ? "¿Eliminar este objetivo definitivamente?"
              : pending.status === "done"
                ? "¿Guardar el objetivo como logrado en tu historial?"
                : "¿Guardar el objetivo en el historial sin marcarlo como logrado?"}{" "}
            Tus ensayos se conservan.
          </p>
          <p className="text-sm font-semibold">
            {[active, ...(history ?? [])].find((g) => g?.id === pending.version.id)?.step}
          </p>
          <div className="flex flex-wrap gap-2">
            <button disabled={busy} className={primary} onClick={() => submit(pending)}>
              {pending.op === "remove" ? "Sí, eliminar" : "Confirmar cierre"}
            </button>
            <button
              disabled={busy}
              className={action}
              onClick={() => {
                warn("")
                setPending(null)
              }}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="text-red-800">
          {error}{" "}
          <button type="button" className="underline" onClick={() => window.location.reload()}>
            Recargar
          </button>
        </p>
      )}
    </section>
  )
}
