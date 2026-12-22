import { z } from "zod"

export const kinds = z.enum(["practice", "map", "moment", "intention"])
export type EmotionalKind = z.infer<typeof kinds>
export type EmotionalRecord = {
  id: string
  user_id: string
  kind: EmotionalKind
  payload: Record<string, unknown>
  created_at: string
  updated_at: string
}
export type Revision = Pick<EmotionalRecord, "id" | "updated_at">
export const revision = z.object({
  id: z.string().uuid(),
  updated_at: z.string().datetime({ offset: true }),
})
export const privatePayload = z
  .record(
    z
      .string()
      .regex(/^[A-Za-z][A-Za-z0-9_]{0,49}$/)
      .refine((k) => !["constructor", "prototype"].includes(k)),
    z.union([z.string().max(2000), z.number().finite(), z.boolean()])
  )
  .refine(
    (p) =>
      Object.keys(p).length > 0 &&
      Object.keys(p).length <= 25 &&
      new TextEncoder().encode(JSON.stringify(p)).length <= 15000
  )

export function field(p: Record<string, unknown>, key: string) {
  const value = p[key]
  return typeof value === "string" ? value : ""
}
