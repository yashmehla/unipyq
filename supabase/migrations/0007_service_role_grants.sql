-- The server-side Supabase client uses service_role to access moderation,
-- catalogue, settings, and audit data while bypassing user-facing RLS policies.
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- Reapply the expected client grants as part of this forward repair, in case
-- an existing project was initialized before 0006_table_grants.sql was run.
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

GRANT SELECT ON public.resources TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.resources TO authenticated;

GRANT INSERT ON public.resource_reports TO anon;
GRANT SELECT, INSERT, UPDATE ON public.resource_reports TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.profiles,
  public.bookmarks,
  public.study_progress,
  public.user_roles,
  public.platform_settings,
  public.audit_logs
TO authenticated;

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

REVOKE ALL ON public.rate_limits FROM anon, authenticated;

GRANT ALL PRIVILEGES ON
  public.universities,
  public.institutes,
  public.programmes,
  public.schemes,
  public.semesters,
  public.subjects,
  public.subject_offerings,
  public.subject_equivalences,
  public.profiles,
  public.user_roles,
  public.platform_settings,
  public.resources,
  public.resource_reports,
  public.bookmarks,
  public.study_progress,
  public.audit_logs,
  public.rate_limits
TO service_role;

GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL PRIVILEGES ON TABLES TO service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL PRIVILEGES ON SEQUENCES TO service_role;
