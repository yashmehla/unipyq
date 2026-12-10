# Subject Equivalence Architecture

## Launch Behaviour (1:1 Auto-Mapping)

At MVP launch, every row inserted into `public.subject_offerings` without an explicit `canonical_subject_id` automatically triggers:
1. `public.auto_create_canonical_subject()` (`BEFORE INSERT`) — creates a dedicated 1:1 row in `public.subjects` and links `canonical_subject_id`.
2. `public.auto_record_equivalence()` (`AFTER INSERT`) — records the mapping in `public.subject_equivalences` with `status = 'auto_1to1'`.

There is intentionally **no** equivalence UI or verification dashboard in the MVP.

## Merging Offerings Later (Data-Only Change)

When multiple programmes, schemes, or institutes share the same underlying subject (for example, `PCC-CS301` in 2022 Scheme and `CS-201` in 2018 Scheme both represent *Data Structures and Algorithms*), you can merge them without any schema migration or code deploy:

1. Pick the surviving `canonical_subject_id` in `public.subjects`.
2. Update the target `subject_offerings` row to point to that `canonical_subject_id`:
   ```sql
   UPDATE public.subject_offerings
   SET canonical_subject_id = '<surviving-canonical-subject-uuid>'
   WHERE id = '<offering-uuid>';
   ```
3. Record or update the `subject_equivalences` row with `status = 'verified'`:
   ```sql
   INSERT INTO public.subject_equivalences (subject_offering_id, canonical_subject_id, status, notes)
   VALUES ('<offering-uuid>', '<surviving-canonical-subject-uuid>', 'verified', 'Merged equivalent syllabus')
   ON CONFLICT (subject_offering_id, canonical_subject_id)
   DO UPDATE SET status = 'verified', notes = EXCLUDED.notes;
   ```
4. Optionally mark the old unused 1:1 `subjects` row as deprecated or delete it once no offerings reference it.

Every `resources` row retains its original snapshot metadata (`university_id`, `institute_id`, `programme_id`, `scheme_id`, `semester_number`, `subject_code`, `subject_name`) while linking to its real `subject_offering_id`.
