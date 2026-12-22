import type { LifeAreaKey } from "../life-wheel"
import type { Skill } from "../practice"
import { z } from "zod"

export const areaSkills: Record<LifeAreaKey, Skill> = {
  health: "pausa",
  relationships: "tiempo",
  family: "apoyo",
  work: "tiempo",
  money: "pausa",
  growth: "celebrar",
  leisure: "celebrar",
  environment: "pausa",
}
export const isArea = (value: unknown): value is LifeAreaKey =>
  typeof value === "string" && Object.hasOwn(areaSkills, value)
export const planFields = z
  .object({
    area: z.custom<LifeAreaKey>(isArea),
    skill: z.enum(["tiempo", "pausa", "apoyo", "celebrar"]),
    step: z.string().trim().min(1).max(500),
    target: z.number().int().min(1).max(7),
  })
  .strict()
export type PlanFields = z.infer<typeof planFields>
export type WeeklyGoal = PlanFields & {
  id: string
  status: "active" | "done" | "archived"
  started_at: string
  updated_at: string
}
export function asGuidanceGoal(g: WeeklyGoal) {
  return { skill: g.skill, area: g.area, target: g.target, startedAt: g.started_at }
}
export const starts = ["conocer", "equilibrio", "registrar", "practicar"] as const
export type Start = (typeof starts)[number]
export function readStart(value: unknown) {
  return starts.find((v) => v === value)
}
export function startPath(start: Start) {
  switch (start) {
    case "equilibrio":
      return {
        label: "Revisar mi rueda",
        href: "/rueda-de-la-vida",
        title: "¿Qué parte de tu vida quieres cuidar?",
        detail:
          "Valora ocho áreas y elige una prioridad. Podrás traerla aquí para darle un paso concreto.",
      }
    case "registrar":
      return {
        label: "Registrar mi momento",
        href: "/momento",
        title: "Empieza por lo que sientes",
        detail:
          "Pon nombre a una emoción, ubícala en el cuerpo y elige qué necesitas. Puedes saltarte preguntas.",
      }
    case "practicar":
      return {
        label: "Preparar mi objetivo",
        href: "#objetivo",
        title: "Haz espacio para una práctica",
        detail:
          "Elige una habilidad, un gesto y cuántos días te gustaría ensayar. Puedes ajustar el ritmo cuando quieras.",
      }
    case "conocer":
      return {
        label: "Ver mi recorrido",
        href: "#recorrido",
        title: "Conócete en situaciones reales",
        detail:
          "Recuerda una conversación o una decisión de hoy. Con una respuesta basta para empezar a observarte.",
      }
  }
}
