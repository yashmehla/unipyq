-- 0003_profiles_roles_and_resources.sql
-- Profiles, scoped roles (CR/Mod/Admin), resources, reports, bookmarks, progress, audit logs, rate limits

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  university_id UUID REFERENCES public.universities(id) ON DELETE SET NULL,
  institute_id UUID REFERENCES public.institutes(id) ON DELETE SET NULL,
  programme_id UUID REFERENCES public.programmes(id) ON DELETE SET NULL,
  scheme_id UUID REFERENCES public.schemes(id) ON DELETE SET NULL,
  current_semester SMALLINT CHECK (current_semester BETWEEN 1 AND 16),
  admission_year SMALLINT CHECK (admission_year BETWEEN 2000 AND 2100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  university_id UUID REFERENCES public.universities(id) ON DELETE CASCADE,
  institute_id UUID REFERENCES public.institutes(id) ON DELETE CASCADE,
  programme_id UUID REFERENCES public.programmes(id) ON DELETE CASCADE,
  semester_number SMALLINT CHECK (semester_number BETWEEN 1 AND 16),
  valid_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  valid_until TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  assigned_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_roles_user_active
  ON public.user_roles (user_id, role, is_active);

CREATE TABLE IF NOT EXISTS public.platform_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.platform_settings (key, value)
VALUES ('cr_auto_publish', '{"enabled": false, "threshold": 10}'::JSONB)
ON CONFLICT (key) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_offering_id UUID NOT NULL REFERENCES public.subject_offerings(id) ON DELETE RESTRICT,

  -- Denormalised original snapshot metadata (preserved even if catalogue changes)
  university_id UUID NOT NULL REFERENCES public.universities(id) ON DELETE RESTRICT,
  institute_id UUID REFERENCES public.institutes(id) ON DELETE RESTRICT,
  programme_id UUID NOT NULL REFERENCES public.programmes(id) ON DELETE RESTRICT,
  scheme_id UUID NOT NULL REFERENCES public.schemes(id) ON DELETE RESTRICT,
  semester_number SMALLINT NOT NULL CHECK (semester_number BETWEEN 1 AND 16),
  subject_name TEXT NOT NULL,
  subject_code TEXT NOT NULL,

  -- Explicit scope enum (never inferred from null institute_id)
  scope public.resource_scope NOT NULL,
  resource_type public.resource_type NOT NULL,
  pyq_exam_type public.pyq_exam_type,
  session_label TEXT,
  exam_year SMALLINT CHECK (exam_year BETWEEN 1990 AND 2100),

  title TEXT NOT NULL,
  description TEXT,

  -- Storage metadata (PDFs)
  storage_provider TEXT CHECK (storage_provider IN ('r2', 'b2', 'supabase')),
  storage_key TEXT,
  file_size_bytes BIGINT CHECK (file_size_bytes IS NULL OR file_size_bytes > 0),
  sha256_hash TEXT,

  -- YouTube metadata (ID only, embedded via youtube-nocookie.com)
  youtube_video_id TEXT,
  youtube_title TEXT,
  youtube_channel TEXT,

  -- Attribution & originality confirmation (especially for notes)
  contributor_name TEXT,
  class_or_teacher_source TEXT,
  original_material_confirmed BOOLEAN NOT NULL DEFAULT FALSE,

  -- Moderation & lifecycle
  status public.resource_status NOT NULL DEFAULT 'pending',
  rejection_reason TEXT,
  removal_reason TEXT,
  uploaded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  approved_at TIMESTAMPTZ,

  search_vector TSVECTOR GENERATED ALWAYS AS (
    setweight(to_tsvector('english', COALESCE(title, '')), 'A') ||
    setweight(to_tsvector('english', COALESCE(subject_code, '')), 'A') ||
    setweight(to_tsvector('english', COALESCE(subject_name, '')), 'B') ||
    setweight(to_tsvector('english', COALESCE(description, '')), 'C')
  ) STORED,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Structural integrity checks
  CONSTRAINT chk_pyq_exam_type CHECK (
    (resource_type = 'pyq' AND pyq_exam_type IS NOT NULL)
    OR (resource_type <> 'pyq')
  ),
  CONSTRAINT chk_youtube_vs_file CHECK (
    (resource_type = 'video_link' AND youtube_video_id IS NOT NULL AND storage_key IS NULL)
    OR (resource_type <> 'video_link' AND storage_key IS NOT NULL AND youtube_video_id IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_resources_status_type
  ON public.resources (status, resource_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_resources_offering_approved
  ON public.resources (subject_offering_id) WHERE status = 'approved';
CREATE INDEX IF NOT EXISTS idx_resources_uploaded_by
  ON public.resources (uploaded_by, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_resources_search_vector
  ON public.resources USING GIN (search_vector);

CREATE TABLE IF NOT EXISTS public.resource_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id UUID NOT NULL REFERENCES public.resources(id) ON DELETE CASCADE,
  reporter_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reason public.report_reason NOT NULL,
  details TEXT NOT NULL,
  reporter_contact_email TEXT,
  status public.report_status NOT NULL DEFAULT 'open',
  resolved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  resolution_notes TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.bookmarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  resource_id UUID NOT NULL REFERENCES public.resources(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, resource_id)
);

CREATE TABLE IF NOT EXISTS public.study_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  resource_id UUID NOT NULL REFERENCES public.resources(id) ON DELETE CASCADE,
  is_solved BOOLEAN NOT NULL DEFAULT TRUE,
  solved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, resource_id)
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
  ON public.audit_logs (created_at DESC);

-- Server-only Postgres-backed rate limits
CREATE TABLE IF NOT EXISTS public.rate_limits (
  key TEXT PRIMARY KEY,
  window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  count INTEGER NOT NULL DEFAULT 1
);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_resources_updated_at ON public.resources;
CREATE TRIGGER trg_resources_updated_at BEFORE UPDATE ON public.resources FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
