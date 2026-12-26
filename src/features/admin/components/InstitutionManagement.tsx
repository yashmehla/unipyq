'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, GraduationCap, Pencil, Plus } from 'lucide-react';
import type { Institute, University } from '@/types/database';

type InstitutionTask =
  | 'home'
  | 'add-university'
  | 'add-institute'
  | 'edit-university'
  | 'edit-institute';

interface InstitutionManagementProps {
  isSuperAdmin: boolean;
  universities: University[];
  institutes: Institute[];
  institutionLogos?: Record<string, string>;
}

function slugFromName(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function InstitutionManagement({
  isSuperAdmin,
  universities,
  institutes,
  institutionLogos = {},
}: InstitutionManagementProps) {
  const router = useRouter();
  const firstUniversity = universities[0];
  const firstInstitute = institutes[0];
  const [task, setTask] = useState<InstitutionTask>('home');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    message: string;
    isError: boolean;
  } | null>(null);

  const [newUniversityName, setNewUniversityName] = useState('');
  const [newUniversityShortName, setNewUniversityShortName] = useState('');
  const [newUniversitySlug, setNewUniversitySlug] = useState('');
  const [newUniversityCity, setNewUniversityCity] = useState('');
  const [newUniversityState, setNewUniversityState] = useState('');
  const [newUniversityLogo, setNewUniversityLogo] = useState('');

  const [newInstituteUniversityId, setNewInstituteUniversityId] = useState(
    firstUniversity?.id ?? ''
  );
  const [newInstituteName, setNewInstituteName] = useState('');
  const [newInstituteShortName, setNewInstituteShortName] = useState('');
  const [newInstituteSlug, setNewInstituteSlug] = useState('');
  const [newInstituteCity, setNewInstituteCity] = useState('');
  const [newInstituteLogo, setNewInstituteLogo] = useState('');

  const [editUniversityId, setEditUniversityId] = useState(firstUniversity?.id ?? '');
  const [editUniversityName, setEditUniversityName] = useState(firstUniversity?.name ?? '');
  const [editUniversityShortName, setEditUniversityShortName] = useState(
    firstUniversity?.short_name ?? ''
  );
  const [editUniversitySlug, setEditUniversitySlug] = useState(firstUniversity?.slug ?? '');
  const [editUniversityCity, setEditUniversityCity] = useState(firstUniversity?.city ?? '');
  const [editUniversityState, setEditUniversityState] = useState(firstUniversity?.state ?? '');
  const [editUniversityLogo, setEditUniversityLogo] = useState(
    firstUniversity?.id ? institutionLogos[firstUniversity.id] ?? '' : ''
  );
  const [editUniversityActive, setEditUniversityActive] = useState(
    firstUniversity?.is_active ?? true
  );

  const [editInstituteId, setEditInstituteId] = useState(firstInstitute?.id ?? '');
  const [editInstituteName, setEditInstituteName] = useState(firstInstitute?.name ?? '');
  const [editInstituteShortName, setEditInstituteShortName] = useState(
    firstInstitute?.short_name ?? ''
  );
  const [editInstituteSlug, setEditInstituteSlug] = useState(firstInstitute?.slug ?? '');
  const [editInstituteCity, setEditInstituteCity] = useState(firstInstitute?.city ?? '');
  const [editInstituteLogo, setEditInstituteLogo] = useState(
    firstInstitute?.id ? institutionLogos[firstInstitute.id] ?? '' : ''
  );
  const [editInstituteActive, setEditInstituteActive] = useState(
    firstInstitute?.is_active ?? true
  );

  function chooseUniversity(id: string) {
    const university = universities.find((item) => item.id === id);
    setEditUniversityId(id);
    setEditUniversityName(university?.name ?? '');
    setEditUniversityShortName(university?.short_name ?? '');
    setEditUniversitySlug(university?.slug ?? '');
    setEditUniversityCity(university?.city ?? '');
    setEditUniversityState(university?.state ?? '');
    setEditUniversityLogo(institutionLogos[id] ?? '');
    setEditUniversityActive(university?.is_active ?? true);
    setFeedback(null);
  }

  function chooseInstitute(id: string) {
    const institute = institutes.find((item) => item.id === id);
    setEditInstituteId(id);
    setEditInstituteName(institute?.name ?? '');
    setEditInstituteShortName(institute?.short_name ?? '');
    setEditInstituteSlug(institute?.slug ?? '');
    setEditInstituteCity(institute?.city ?? '');
    setEditInstituteLogo(institutionLogos[id] ?? '');
    setEditInstituteActive(institute?.is_active ?? true);
    setFeedback(null);
  }

  async function submit(
    event: FormEvent,
    method: 'POST' | 'PATCH',
    payload: Record<string, unknown>,
    successMessage: string
  ) {
    event.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const response = await fetch('/api/admin/catalogue', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = (await response.json()) as { error?: string; id?: string };
      if (!response.ok) {
        setFeedback({
          message: result.error ?? 'Could not save institution details.',
          isError: true,
        });
        return;
      }
      if (payload.kind === 'university' && result.id) {
        setNewInstituteUniversityId(result.id);
        setEditUniversityId(result.id);
        setEditUniversityName(newUniversityName);
        setEditUniversityShortName(newUniversityShortName);
        setEditUniversitySlug(newUniversitySlug);
        setEditUniversityCity(newUniversityCity);
        setEditUniversityState(newUniversityState);
        setEditUniversityActive(true);
      }
      if (payload.kind === 'institute' && result.id) {
        setEditInstituteId(result.id);
        setEditInstituteName(newInstituteName);
        setEditInstituteShortName(newInstituteShortName);
        setEditInstituteSlug(newInstituteSlug);
        setEditInstituteCity(newInstituteCity);
        setEditInstituteActive(true);
      }
      setFeedback({ message: successMessage, isError: false });
      router.refresh();
    } catch {
      setFeedback({ message: 'Network error while saving institution details.', isError: true });
    } finally {
      setBusy(false);
    }
  }

  const tasks: { id: InstitutionTask; label: string }[] = isSuperAdmin
    ? [
        { id: 'add-university', label: 'Add university' },
        { id: 'add-institute', label: 'Add college / institute' },
        { id: 'edit-university', label: 'Edit university' },
        { id: 'edit-institute', label: 'Edit college / institute' },
      ]
    : [{ id: 'edit-institute', label: 'Edit my institute' }];

  return (
    <section className="space-y-6">
      <header className="rounded-2xl bg-gradient-to-br from-emerald-950 to-emerald-800 p-6 text-white sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-200">
          Institution setup
        </p>
        <h2 className="mt-2 text-2xl font-semibold">Universities &amp; colleges</h2>
        <p className="mt-2 max-w-2xl text-sm text-emerald-100">
          Start by adding a university, then add its colleges. Update names, slugs,
          locations, and visibility from the same workspace.
        </p>
        <div className="mt-5 flex flex-wrap gap-3 text-xs">
          <span className="rounded-full bg-white/10 px-3 py-1.5">
            {universities.length} universities
          </span>
          <span className="rounded-full bg-white/10 px-3 py-1.5">
            {institutes.length} colleges / institutes
          </span>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {tasks.map((item) => {
          const Icon = item.id.includes('university') ? Building2 : GraduationCap;
          return (
            <button
              key={item.id}
              type="button"
              disabled={item.id === 'add-institute' && universities.length === 0}
              onClick={() => {
                setTask(item.id);
                setFeedback(null);
              }}
              aria-pressed={task === item.id}
              className={`flex min-h-24 items-center gap-3 rounded-xl border p-4 text-left transition ${
                task === item.id
                  ? 'border-emerald-700 bg-emerald-50 ring-1 ring-emerald-700'
                  : 'border-neutral-200 bg-white hover:border-emerald-400 hover:bg-emerald-50/40'
              }`}
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800">
                {item.id.startsWith('add-') ? <Plus className="h-5 w-5" /> : <Pencil className="h-5 w-5" />}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-neutral-900">{item.label}</span>
                <span className="mt-1 block text-xs text-neutral-600">
                  {item.id.includes('university') ? 'University details' : 'College details'}
                </span>
              </span>
              <Icon className="ml-auto h-4 w-4 shrink-0 text-emerald-800" />
            </button>
          );
        })}
      </div>

      {feedback && (
        <p
          className={`rounded-lg px-4 py-3 text-sm ${
            feedback.isError
              ? 'border border-red-200 bg-red-50 text-red-800'
              : 'border border-green-200 bg-green-50 text-green-800'
          }`}
          role={feedback.isError ? 'alert' : 'status'}
        >
          {feedback.message}
        </p>
      )}

      {task === 'home' && !isSuperAdmin && (
        <button
          type="button"
          onClick={() => setTask('edit-institute')}
          className="w-full rounded-2xl border border-neutral-200 bg-white p-6 text-left transition hover:border-emerald-500 hover:shadow-md"
        >
          <GraduationCap className="h-7 w-7 text-emerald-700" />
          <h3 className="mt-4 text-lg font-semibold text-neutral-900">Manage your institute</h3>
          <p className="mt-1 text-sm text-neutral-600">
            Update your institute name, short name, URL, city, and visibility.
          </p>
        </button>
      )}
      {task === 'add-university' && isSuperAdmin && (
        <form
          onSubmit={(event) =>
            submit(
              event,
              'POST',
              {
                kind: 'university',
                name: newUniversityName,
                short_name: newUniversityShortName,
                slug: newUniversitySlug,
                city: newUniversityCity || undefined,
                state: newUniversityState || undefined,
                logo_url: newUniversityLogo || null,
              },
              'University added.'
            )
          }
          className="rounded-2xl border border-neutral-200 bg-white p-6 sm:p-8"
        >
          <div className="mb-5">
            <h3 className="text-lg font-semibold text-neutral-900">Add a university</h3>
            <p className="mt-1 text-sm text-neutral-600">
              The public URL slug is generated from the name; you can adjust it before saving.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-sm font-medium text-neutral-700">
              <span>University name</span>
              <input
                value={newUniversityName}
                onChange={(event) => {
                  setNewUniversityName(event.target.value);
                  setNewUniversitySlug(slugFromName(event.target.value));
                }}
                required
                minLength={2}
                maxLength={160}
                placeholder="e.g. North Valley University"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2.5"
              />
            </label>
            <label className="space-y-1.5 text-sm font-medium text-neutral-700">
              <span>Short name</span>
              <input
                value={newUniversityShortName}
                onChange={(event) => setNewUniversityShortName(event.target.value)}
                required
                maxLength={32}
                placeholder="e.g. NVU"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2.5"
              />
            </label>
            <label className="space-y-1.5 text-sm font-medium text-neutral-700">
              <span>Public URL slug</span>
              <input
                value={newUniversitySlug}
                onChange={(event) => setNewUniversitySlug(event.target.value)}
                required
                pattern="[a-z0-9-]+"
                placeholder="north-valley-university"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2.5"
              />
            </label>
            <label className="space-y-1.5 text-sm font-medium text-neutral-700">
              <span>City (optional)</span>
              <input
                value={newUniversityCity}
                onChange={(event) => setNewUniversityCity(event.target.value)}
                maxLength={80}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2.5"
              />
            </label>
            <label className="space-y-1.5 text-sm font-medium text-neutral-700">
              <span>State (optional)</span>
              <input
                value={newUniversityState}
                onChange={(event) => setNewUniversityState(event.target.value)}
                maxLength={80}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2.5"
              />
            </label>
            <label className="space-y-1.5 text-sm font-medium text-neutral-700 sm:col-span-2">
              <span>Logo image URL (https://..., optional)</span>
              <input
                type="url"
                value={newUniversityLogo}
                onChange={(event) => setNewUniversityLogo(event.target.value)}
                maxLength={500}
                placeholder="https://example.edu/logo.png"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2.5"
              />
            </label>
          </div>
          <div className="mt-6 flex flex-wrap gap-3 border-t border-neutral-100 pt-5">
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {busy ? 'Saving...' : 'Add university'}
            </button>
            <button
              type="button"
              onClick={() => setTask('home')}
              className="rounded-lg border border-neutral-300 px-5 py-2.5 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
            >
              Back
            </button>
          </div>
        </form>
      )}

      {task === 'add-institute' && isSuperAdmin && (
        <form
          onSubmit={(event) =>
            submit(
              event,
              'POST',
              {
                kind: 'institute',
                university_id: newInstituteUniversityId,
                name: newInstituteName,
                short_name: newInstituteShortName,
                slug: newInstituteSlug,
                city: newInstituteCity || undefined,
                logo_url: newInstituteLogo || null,
              },
              'College / institute added.'
            )
          }
          className="rounded-2xl border border-neutral-200 bg-white p-6 sm:p-8"
        >
          <div className="mb-5">
            <h3 className="text-lg font-semibold text-neutral-900">Add a college / institute</h3>
            <p className="mt-1 text-sm text-neutral-600">
              Select the parent university first. This association is used throughout the catalogue.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-sm font-medium text-neutral-700 sm:col-span-2">
              <span>University</span>
              <select
                value={newInstituteUniversityId}
                onChange={(event) => setNewInstituteUniversityId(event.target.value)}
                required
                className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5"
              >
                {universities.map((university) => (
                  <option key={university.id} value={university.id}>
                    {university.short_name} — {university.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5 text-sm font-medium text-neutral-700">
              <span>College / institute name</span>
              <input
                value={newInstituteName}
                onChange={(event) => {
                  setNewInstituteName(event.target.value);
                  setNewInstituteSlug(slugFromName(event.target.value));
                }}
                required
                minLength={2}
                maxLength={200}
                placeholder="e.g. North Valley College of Engineering"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2.5"
              />
            </label>
            <label className="space-y-1.5 text-sm font-medium text-neutral-700">
              <span>Short name</span>
              <input
                value={newInstituteShortName}
                onChange={(event) => setNewInstituteShortName(event.target.value)}
                required
                maxLength={32}
                placeholder="e.g. NVCE"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2.5"
              />
            </label>
            <label className="space-y-1.5 text-sm font-medium text-neutral-700">
              <span>Public URL slug</span>
              <input
                value={newInstituteSlug}
                onChange={(event) => setNewInstituteSlug(event.target.value)}
                required
                pattern="[a-z0-9-]+"
                placeholder="north-valley-college-of-engineering"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2.5"
              />
            </label>
            <label className="space-y-1.5 text-sm font-medium text-neutral-700">
              <span>City (optional)</span>
              <input
                value={newInstituteCity}
                onChange={(event) => setNewInstituteCity(event.target.value)}
                maxLength={80}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2.5"
              />
            </label>
            <label className="space-y-1.5 text-sm font-medium text-neutral-700 sm:col-span-2">
              <span>Logo image URL (https://..., optional)</span>
              <input
                type="url"
                value={newInstituteLogo}
                onChange={(event) => setNewInstituteLogo(event.target.value)}
                maxLength={500}
                placeholder="https://example.edu/college-logo.png"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2.5"
              />
            </label>
          </div>
          <div className="mt-6 flex flex-wrap gap-3 border-t border-neutral-100 pt-5">
            <button
              type="submit"
              disabled={busy || !universities.length}
              className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {busy ? 'Saving...' : 'Add college / institute'}
            </button>
            <button
              type="button"
              onClick={() => setTask('home')}
              className="rounded-lg border border-neutral-300 px-5 py-2.5 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
            >
              Back
            </button>
          </div>
        </form>
      )}

      {task === 'edit-university' && isSuperAdmin && (
        <form
          onSubmit={(event) =>
            submit(
              event,
              'PATCH',
              {
                kind: 'university',
                id: editUniversityId,
                name: editUniversityName,
                short_name: editUniversityShortName,
                slug: editUniversitySlug,
                city: editUniversityCity || null,
                state: editUniversityState || null,
                is_active: editUniversityActive,
                ...(isSuperAdmin ? { logo_url: editUniversityLogo || null } : {}),
              },
              'University settings saved.'
            )
          }
          className="rounded-2xl border border-neutral-200 bg-white p-6 sm:p-8"
        >
          <h3 className="mb-5 text-lg font-semibold text-neutral-900">Edit university settings</h3>
          <label className="mb-4 block space-y-1.5 text-sm font-medium text-neutral-700">
            <span>Choose university</span>
            <select
              value={editUniversityId}
              onChange={(event) => chooseUniversity(event.target.value)}
              required
              disabled={!universities.length}
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5"
            >
              {universities.map((university) => (
                <option key={university.id} value={university.id}>
                  {university.short_name} — {university.name}
                </option>
              ))}
            </select>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-sm font-medium text-neutral-700">
              <span>University name</span>
              <input
                value={editUniversityName}
                onChange={(event) => setEditUniversityName(event.target.value)}
                required
                minLength={2}
                maxLength={160}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2.5"
              />
            </label>
            <label className="space-y-1.5 text-sm font-medium text-neutral-700">
              <span>Short name</span>
              <input
                value={editUniversityShortName}
                onChange={(event) => setEditUniversityShortName(event.target.value)}
                required
                maxLength={32}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2.5"
              />
            </label>
            <label className="space-y-1.5 text-sm font-medium text-neutral-700">
              <span>Public URL slug</span>
              <input
                value={editUniversitySlug}
                onChange={(event) => setEditUniversitySlug(event.target.value)}
                required
                pattern="[a-z0-9-]+"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2.5"
              />
            </label>
            <label className="space-y-1.5 text-sm font-medium text-neutral-700">
              <span>City</span>
              <input
                value={editUniversityCity}
                onChange={(event) => setEditUniversityCity(event.target.value)}
                maxLength={80}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2.5"
              />
            </label>
            <label className="space-y-1.5 text-sm font-medium text-neutral-700">
              <span>State</span>
              <input
                value={editUniversityState}
                onChange={(event) => setEditUniversityState(event.target.value)}
                maxLength={80}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2.5"
              />
            </label>
            {isSuperAdmin && (
              <label className="space-y-1.5 text-sm font-medium text-neutral-700 sm:col-span-2">
                <span>Logo image URL (https://..., Superadmin only)</span>
                <input
                  type="url"
                  value={editUniversityLogo}
                  onChange={(event) => setEditUniversityLogo(event.target.value)}
                  maxLength={500}
                  placeholder="https://example.edu/logo.png"
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2.5"
                />
              </label>
            )}
          </div>
          <label className="mt-4 flex items-center gap-2 text-sm text-neutral-700">
            <input
              type="checkbox"
              checked={editUniversityActive}
              onChange={(event) => setEditUniversityActive(event.target.checked)}
              className="h-4 w-4 accent-emerald-700"
            />
            University is active and visible
          </label>
          <button
            type="submit"
            disabled={busy || !editUniversityId}
            className="mt-5 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            {busy ? 'Saving...' : 'Save university'}
          </button>
        </form>
      )}

      {task === 'edit-institute' && (
        <form
          onSubmit={(event) =>
            submit(
              event,
              'PATCH',
              {
                kind: 'institute',
                id: editInstituteId,
                name: editInstituteName,
                short_name: editInstituteShortName,
                slug: editInstituteSlug,
                city: editInstituteCity || null,
                is_active: editInstituteActive,
                ...(isSuperAdmin ? { logo_url: editInstituteLogo || null } : {}),
              },
              'College / institute settings saved.'
            )
          }
          className="rounded-2xl border border-neutral-200 bg-white p-6 sm:p-8"
        >
          <h3 className="mb-5 text-lg font-semibold text-neutral-900">
            Edit college / institute settings
          </h3>
          <label className="mb-4 block space-y-1.5 text-sm font-medium text-neutral-700">
            <span>Choose college / institute</span>
            <select
              value={editInstituteId}
              onChange={(event) => chooseInstitute(event.target.value)}
              required
              disabled={!institutes.length}
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5"
            >
              {institutes.map((institute) => (
                <option key={institute.id} value={institute.id}>
                  {institute.short_name} — {institute.name}
                  {institute.is_active ? '' : ' (inactive)'}
                </option>
              ))}
            </select>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-sm font-medium text-neutral-700">
              <span>College / institute name</span>
              <input
                value={editInstituteName}
                onChange={(event) => setEditInstituteName(event.target.value)}
                required
                minLength={2}
                maxLength={200}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2.5"
              />
            </label>
            <label className="space-y-1.5 text-sm font-medium text-neutral-700">
              <span>Short name</span>
              <input
                value={editInstituteShortName}
                onChange={(event) => setEditInstituteShortName(event.target.value)}
                required
                maxLength={32}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2.5"
              />
            </label>
            <label className="space-y-1.5 text-sm font-medium text-neutral-700">
              <span>Public URL slug</span>
              <input
                value={editInstituteSlug}
                onChange={(event) => setEditInstituteSlug(event.target.value)}
                required
                pattern="[a-z0-9-]+"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2.5"
              />
            </label>
            <label className="space-y-1.5 text-sm font-medium text-neutral-700">
              <span>City</span>
              <input
                value={editInstituteCity}
                onChange={(event) => setEditInstituteCity(event.target.value)}
                maxLength={80}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2.5"
              />
            </label>
            {isSuperAdmin && (
              <label className="space-y-1.5 text-sm font-medium text-neutral-700 sm:col-span-2">
                <span>Logo image URL (https://..., Superadmin only)</span>
                <input
                  type="url"
                  value={editInstituteLogo}
                  onChange={(event) => setEditInstituteLogo(event.target.value)}
                  maxLength={500}
                  placeholder="https://example.edu/college-logo.png"
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2.5"
                />
              </label>
            )}
          </div>
          <label className="mt-4 flex items-center gap-2 text-sm text-neutral-700">
            <input
              type="checkbox"
              checked={editInstituteActive}
              onChange={(event) => setEditInstituteActive(event.target.checked)}
              className="h-4 w-4 accent-emerald-700"
            />
            College / institute is active and visible
          </label>
          <button
            type="submit"
            disabled={busy || !editInstituteId}
            className="mt-5 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            {busy ? 'Saving...' : 'Save college / institute'}
          </button>
        </form>
      )}
    </section>
  );
}
