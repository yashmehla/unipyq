-- 0001_extensions_and_enums.sql
-- Idempotent extensions and enum types for UniPYQ MVP

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

DO $$ BEGIN
  CREATE TYPE public.resource_scope AS ENUM ('university', 'institute', 'shared');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.resource_type AS ENUM (
    'pyq',
    'note',
    'video_link',
    'practical',
    'assignment',
    'syllabus',
    'sessional'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.pyq_exam_type AS ENUM (
    'mid_sem',
    'end_sem',
    'reappear',
    'supplementary'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.resource_status AS ENUM (
    'pending',
    'approved',
    'rejected',
    'removed'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM (
    'student',
    'cr',
    'moderator',
    'admin'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.report_reason AS ENUM (
    'wrong_paper',
    'broken_link',
    'copyright',
    'personal_info',
    'other'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.report_status AS ENUM (
    'open',
    'resolved',
    'dismissed'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- Subject code normalizer: strips non-alphanumerics & upper-cases so "PCC-CS301" and "CS301" share tokens
CREATE OR REPLACE FUNCTION public.normalize_subject_code(raw_code TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT UPPER(REGEXP_REPLACE(COALESCE(raw_code, ''), '[^A-Za-z0-9]+', '', 'g'));
$$;
