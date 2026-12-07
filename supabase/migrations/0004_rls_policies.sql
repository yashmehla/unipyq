-- 0004_rls_policies.sql
-- Default-deny Row Level Security on EVERY table

-- Helper functions (SECURITY DEFINER with explicit search_path)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = auth.uid()
      AND ur.role = 'admin'
      AND ur.is_active = TRUE
      AND ur.valid_from <= NOW()
      AND (ur.valid_until IS NULL OR ur.valid_until > NOW())
  );
$$;

CREATE OR REPLACE FUNCTION public.is_moderator_or_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = auth.uid()
      AND ur.role IN ('moderator', 'admin')
      AND ur.is_active = TRUE
      AND ur.valid_from <= NOW()
      AND (ur.valid_until IS NULL OR ur.valid_until > NOW())
  );
$$;

CREATE OR REPLACE FUNCTION public.has_active_cr_scope(
  target_institute_id UUID,
  target_programme_id UUID,
  target_semester SMALLINT
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = auth.uid()
      AND ur.role = 'cr'
      AND ur.is_active = TRUE
      AND ur.valid_from <= NOW()
      AND (ur.valid_until IS NULL OR ur.valid_until > NOW())
      AND (ur.institute_id IS NULL OR ur.institute_id = target_institute_id)
      AND (ur.programme_id IS NULL OR ur.programme_id = target_programme_id)
      AND (ur.semester_number IS NULL OR ur.semester_number = target_semester)
  );
$$;

-- Enable RLS on ALL tables
ALTER TABLE public.universities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institutes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.programmes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schemes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.semesters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subject_offerings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subject_equivalences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resource_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

-- Catalogue tables: public read for active items, admin write
CREATE POLICY universities_public_read ON public.universities FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY universities_admin_write ON public.universities FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY institutes_public_read ON public.institutes FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY institutes_admin_write ON public.institutes FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY programmes_public_read ON public.programmes FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY programmes_admin_write ON public.programmes FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY schemes_public_read ON public.schemes FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY schemes_admin_write ON public.schemes FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY semesters_public_read ON public.semesters FOR SELECT USING (TRUE);
CREATE POLICY semesters_admin_write ON public.semesters FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY subjects_public_read ON public.subjects FOR SELECT USING (TRUE);
CREATE POLICY subjects_admin_write ON public.subjects FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY offerings_public_read ON public.subject_offerings FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY offerings_admin_write ON public.subject_offerings FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY equivalences_public_read ON public.subject_equivalences FOR SELECT USING (TRUE);
CREATE POLICY equivalences_admin_write ON public.subject_equivalences FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Profiles: private to owner
CREATE POLICY profiles_select_own ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY profiles_insert_own ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY profiles_update_own ON public.profiles FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY profiles_delete_own ON public.profiles FOR DELETE USING (auth.uid() = id);

-- User roles: users can read own roles; admins manage all
CREATE POLICY user_roles_select_own ON public.user_roles FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
CREATE POLICY user_roles_admin_write ON public.user_roles FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Platform settings: admins only
CREATE POLICY platform_settings_admin_all ON public.platform_settings FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Resources:
-- 1. Public can read ONLY approved resources
-- 2. Uploaders can read their own submissions; moderators/admins can read all
CREATE POLICY resources_read ON public.resources
  FOR SELECT
  USING (
    status = 'approved'
    OR uploaded_by = auth.uid()
    OR public.is_moderator_or_admin()
  );

-- CRs can insert pending resources ONLY within their active scope; moderators/admins can insert any
CREATE POLICY resources_insert_scoped ON public.resources
  FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND uploaded_by = auth.uid()
    AND (
      public.is_moderator_or_admin()
      OR (
        status = 'pending'
        AND public.has_active_cr_scope(institute_id, programme_id, semester_number)
      )
    )
  );

-- Only moderators/admins can update resources (approve, reject, takedown)
CREATE POLICY resources_update_moderator ON public.resources
  FOR UPDATE
  USING (public.is_moderator_or_admin())
  WITH CHECK (public.is_moderator_or_admin());

CREATE POLICY resources_delete_admin ON public.resources
  FOR DELETE
  USING (public.is_admin());

-- Resource reports: anyone can submit (rate-limited + Turnstile on server), moderators/admins read/update
CREATE POLICY reports_insert_any ON public.resource_reports
  FOR INSERT
  WITH CHECK (reporter_user_id IS NULL OR reporter_user_id = auth.uid());

CREATE POLICY reports_moderator_read ON public.resource_reports
  FOR SELECT
  USING (public.is_moderator_or_admin());

CREATE POLICY reports_moderator_update ON public.resource_reports
  FOR UPDATE
  USING (public.is_moderator_or_admin())
  WITH CHECK (public.is_moderator_or_admin());

-- Bookmarks: strictly private to owner
CREATE POLICY bookmarks_own_all ON public.bookmarks
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Study progress: strictly private to owner
CREATE POLICY progress_own_all ON public.study_progress
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Audit logs: moderators/admins can read, server inserts via service_role or admin
CREATE POLICY audit_logs_mod_read ON public.audit_logs
  FOR SELECT
  USING (public.is_moderator_or_admin());

CREATE POLICY audit_logs_admin_insert ON public.audit_logs
  FOR INSERT
  WITH CHECK (public.is_moderator_or_admin());

-- rate_limits has RLS enabled with NO policies -> only service_role can access it.
