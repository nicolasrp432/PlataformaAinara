-- =====================================================================
-- Migration 0035 — Seguimiento explícito de tours (plataforma y admin)
--
-- Añade `platform_tour_completed_at` y `admin_tour_completed_at` sin
-- backfill para que cualquier persona que aún no haya realizado el tour
-- lo vea una vez al entrar, y no vuelva a aparecerle tras completarlo u
-- omitirlo.
--
-- Es idempotente y compatible con la migración 0034.
-- =====================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS platform_tour_completed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS admin_tour_completed_at TIMESTAMPTZ;
