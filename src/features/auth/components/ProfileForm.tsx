'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Save } from 'lucide-react';
import { profileSchema, type ProfileInput } from '@/features/auth/schemas';
import type {
  Institute,
  Profile,
  Programme,
  Scheme,
  University,
} from '@/types/database';

interface ProfileFormProps {
  universities: University[];
  institutes: Institute[];
  programmes: Programme[];
  schemes: Scheme[];
  existingProfile: Profile | null;
}

export function ProfileForm({
  universities,
  institutes,
  programmes,
  schemes,
  existingProfile,
}: ProfileFormProps) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const defaultUniversityId =
    existingProfile?.university_id ?? universities[0]?.id ?? '';

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: existingProfile?.full_name ?? '',
      university_id: defaultUniversityId,
      institute_id: existingProfile?.institute_id ?? '',
      programme_id: existingProfile?.programme_id ?? '',
      scheme_id: existingProfile?.scheme_id ?? '',
      current_semester:
        existingProfile?.current_semester ?? ('' as unknown as number),
      admission_year:
        existingProfile?.admission_year ?? new Date().getFullYear(),
    },
  });

  const selectedUniversity = watch('university_id');
  const selectedProgrammeId = watch('programme_id');

  const filteredInstitutes = useMemo(
    () => institutes.filter((i) => i.university_id === selectedUniversity),
    [institutes, selectedUniversity]
  );

  const filteredProgrammes = useMemo(
    () => programmes.filter((p) => p.university_id === selectedUniversity),
    [programmes, selectedUniversity]
  );

  const filteredSchemes = useMemo(
    () => schemes.filter((s) => s.university_id === selectedUniversity),
    [schemes, selectedUniversity]
  );

  const maxSemesters =
    filteredProgrammes.find((p) => p.id === selectedProgrammeId)
      ?.duration_semesters ?? 8;

  async function onSubmit(values: ProfileInput) {
    setServerError(null);
    const res = await fetch('/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });

    if (!res.ok) {
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      setServerError(payload?.error ?? 'Could not save profile');
      return;
    }

    router.push('/test');
    router.refresh();
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="w-full max-w-lg space-y-4 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8"
    >
      <div>
        <h1 className="text-xl font-semibold text-neutral-900">
          Academic Profile
        </h1>
        <p className="mt-1 text-sm text-neutral-600">
          Select your university, institute, and course from the catalogue to
          personalise your feed.
        </p>
      </div>

      <div>
        <label
          htmlFor="full_name"
          className="block text-sm font-medium text-neutral-700"
        >
          Full Name
        </label>
        <input
          id="full_name"
          type="text"
          {...register('full_name')}
          className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
          placeholder="Your name"
        />
        {errors.full_name && (
          <p className="mt-1 text-xs text-red-600">
            {errors.full_name.message}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="university_id"
          className="block text-sm font-medium text-neutral-700"
        >
          University
        </label>
        <select
          id="university_id"
          {...register('university_id')}
          className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
        >
          <option value="">Select university</option>
          {universities.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name} ({u.short_name})
            </option>
          ))}
        </select>
        {errors.university_id && (
          <p className="mt-1 text-xs text-red-600">
            {errors.university_id.message}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="institute_id"
          className="block text-sm font-medium text-neutral-700"
        >
          Institute / College
        </label>
        <select
          id="institute_id"
          {...register('institute_id')}
          className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
        >
          <option value="">Select institute</option>
          {filteredInstitutes.map((inst) => (
            <option key={inst.id} value={inst.id}>
              {inst.short_name}: {inst.name}
            </option>
          ))}
        </select>
        {errors.institute_id && (
          <p className="mt-1 text-xs text-red-600">
            {errors.institute_id.message}
          </p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="programme_id"
            className="block text-sm font-medium text-neutral-700"
          >
            Programme
          </label>
          <select
            id="programme_id"
            {...register('programme_id')}
            className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
          >
            <option value="">Select programme</option>
            {filteredProgrammes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.short_name}
              </option>
            ))}
          </select>
          {errors.programme_id && (
            <p className="mt-1 text-xs text-red-600">
              {errors.programme_id.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="scheme_id"
            className="block text-sm font-medium text-neutral-700"
          >
            Scheme
          </label>
          <select
            id="scheme_id"
            {...register('scheme_id')}
            className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
          >
            <option value="">Select scheme</option>
            {filteredSchemes.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          {errors.scheme_id && (
            <p className="mt-1 text-xs text-red-600">
              {errors.scheme_id.message}
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="current_semester"
            className="block text-sm font-medium text-neutral-700"
          >
            Current Semester
          </label>
          <select
            id="current_semester"
            {...register('current_semester', { valueAsNumber: true })}
            className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
          >
            <option value="">Select semester</option>
            {Array.from({ length: maxSemesters }, (_, i) => i + 1).map(
              (sem) => (
                <option key={sem} value={sem}>
                  Semester {sem}
                </option>
              )
            )}
          </select>
          {errors.current_semester && (
            <p className="mt-1 text-xs text-red-600">
              {errors.current_semester.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="admission_year"
            className="block text-sm font-medium text-neutral-700"
          >
            Admission Year
          </label>
          <input
            id="admission_year"
            type="number"
            {...register('admission_year', { valueAsNumber: true })}
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
          />
          {errors.admission_year && (
            <p className="mt-1 text-xs text-red-600">
              {errors.admission_year.message}
            </p>
          )}
        </div>
      </div>

      {serverError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
          {serverError}
        </p>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:opacity-60"
      >
        {isSubmitting ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Save className="h-4 w-4" />
        )}
        Save Profile
      </button>
    </form>
  );
}
