-- Unscoped legacy admin rows are Superadmins; institute_id-scoped admin rows
-- are institute administrators. No existing role rows need to be rewritten.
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
      AND ur.institute_id IS NULL
      AND ur.university_id IS NULL
      AND ur.programme_id IS NULL
      AND ur.semester_number IS NULL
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
      AND (
        ur.role = 'moderator'
        OR (
          ur.role = 'admin'
          AND ur.institute_id IS NULL
          AND ur.university_id IS NULL
          AND ur.programme_id IS NULL
          AND ur.semester_number IS NULL
        )
      )
      AND ur.is_active = TRUE
      AND ur.valid_from <= NOW()
      AND (ur.valid_until IS NULL OR ur.valid_until > NOW())
  );
$$;

CREATE OR REPLACE FUNCTION public.is_institute_admin(target_institute_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT target_institute_id IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = auth.uid()
      AND ur.role = 'admin'
      AND ur.institute_id = target_institute_id
      AND ur.is_active = TRUE
      AND ur.valid_from <= NOW()
      AND (ur.valid_until IS NULL OR ur.valid_until > NOW())
  );
$$;

CREATE OR REPLACE FUNCTION public.can_edit_exclusive_institute_subject(
  target_canonical_subject_id UUID
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (
    SELECT COUNT(*)
    FROM public.subject_offerings so
    WHERE so.canonical_subject_id = target_canonical_subject_id
  ) = 1
  AND EXISTS (
    SELECT 1
    FROM public.subject_offerings so
    WHERE so.canonical_subject_id = target_canonical_subject_id
      AND public.is_institute_admin(so.institute_id)
  );
$$;

DROP POLICY IF EXISTS institutes_institute_admin_read ON public.institutes;
CREATE POLICY institutes_institute_admin_read ON public.institutes
  FOR SELECT
  USING (public.is_institute_admin(id));

DROP POLICY IF EXISTS institutes_institute_admin_update ON public.institutes;
CREATE POLICY institutes_institute_admin_update ON public.institutes
  FOR UPDATE
  USING (public.is_institute_admin(id))
  WITH CHECK (public.is_institute_admin(id));

CREATE OR REPLACE FUNCTION public.prevent_institute_reparent_by_scoped_admin()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.university_id IS DISTINCT FROM NEW.university_id
    AND auth.uid() IS NOT NULL
    AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Institute admins cannot move an institute to another university'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_scoped_institute_reparent ON public.institutes;
CREATE TRIGGER trg_prevent_scoped_institute_reparent
  BEFORE UPDATE ON public.institutes
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_institute_reparent_by_scoped_admin();

DROP POLICY IF EXISTS offerings_institute_admin_read ON public.subject_offerings;
CREATE POLICY offerings_institute_admin_read ON public.subject_offerings
  FOR SELECT
  USING (public.is_institute_admin(institute_id));

DROP POLICY IF EXISTS offerings_institute_admin_insert ON public.subject_offerings;
CREATE POLICY offerings_institute_admin_insert ON public.subject_offerings
  FOR INSERT
  WITH CHECK (public.is_institute_admin(institute_id));

DROP POLICY IF EXISTS offerings_institute_admin_update ON public.subject_offerings;
CREATE POLICY offerings_institute_admin_update ON public.subject_offerings
  FOR UPDATE
  USING (public.is_institute_admin(institute_id))
  WITH CHECK (public.is_institute_admin(institute_id));

DROP POLICY IF EXISTS subjects_institute_admin_update ON public.subjects;
CREATE POLICY subjects_institute_admin_update ON public.subjects
  FOR UPDATE
  USING (public.can_edit_exclusive_institute_subject(id))
  WITH CHECK (public.can_edit_exclusive_institute_subject(id));

DROP POLICY IF EXISTS user_roles_institute_admin_read ON public.user_roles;
CREATE POLICY user_roles_institute_admin_read ON public.user_roles
  FOR SELECT
  USING (
    role = 'cr'
    AND institute_id IS NOT NULL
    AND public.is_institute_admin(institute_id)
  );

DROP POLICY IF EXISTS user_roles_institute_admin_write ON public.user_roles;
CREATE POLICY user_roles_institute_admin_write ON public.user_roles
  FOR ALL
  USING (
    role = 'cr'
    AND institute_id IS NOT NULL
    AND public.is_institute_admin(institute_id)
  )
  WITH CHECK (
    role = 'cr'
    AND institute_id IS NOT NULL
    AND public.is_institute_admin(institute_id)
  );

DROP POLICY IF EXISTS resources_read ON public.resources;
CREATE POLICY resources_read ON public.resources
  FOR SELECT
  USING (
    status = 'approved'
    OR uploaded_by = auth.uid()
    OR public.is_moderator_or_admin()
    OR public.is_institute_admin(institute_id)
  );

DROP POLICY IF EXISTS resources_insert_scoped ON public.resources;
CREATE POLICY resources_insert_scoped ON public.resources
  FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND uploaded_by = auth.uid()
    AND (
      public.is_moderator_or_admin()
      OR public.is_institute_admin(institute_id)
      OR (
        status = 'pending'
        AND public.has_active_cr_scope(institute_id, programme_id, semester_number)
      )
    )
  );

DROP POLICY IF EXISTS resources_update_institute_admin ON public.resources;
CREATE POLICY resources_update_institute_admin ON public.resources
  FOR UPDATE
  USING (public.is_institute_admin(institute_id))
  WITH CHECK (public.is_institute_admin(institute_id));

DROP POLICY IF EXISTS reports_institute_admin_read ON public.resource_reports;
CREATE POLICY reports_institute_admin_read ON public.resource_reports
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.resources r
      WHERE r.id = resource_id
        AND public.is_institute_admin(r.institute_id)
    )
  );

DROP POLICY IF EXISTS reports_institute_admin_update ON public.resource_reports;
CREATE POLICY reports_institute_admin_update ON public.resource_reports
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1
      FROM public.resources r
      WHERE r.id = resource_id
        AND public.is_institute_admin(r.institute_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.resources r
      WHERE r.id = resource_id
        AND public.is_institute_admin(r.institute_id)
    )
  );
