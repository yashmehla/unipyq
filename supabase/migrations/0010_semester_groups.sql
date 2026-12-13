-- Allow multiple semester groups (e.g. Semester 1 Group A / Group B) sharing the same semester number
ALTER TABLE public.semesters
  DROP CONSTRAINT IF EXISTS semesters_programme_id_scheme_id_number_key;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'semesters_programme_id_scheme_id_number_label_key'
  ) THEN
    ALTER TABLE public.semesters
      ADD CONSTRAINT semesters_programme_id_scheme_id_number_label_key
      UNIQUE (programme_id, scheme_id, number, label);
  END IF;
END $$;
