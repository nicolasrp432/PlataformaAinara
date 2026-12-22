import { z } from "zod"

export const mentorshipCheckoutSchema = z.object({
  mentorId: z.string().uuid("Mentor inválido."),
  expectedPrice: z.number().min(0),
  expectedDuration: z.number().int().min(1).max(480),
  scheduledAt: z
    .string()
    .datetime("Fecha inválida.")
    .refine((v) => new Date(v).getTime() > Date.now(), "La sesión debe ser en el futuro."),
  notes: z.string().max(1000, "Máximo 1000 caracteres.").optional(),
})

export type MentorshipCheckoutInput = z.infer<typeof mentorshipCheckoutSchema>

export const mentorshipRequestSchema = z.object({
  mentorId: z.string().uuid().optional(),
  notes: z.string().trim().min(10,"Describe tu consulta con al menos 10 caracteres.").max(1000,"Máximo 1000 caracteres."),
})
