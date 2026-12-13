-- Automatically share canonical_subject_id when subject code matches within the same university, institute, programme, and scheme (e.g. Sem 1 Group A & Sem 2 Group B)
CREATE OR REPLACE FUNCTION public.auto_create_canonical_subject()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  existing_subject_id UUID;
  new_subject_id UUID;
  unique_slug TEXT;
BEGIN
  IF NEW.canonical_subject_id IS NULL THEN
    SELECT canonical_subject_id INTO existing_subject_id
    FROM public.subject_offerings
    WHERE university_id = NEW.university_id
      AND institute_id IS NOT DISTINCT FROM NEW.institute_id
      AND programme_id = NEW.programme_id
      AND scheme_id = NEW.scheme_id
      AND normalized_code = public.normalize_subject_code(NEW.subject_code)
      AND canonical_subject_id IS NOT NULL
    ORDER BY created_at ASC
    LIMIT 1;

    IF existing_subject_id IS NOT NULL THEN
      NEW.canonical_subject_id := existing_subject_id;
    ELSE
      unique_slug := NEW.slug || '-' || SUBSTRING(gen_random_uuid()::TEXT FROM 1 FOR 8);
      INSERT INTO public.subjects (canonical_code, name, slug)
      VALUES (NEW.subject_code, NEW.subject_name, unique_slug)
      RETURNING id INTO new_subject_id;

      NEW.canonical_subject_id := new_subject_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- Backfill existing offerings with the same normalized_code in the same university/institute/programme/scheme
WITH canonical_groups AS (
  SELECT DISTINCT ON (university_id, institute_id, programme_id, scheme_id, normalized_code)
    university_id,
    institute_id,
    programme_id,
    scheme_id,
    normalized_code,
    canonical_subject_id AS target_canonical_id
  FROM public.subject_offerings
  WHERE canonical_subject_id IS NOT NULL
  ORDER BY university_id, institute_id, programme_id, scheme_id, normalized_code, created_at ASC
)
UPDATE public.subject_offerings so
SET canonical_subject_id = cg.target_canonical_id
FROM canonical_groups cg
WHERE so.university_id = cg.university_id
  AND so.institute_id IS NOT DISTINCT FROM cg.institute_id
  AND so.programme_id = cg.programme_id
  AND so.scheme_id = cg.scheme_id
  AND so.normalized_code = cg.normalized_code
  AND so.canonical_subject_id IS DISTINCT FROM cg.target_canonical_id;
