-- =====================================================================
-- Migration 0034 — Bienvenida y tour guiado exclusivo para nuevos usuarios
--
-- Añade `onboarding_completed_at` a `public.profiles` y marca a todas las
-- cuentas ya existentes como completadas para que el recorrido de
-- bienvenida SOLO aparezca de forma automática a quienes se registren a
-- partir de ahora.
--
-- Es idempotente y respeta `protect_profile_authority` (el propio usuario
-- puede registrar la fecha al terminar o saltar el recorrido).
-- =====================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS onboarding_completed_at TIMESTAMPTZ;

-- Proteger a los usuarios existentes: todos los perfiles previos quedan
-- marcados como ya incorporados para que no reciban el tour automáticamente.
UPDATE public.profiles
SET onboarding_completed_at = COALESCE(created_at, NOW())
WHERE onboarding_completed_at IS NULL;
