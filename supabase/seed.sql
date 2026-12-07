-- supabase/seed.sql
-- Fictional / public catalogue test seed data ONLY (no real personal data).
-- University: Kurukshetra University (KUK)
-- Institute: JMIT
-- Programme: B.Tech CSE (Semester 3)

DO $$
DECLARE
  v_univ_id UUID;
  v_inst_id UUID;
  v_prog_id UUID;
  v_scheme_id UUID;
  v_sem3_id UUID;
BEGIN
  -- 1. University
  INSERT INTO public.universities (name, short_name, slug, city, state)
  VALUES ('Kurukshetra University', 'KUK', 'kurukshetra-university', 'Kurukshetra', 'Haryana')
  ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
  RETURNING id INTO v_univ_id;

  -- 2. Institute
  INSERT INTO public.institutes (university_id, name, short_name, slug, city)
  VALUES (
    v_univ_id,
    'Seth Jai Parkash Mukand Lal Institute of Engineering and Technology',
    'JMIT',
    'jmit-radaur',
    'Radaur'
  )
  ON CONFLICT (university_id, slug) DO UPDATE SET name = EXCLUDED.name
  RETURNING id INTO v_inst_id;

  -- 3. Programme
  INSERT INTO public.programmes (university_id, name, short_name, slug, duration_semesters)
  VALUES (v_univ_id, 'B.Tech Computer Science and Engineering', 'B.Tech CSE', 'btech-cse', 8)
  ON CONFLICT (university_id, slug) DO UPDATE SET name = EXCLUDED.name
  RETURNING id INTO v_prog_id;

  -- 4. Scheme
  INSERT INTO public.schemes (university_id, name, code, effective_from_year)
  VALUES (v_univ_id, 'NEP / CBCS 2022 Scheme', '2022', 2022)
  ON CONFLICT (university_id, code) DO UPDATE SET name = EXCLUDED.name
  RETURNING id INTO v_scheme_id;

  -- 5. Semester 3
  INSERT INTO public.semesters (programme_id, scheme_id, number, label)
  VALUES (v_prog_id, v_scheme_id, 3, 'Semester 3')
  ON CONFLICT (programme_id, scheme_id, number) DO UPDATE SET label = EXCLUDED.label
  RETURNING id INTO v_sem3_id;

  -- 6. B.Tech CSE Semester 3 Subject Offerings (auto-creates 1:1 canonical subjects)
  INSERT INTO public.subject_offerings (
    university_id, institute_id, programme_id, scheme_id, semester_id,
    subject_code, subject_name, slug
  )
  VALUES
    (v_univ_id, v_inst_id, v_prog_id, v_scheme_id, v_sem3_id, 'PCC-CS301', 'Data Structures and Algorithms', 'pcc-cs301-dsa'),
    (v_univ_id, v_inst_id, v_prog_id, v_scheme_id, v_sem3_id, 'PCC-CS302', 'Digital Electronics', 'pcc-cs302-de'),
    (v_univ_id, v_inst_id, v_prog_id, v_scheme_id, v_sem3_id, 'PCC-CS303', 'Discrete Mathematics', 'pcc-cs303-dm'),
    (v_univ_id, v_inst_id, v_prog_id, v_scheme_id, v_sem3_id, 'PCC-CS304', 'Object Oriented Programming', 'pcc-cs304-oop'),
    (v_univ_id, v_inst_id, v_prog_id, v_scheme_id, v_sem3_id, 'ESC-301', 'Computer Organization and Architecture', 'esc-301-coa')
  ON CONFLICT (semester_id, slug) DO NOTHING;
END $$;
