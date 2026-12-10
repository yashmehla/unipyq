-- 0002_core_catalogue.sql
-- Multi-university, multi-institute academic catalogue + subject equivalence tables

CREATE TABLE IF NOT EXISTS public.universities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  city TEXT,
  state TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.institutes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id UUID NOT NULL REFERENCES public.universities(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  slug TEXT NOT NULL,
  city TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (university_id, slug)
);

CREATE TABLE IF NOT EXISTS public.programmes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id UUID NOT NULL REFERENCES public.universities(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  slug TEXT NOT NULL,
  duration_semesters SMALLINT NOT NULL DEFAULT 8 CHECK (duration_semesters BETWEEN 1 AND 16),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (university_id, slug)
);

CREATE TABLE IF NOT EXISTS public.schemes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id UUID NOT NULL REFERENCES public.universities(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  effective_from_year SMALLINT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (university_id, code)
);

CREATE TABLE IF NOT EXISTS public.semesters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  programme_id UUID NOT NULL REFERENCES public.programmes(id) ON DELETE CASCADE,
  scheme_id UUID NOT NULL REFERENCES public.schemes(id) ON DELETE CASCADE,
  number SMALLINT NOT NULL CHECK (number BETWEEN 1 AND 16),
  label TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (programme_id, scheme_id, number)
);

-- Canonical subjects (1:1 with subject_offerings at launch; mergeable later via data-only update)
CREATE TABLE IF NOT EXISTS public.subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  canonical_code TEXT NOT NULL,
  normalized_code TEXT GENERATED ALWAYS AS (public.normalize_subject_code(canonical_code)) STORED,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.subject_offerings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id UUID NOT NULL REFERENCES public.universities(id) ON DELETE CASCADE,
  institute_id UUID REFERENCES public.institutes(id) ON DELETE SET NULL,
  programme_id UUID NOT NULL REFERENCES public.programmes(id) ON DELETE CASCADE,
  scheme_id UUID NOT NULL REFERENCES public.schemes(id) ON DELETE CASCADE,
  semester_id UUID NOT NULL REFERENCES public.semesters(id) ON DELETE CASCADE,
  canonical_subject_id UUID REFERENCES public.subjects(id) ON DELETE RESTRICT,
  subject_code TEXT NOT NULL,
  normalized_code TEXT GENERATED ALWAYS AS (public.normalize_subject_code(subject_code)) STORED,
  subject_name TEXT NOT NULL,
  slug TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  search_vector TSVECTOR GENERATED ALWAYS AS (
    setweight(to_tsvector('english', COALESCE(subject_code, '')), 'A') ||
    setweight(to_tsvector('english', COALESCE(public.normalize_subject_code(subject_code), '')), 'A') ||
    setweight(to_tsvector('english', COALESCE(subject_name, '')), 'B')
  ) STORED,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (semester_id, slug)
);

CREATE TABLE IF NOT EXISTS public.subject_equivalences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_offering_id UUID NOT NULL REFERENCES public.subject_offerings(id) ON DELETE CASCADE,
  canonical_subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'auto_1to1' CHECK (status IN ('auto_1to1', 'verified', 'deprecated')),
  notes TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (subject_offering_id, canonical_subject_id)
);

-- Auto-create 1:1 canonical subject when a subject_offering is inserted without one
CREATE OR REPLACE FUNCTION public.auto_create_canonical_subject()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  new_subject_id UUID;
  unique_slug TEXT;
BEGIN
  IF NEW.canonical_subject_id IS NULL THEN
    unique_slug := NEW.slug || '-' || SUBSTRING(gen_random_uuid()::TEXT FROM 1 FOR 8);
    INSERT INTO public.subjects (canonical_code, name, slug)
    VALUES (NEW.subject_code, NEW.subject_name, unique_slug)
    RETURNING id INTO new_subject_id;

    NEW.canonical_subject_id := new_subject_id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.auto_record_equivalence()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO public.subject_equivalences (subject_offering_id, canonical_subject_id, status)
  VALUES (NEW.id, NEW.canonical_subject_id, 'auto_1to1')
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_canonical_subject ON public.subject_offerings;
CREATE TRIGGER trg_auto_canonical_subject
  BEFORE INSERT ON public.subject_offerings
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_create_canonical_subject();

DROP TRIGGER IF EXISTS trg_auto_record_equivalence ON public.subject_offerings;
CREATE TRIGGER trg_auto_record_equivalence
  AFTER INSERT ON public.subject_offerings
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_record_equivalence();

-- Search & lookup indexes
CREATE INDEX IF NOT EXISTS idx_subject_offerings_search_vector
  ON public.subject_offerings USING GIN (search_vector);
CREATE INDEX IF NOT EXISTS idx_subject_offerings_code_trgm
  ON public.subject_offerings USING GIN (normalized_code gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_subject_offerings_name_trgm
  ON public.subject_offerings USING GIN (subject_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_subject_offerings_semester
  ON public.subject_offerings (semester_id);
CREATE INDEX IF NOT EXISTS idx_subject_offerings_canonical
  ON public.subject_offerings (canonical_subject_id);

-- Updated_at triggers
DROP TRIGGER IF EXISTS trg_universities_updated_at ON public.universities;
CREATE TRIGGER trg_universities_updated_at BEFORE UPDATE ON public.universities FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_institutes_updated_at ON public.institutes;
CREATE TRIGGER trg_institutes_updated_at BEFORE UPDATE ON public.institutes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_programmes_updated_at ON public.programmes;
CREATE TRIGGER trg_programmes_updated_at BEFORE UPDATE ON public.programmes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_schemes_updated_at ON public.schemes;
CREATE TRIGGER trg_schemes_updated_at BEFORE UPDATE ON public.schemes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_semesters_updated_at ON public.semesters;
CREATE TRIGGER trg_semesters_updated_at BEFORE UPDATE ON public.semesters FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_subjects_updated_at ON public.subjects;
CREATE TRIGGER trg_subjects_updated_at BEFORE UPDATE ON public.subjects FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_subject_offerings_updated_at ON public.subject_offerings;
CREATE TRIGGER trg_subject_offerings_updated_at BEFORE UPDATE ON public.subject_offerings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
