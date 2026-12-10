-- supabase/tests/rls_verification.sql
-- Verifies critical Row Level Security invariants inside a rolled-back transaction.
-- Run against a local Supabase Postgres instance after applying migrations and seed.sql.

BEGIN;

DO $$
DECLARE
  v_univ_id UUID;
  v_inst_jmit UUID;
  v_inst_other UUID;
  v_prog_id UUID;
  v_scheme_id UUID;
  v_sem3_id UUID;
  v_offering_id UUID;

  v_cr_user UUID := '11111111-1111-1111-1111-111111111111';
  v_student_a UUID := '22222222-2222-2222-2222-222222222222';
  v_student_b UUID := '33333333-3333-3333-3333-333333333333';
  v_institute_admin UUID := '44444444-4444-4444-4444-444444444444';
  v_super_admin UUID := '55555555-5555-5555-5555-555555555555';

  v_approved_res UUID;
  v_pending_res UUID;
  v_other_pending_res UUID;
  v_count INTEGER;
  v_failed BOOLEAN := FALSE;
BEGIN
  -- Setup fictional auth.users rows for RLS simulation
  INSERT INTO auth.users (id, email)
  VALUES
    (v_cr_user, 'cr-test@example.invalid'),
    (v_student_a, 'student-a@example.invalid'),
    (v_student_b, 'student-b@example.invalid'),
    (v_institute_admin, 'institute-admin-test@example.invalid'),
    (v_super_admin, 'super-admin-test@example.invalid')
  ON CONFLICT (id) DO NOTHING;

  SELECT id INTO v_univ_id FROM public.universities WHERE slug = 'kurukshetra-university' LIMIT 1;
  SELECT id INTO v_inst_jmit FROM public.institutes WHERE slug = 'jmit-radaur' LIMIT 1;
  SELECT id INTO v_prog_id FROM public.programmes WHERE slug = 'btech-cse' LIMIT 1;
  SELECT id INTO v_scheme_id FROM public.schemes WHERE code = '2022' LIMIT 1;
  SELECT id INTO v_sem3_id FROM public.semesters WHERE programme_id = v_prog_id AND scheme_id = v_scheme_id AND number = 3 LIMIT 1;
  SELECT id INTO v_offering_id FROM public.subject_offerings WHERE semester_id = v_sem3_id LIMIT 1;

  -- Create a second institute to test out-of-scope CR rejection
  INSERT INTO public.institutes (university_id, name, short_name, slug, city)
  VALUES (v_univ_id, 'Other Test Institute', 'OTI', 'oti-test', 'Ambala')
  RETURNING id INTO v_inst_other;

  -- Assign CR role scoped strictly to JMIT + B.Tech CSE + Sem 3
  INSERT INTO public.user_roles (user_id, role, university_id, institute_id, programme_id, semester_number)
  VALUES (v_cr_user, 'cr', v_univ_id, v_inst_jmit, v_prog_id, 3);

  INSERT INTO public.user_roles (user_id, role, university_id, institute_id)
  VALUES (v_institute_admin, 'admin', v_univ_id, v_inst_jmit);

  INSERT INTO public.user_roles (user_id, role)
  VALUES (v_super_admin, 'admin');

  -- Insert one approved and one pending resource as superuser fixture
  INSERT INTO public.resources (
    subject_offering_id, university_id, institute_id, programme_id, scheme_id,
    semester_number, subject_name, subject_code, scope, resource_type, pyq_exam_type,
    session_label, exam_year, title, storage_provider, storage_key, file_size_bytes,
    status, uploaded_by
  ) VALUES (
    v_offering_id, v_univ_id, v_inst_jmit, v_prog_id, v_scheme_id,
    3, 'Data Structures and Algorithms', 'PCC-CS301', 'university', 'pyq', 'end_sem',
    'Dec 2024', 2024, 'Approved Fixture PYQ', 'r2', 'public/test-approved.pdf', 1024,
    'approved', v_cr_user
  ) RETURNING id INTO v_approved_res;

  INSERT INTO public.resources (
    subject_offering_id, university_id, institute_id, programme_id, scheme_id,
    semester_number, subject_name, subject_code, scope, resource_type, pyq_exam_type,
    session_label, exam_year, title, storage_provider, storage_key, file_size_bytes,
    status, uploaded_by
  ) VALUES (
    v_offering_id, v_univ_id, v_inst_jmit, v_prog_id, v_scheme_id,
    3, 'Data Structures and Algorithms', 'PCC-CS301', 'institute', 'pyq', 'mid_sem',
    'Oct 2024', 2024, 'Pending Fixture PYQ', 'r2', 'private/test-pending.pdf', 1024,
    'pending', v_cr_user
  ) RETURNING id INTO v_pending_res;

  INSERT INTO public.resources (
    subject_offering_id, university_id, institute_id, programme_id, scheme_id,
    semester_number, subject_name, subject_code, scope, resource_type, pyq_exam_type,
    session_label, exam_year, title, storage_provider, storage_key, file_size_bytes,
    status, uploaded_by
  ) VALUES (
    v_offering_id, v_univ_id, v_inst_other, v_prog_id, v_scheme_id,
    3, 'Data Structures and Algorithms', 'PCC-CS301', 'institute', 'pyq', 'mid_sem',
    'Oct 2024', 2024, 'Other Institute Pending Fixture', 'r2', 'private/test-other-pending.pdf', 1024,
    'pending', v_cr_user
  ) RETURNING id INTO v_other_pending_res;

  -- TEST 1: the server-side service role can read moderation data.
  SET LOCAL ROLE service_role;
  PERFORM 1 FROM public.resources WHERE id = v_pending_res;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'FAIL: service_role could not read pending resources';
  END IF;
  PERFORM 1 FROM public.resource_reports LIMIT 1;
  PERFORM 1 FROM public.platform_settings LIMIT 1;
  PERFORM 1 FROM public.audit_logs LIMIT 1;
  RESET ROLE;

  -- TEST 2: institute admins see and moderate only their own institute.
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_institute_admin::TEXT, 'role', 'authenticated')::TEXT, TRUE);
  SELECT COUNT(*) INTO v_count FROM public.resources WHERE id = v_pending_res;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'FAIL: institute admin could not read scoped pending resource';
  END IF;
  SELECT COUNT(*) INTO v_count FROM public.resources WHERE id = v_other_pending_res;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FAIL: institute admin could read another institute resource';
  END IF;
  UPDATE public.resources SET title = title WHERE id = v_pending_res;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'FAIL: institute admin could not moderate scoped resource';
  END IF;
  UPDATE public.resources SET title = title WHERE id = v_other_pending_res;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FAIL: institute admin could moderate another institute resource';
  END IF;
  IF public.is_admin() THEN
    RAISE EXCEPTION 'FAIL: institute admin was treated as Superadmin';
  END IF;
  IF NOT public.is_institute_admin(v_inst_jmit) THEN
    RAISE EXCEPTION 'FAIL: scoped institute administrator was not recognized';
  END IF;
  RESET ROLE;

  -- TEST 3: an existing unscoped admin remains a Superadmin.
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_super_admin::TEXT, 'role', 'authenticated')::TEXT, TRUE);
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'FAIL: unscoped legacy admin was not recognized as Superadmin';
  END IF;
  RESET ROLE;

  -- Student A creates a bookmark
  INSERT INTO public.bookmarks (user_id, resource_id) VALUES (v_student_a, v_approved_res);

  -- TEST 4: Anonymous user can read approved, CANNOT read pending
  SET LOCAL ROLE anon;
  PERFORM set_config('request.jwt.claims', '{}', TRUE);

  SELECT COUNT(*) INTO v_count FROM public.resources WHERE id = v_approved_res;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'FAIL: anon could not read approved resource';
  END IF;

  SELECT COUNT(*) INTO v_count FROM public.resources WHERE id = v_pending_res;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FAIL: anon was able to read pending resource!';
  END IF;

  -- TEST 5: Student B CANNOT read Student A's bookmarks
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student_b::TEXT, 'role', 'authenticated')::TEXT, TRUE);

  SELECT COUNT(*) INTO v_count FROM public.bookmarks WHERE user_id = v_student_a;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FAIL: student B could read student A bookmarks!';
  END IF;

  -- TEST 6: CR can insert pending within scope, CANNOT insert outside scope (wrong institute)
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_cr_user::TEXT, 'role', 'authenticated')::TEXT, TRUE);

  INSERT INTO public.resources (
    subject_offering_id, university_id, institute_id, programme_id, scheme_id,
    semester_number, subject_name, subject_code, scope, resource_type, pyq_exam_type,
    session_label, exam_year, title, storage_provider, storage_key, file_size_bytes,
    status, uploaded_by
  ) VALUES (
    v_offering_id, v_univ_id, v_inst_jmit, v_prog_id, v_scheme_id,
    3, 'Data Structures and Algorithms', 'PCC-CS301', 'institute', 'pyq', 'mid_sem',
    'Nov 2024', 2024, 'CR Valid Scope Upload', 'r2', 'private/test-valid.pdf', 1024,
    'pending', v_cr_user
  );

  BEGIN
    INSERT INTO public.resources (
      subject_offering_id, university_id, institute_id, programme_id, scheme_id,
      semester_number, subject_name, subject_code, scope, resource_type, pyq_exam_type,
      session_label, exam_year, title, storage_provider, storage_key, file_size_bytes,
      status, uploaded_by
    ) VALUES (
      v_offering_id, v_univ_id, v_inst_other, v_prog_id, v_scheme_id,
      3, 'Data Structures and Algorithms', 'PCC-CS301', 'institute', 'pyq', 'mid_sem',
      'Nov 2024', 2024, 'CR Out-of-Scope Upload', 'r2', 'private/test-invalid.pdf', 1024,
      'pending', v_cr_user
    );
    v_failed := TRUE;
  EXCEPTION
    WHEN insufficient_privilege THEN
      v_failed := FALSE;
  END;

  IF v_failed THEN
    RAISE EXCEPTION 'FAIL: CR was able to upload outside assigned institute scope!';
  END IF;

  -- TEST 7: CR CANNOT self-approve a resource
  BEGIN
    UPDATE public.resources SET status = 'approved' WHERE id = v_pending_res;
    SELECT COUNT(*) INTO v_count FROM public.resources WHERE id = v_pending_res AND status = 'approved';
    IF v_count > 0 THEN
      RAISE EXCEPTION 'FAIL: CR was able to self-approve a resource!';
    END IF;
  EXCEPTION
    WHEN insufficient_privilege THEN
      NULL;
  END;

  RESET ROLE;
  RAISE NOTICE 'ALL RLS VERIFICATION TESTS PASSED';
END $$;

ROLLBACK;
