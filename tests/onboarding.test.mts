import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import test from "node:test"
import { PGlite } from "@electric-sql/pglite"
import {
  ADMIN_TOUR_STEPS,
  DEFAULT_ADMIN_WELCOME_MESSAGE,
  DEFAULT_WELCOME_MESSAGE,
  PLATFORM_TOUR_STEPS,
  adminTourStorageKey,
  computeSafePopoverLayout,
  shouldAutoStartAdminTour,
  shouldAutoStartPlatformTour,
  tourStorageKey,
} from "../lib/onboarding.ts"

test("el tour de plataforma aparece una vez para cualquier usuario que no lo haya hecho aún", () => {
  // Usuario ya creado previamente sin haber hecho el tour
  assert.equal(
    shouldAutoStartPlatformTour({
      role: "student",
      platformTourCompletedAt: null,
      userMetadata: {},
    }),
    true
  )

  // Usuario recién registrado
  assert.equal(
    shouldAutoStartPlatformTour({
      role: "student",
      platformTourCompletedAt: null,
      userMetadata: { platform_tour_pending: true },
    }),
    true
  )

  // Usuario admin visitando la plataforma por primera vez sin haber hecho el tour
  assert.equal(
    shouldAutoStartPlatformTour({
      role: "admin",
      platformTourCompletedAt: null,
      userMetadata: {},
    }),
    true
  )
})

test("el tour de plataforma NO vuelve a abrirse una vez completado u omitido", () => {
  assert.equal(
    shouldAutoStartPlatformTour({
      role: "student",
      platformTourCompletedAt: "2026-12-08T00:10:00.000Z",
      userMetadata: {},
    }),
    false
  )

  assert.equal(
    shouldAutoStartPlatformTour({
      role: "student",
      platformTourCompletedAt: null,
      userMetadata: {
        platform_tour_pending: false,
        platform_tour_completed_at: "2026-12-08T00:10:00.000Z",
      },
    }),
    false
  )
})

test("el tour del panel admin solo aparece a administradores que aún no lo completaron", () => {
  assert.equal(
    shouldAutoStartAdminTour({
      role: "admin",
      adminTourCompletedAt: null,
      userMetadata: {},
    }),
    true
  )

  assert.equal(
    shouldAutoStartAdminTour({
      role: "student",
      adminTourCompletedAt: null,
      userMetadata: {},
    }),
    false
  )

  assert.equal(
    shouldAutoStartAdminTour({
      role: "admin",
      adminTourCompletedAt: "2026-12-08T00:15:00.000Z",
      userMetadata: {},
    }),
    false
  )

  assert.equal(
    shouldAutoStartAdminTour({
      role: "admin",
      adminTourCompletedAt: null,
      userMetadata: {
        admin_tour_completed_at: "2026-12-08T00:15:00.000Z",
      },
    }),
    false
  )
})

test("todos los pasos del tour de plataforma y del panel admin son completos y consistentes", () => {
  assert.ok(DEFAULT_WELCOME_MESSAGE.length > 30)
  assert.ok(DEFAULT_ADMIN_WELCOME_MESSAGE.length > 30)
  assert.ok(PLATFORM_TOUR_STEPS.length >= 5)
  assert.ok(ADMIN_TOUR_STEPS.length >= 5)

  for (const steps of [PLATFORM_TOUR_STEPS, ADMIN_TOUR_STEPS]) {
    const seenIds = new Set<string>()
    for (const step of steps) {
      assert.ok(step.id && !seenIds.has(step.id), `Paso duplicado: ${step.id}`)
      seenIds.add(step.id)
      assert.ok(step.title.trim().length > 0)
      assert.ok(step.description.trim().length > 0)
      assert.ok(step.tip.trim().length > 0)
      assert.ok(step.targets.length > 0, `Paso ${step.id} sin selectores target`)
      assert.ok(step.href.startsWith("/"), `Paso ${step.id} con href inválido`)
    }
  }

  assert.match(tourStorageKey("user-123"), /user-123$/)
  assert.match(adminTourStorageKey("admin-1"), /admin-1$/)
})

test("las migraciones 0034 y 0035 son idempotentes y dejan ambos tours disponibles una vez", async () => {
  const db = new PGlite()
  await db.exec(`
    CREATE TABLE public.profiles (
      id UUID PRIMARY KEY,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    INSERT INTO public.profiles (id, created_at)
    VALUES ('00000000-0000-4000-8000-000000000001', '2026-01-10T10:00:00Z');
  `)

  const migration34 = readFileSync(
    join(process.cwd(), "migrations/0034_platform_onboarding_tour.sql"),
    "utf8"
  )
  const migration35 = readFileSync(
    join(process.cwd(), "migrations/0035_onboarding_tours_all_users_and_admin.sql"),
    "utf8"
  )

  await db.exec(migration34)
  await db.exec(migration35)
  // Idempotencia: re-ejecutar 0035 no falla ni sobrescribe nada
  await db.exec(migration35)

  const { rows } = await db.query<{
    id: string
    platform_tour_completed_at: string | null
    admin_tour_completed_at: string | null
  }>(`SELECT id, platform_tour_completed_at, admin_tour_completed_at FROM public.profiles`)

  assert.equal(rows.length, 1)
  assert.equal(rows[0].platform_tour_completed_at, null)
  assert.equal(rows[0].admin_tour_completed_at, null)

  await db.close()
})

test("computeSafePopoverLayout mantiene siempre la tarjeta y sus botones dentro del viewport", () => {
  const cases = [
    // Portátil 720p con elemento en la parte baja del sidebar
    { viewportW: 1280, viewportH: 720, cardHeight: 490, rect: { top: 610, left: 12, width: 230, height: 44 } },
    // Portátil 1440x900 con tarjeta de estadísticas arriba
    { viewportW: 1440, viewportH: 900, cardHeight: 460, rect: { top: 180, left: 300, width: 960, height: 150 } },
    // Pantalla baja de escritorio con elemento en el centro
    { viewportW: 1024, viewportH: 580, cardHeight: 500, rect: { top: 240, left: 280, width: 680, height: 180 } },
    // Móvil pequeño con barra inferior
    { viewportW: 375, viewportH: 667, cardHeight: 460, rect: { top: 590, left: 80, width: 70, height: 52 } },
    // Sin elemento visible (fallback centrado)
    { viewportW: 1280, viewportH: 720, cardHeight: 480, rect: null },
  ]

  for (const scenario of cases) {
    const layout = computeSafePopoverLayout(scenario)
    const renderedHeight = Math.min(scenario.cardHeight, layout.maxHeight)

    assert.ok(layout.left >= 16, `left fuera de margen: ${layout.left}`)
    assert.ok(layout.top >= 16, `top fuera de margen: ${layout.top}`)
    assert.ok(
      layout.left + layout.width <= scenario.viewportW - 16,
      `se sale por la derecha: ${layout.left + layout.width} > ${scenario.viewportW - 16}`
    )
    assert.ok(
      layout.top + renderedHeight <= scenario.viewportH - 16,
      `se sale por abajo (botones cortados): ${layout.top + renderedHeight} > ${scenario.viewportH - 16}`
    )
  }
})
