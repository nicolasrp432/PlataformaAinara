import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import test from "node:test"
import { PGlite } from "@electric-sql/pglite"
import {
  DEFAULT_WELCOME_MESSAGE,
  PLATFORM_TOUR_STEPS,
  shouldAutoStartPlatformTour,
  tourStorageKey,
} from "../lib/onboarding.ts"

test("el tour se abre automáticamente para usuarios recién registrados (con o sin migración 0034)", () => {
  // Nuevo usuario antes de aplicar la migración SQL (solo user_metadata)
  assert.equal(
    shouldAutoStartPlatformTour({
      role: "student",
      hasOnboardingColumn: false,
      userMetadata: { platform_tour_pending: true },
      xp: 0,
      streakDays: 0,
    }),
    true
  )

  // Nuevo usuario tras aplicar la migración SQL (onboarding_completed_at === null)
  assert.equal(
    shouldAutoStartPlatformTour({
      role: "student",
      hasOnboardingColumn: true,
      onboardingCompletedAt: null,
      userMetadata: {},
      xp: 0,
      streakDays: 0,
    }),
    true
  )
})

test("el tour NUNCA se abre automáticamente a usuarios existentes ni a administradores", () => {
  // Usuario existente antes de aplicar migración (sin flag pending)
  assert.equal(
    shouldAutoStartPlatformTour({
      role: "student",
      hasOnboardingColumn: false,
      userMetadata: {},
      xp: 0,
      streakDays: 0,
    }),
    false
  )

  // Usuario existente tras backfill de migración 0034
  assert.equal(
    shouldAutoStartPlatformTour({
      role: "student",
      hasOnboardingColumn: true,
      onboardingCompletedAt: "2026-01-15T10:00:00.000Z",
      userMetadata: { platform_tour_pending: true },
      xp: 0,
      streakDays: 0,
    }),
    false
  )

  // Usuario con actividad previa (salvaguarda extra si faltase el timestamp)
  assert.equal(
    shouldAutoStartPlatformTour({
      role: "student",
      hasOnboardingColumn: true,
      onboardingCompletedAt: null,
      userMetadata: {},
      xp: 150,
      streakDays: 2,
    }),
    false
  )

  // Usuario que ya completó o cerró el tour en user_metadata
  assert.equal(
    shouldAutoStartPlatformTour({
      role: "student",
      hasOnboardingColumn: false,
      userMetadata: {
        platform_tour_pending: false,
        platform_tour_completed_at: "2026-12-07T19:00:00.000Z",
      },
      xp: 0,
      streakDays: 0,
    }),
    false
  )

  // Administrador: el tour de usuario nunca se abre automáticamente en el panel
  assert.equal(
    shouldAutoStartPlatformTour({
      role: "admin",
      hasOnboardingColumn: true,
      onboardingCompletedAt: null,
      userMetadata: { platform_tour_pending: true },
      xp: 0,
      streakDays: 0,
    }),
    false
  )
})

test("todos los pasos del tour y el mensaje por defecto son completos y consistentes", () => {
  assert.ok(DEFAULT_WELCOME_MESSAGE.length > 30)
  assert.ok(PLATFORM_TOUR_STEPS.length >= 5)

  const seenIds = new Set<string>()
  for (const step of PLATFORM_TOUR_STEPS) {
    assert.ok(step.id && !seenIds.has(step.id), `Paso duplicado: ${step.id}`)
    seenIds.add(step.id)
    assert.ok(step.title.trim().length > 0)
    assert.ok(step.description.trim().length > 0)
    assert.ok(step.tip.trim().length > 0)
    assert.ok(step.targets.length > 0, `Paso ${step.id} sin selectores target`)
    assert.ok(step.href.startsWith("/"), `Paso ${step.id} con href inválido`)
  }

  assert.match(tourStorageKey("user-123"), /user-123$/)
})

test("la migración 0034 es idempotente y marca a usuarios existentes sin afectar a nuevos registros", async () => {
  const db = new PGlite()
  await db.exec(`
    CREATE TABLE public.profiles (
      id UUID PRIMARY KEY,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    INSERT INTO public.profiles (id, created_at)
    VALUES ('00000000-0000-4000-8000-000000000001', '2026-01-10T10:00:00Z');
  `)

  const migrationSql = readFileSync(
    join(process.cwd(), "migrations/0034_platform_onboarding_tour.sql"),
    "utf8"
  )

  // Ejecutar dos veces para confirmar idempotencia
  await db.exec(migrationSql)
  await db.exec(migrationSql)

  // Insertar un usuario nuevo DESPUÉS de la migración
  await db.exec(`
    INSERT INTO public.profiles (id)
    VALUES ('00000000-0000-4000-8000-000000000002');
  `)

  const { rows } = await db.query<{
    id: string
    onboarding_completed_at: string | null
  }>(`SELECT id, onboarding_completed_at FROM public.profiles ORDER BY id`)

  assert.equal(rows.length, 2)
  assert.ok(rows[0].onboarding_completed_at, "El usuario existente debe quedar marcado como ya incorporado")
  assert.equal(rows[1].onboarding_completed_at, null, "El usuario nuevo debe iniciar con onboarding_completed_at = NULL")

  await db.close()
})
