-- Limit the public catalog to published formations, including on projects
-- with the older, unconditional "Public read formations" policy.
BEGIN;
ALTER TABLE public.formations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read formations" ON public.formations;
DROP POLICY IF EXISTS "Anyone can view published formations" ON public.formations;
DROP POLICY IF EXISTS "Admins can manage formations" ON public.formations;
DROP POLICY IF EXISTS formations_select_published ON public.formations;
DROP POLICY IF EXISTS formations_admin_all ON public.formations;
CREATE POLICY formations_select_published ON public.formations
  FOR SELECT TO anon, authenticated USING (is_published IS TRUE);
CREATE POLICY formations_admin_all ON public.formations
  FOR ALL TO authenticated USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());
-- Anonymous catalog reads should never need table access to profiles.
DROP POLICY IF EXISTS categories_admin_all ON public.categories;
CREATE POLICY categories_admin_all ON public.categories
  FOR ALL TO authenticated USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());
GRANT EXECUTE ON FUNCTION public.is_platform_admin() TO anon, authenticated;
GRANT SELECT ON public.categories, public.formations, public.modules,
  public.lesson_catalog, public.public_testimonials TO anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON
  public.categories, public.formations, public.modules, public.lessons FROM anon;
COMMIT;
