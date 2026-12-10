-- 0006_table_grants.sql
-- Grant explicit PostgreSQL table privileges to anon & authenticated roles
-- so Supabase RLS policies can govern row-level access without 42501 permission errors.

GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- Public catalogue read access
GRANT SELECT ON
  public.universities,
  public.institutes,
  public.programmes,
  public.schemes,
  public.semesters,
  public.subjects,
  public.subject_offerings,
  public.subject_equivalences
TO anon, authenticated;

-- Resources: anon can SELECT (RLS restricts to status = 'approved')
GRANT SELECT ON public.resources TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.resources TO authenticated;

-- Reports: anyone can INSERT, authenticated moderators/admins can SELECT/UPDATE (enforced by RLS)
GRANT INSERT ON public.resource_reports TO anon;
GRANT SELECT, INSERT, UPDATE ON public.resource_reports TO authenticated;

-- Authenticated user-owned & admin-managed tables (enforced by RLS)
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.profiles,
  public.bookmarks,
  public.study_progress,
  public.user_roles,
  public.platform_settings,
  public.audit_logs
TO authenticated;

-- Admin catalogue writes (enforced by is_admin() RLS)
GRANT INSERT, UPDATE, DELETE ON
  public.universities,
  public.institutes,
  public.programmes,
  public.schemes,
  public.semesters,
  public.subjects,
  public.subject_offerings,
  public.subject_equivalences
TO authenticated;

-- rate_limits is strictly server-only (service_role)
REVOKE ALL ON public.rate_limits FROM anon, authenticated;
