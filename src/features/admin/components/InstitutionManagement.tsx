'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, GraduationCap, Pencil, Plus, X } from 'lucide-react';
import type { Institute, University } from '@/types/database';

type DirectoryTab = 'universities' | 'institutes';
type FormMode = 'create' | 'edit';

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

function isPreviewableLogo(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    return new URL(trimmed).protocol === 'https:';
  } catch {
    return false;
  }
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

  const [tab, setTab] = useState<DirectoryTab>(
    isSuperAdmin ? 'universities' : 'institutes'
  );
  const [formMode, setFormMode] = useState<FormMode>(
    isSuperAdmin
      ? universities.length > 0
        ? 'edit'
        : 'create'
      : 'edit'
  );
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    message: string;
    isError: boolean;
  } | null>(null);

  // Add University
  const [newUnivName, setNewUnivName] = useState('');
  const [newUnivShort, setNewUnivShort] = useState('');
  const [newUnivSlug, setNewUnivSlug] = useState('');
  const [newUnivCity, setNewUnivCity] = useState('');
  const [newUnivState, setNewUnivState] = useState('');
  const [newUnivLogo, setNewUnivLogo] = useState('');

  // Edit University
  const [editUnivId, setEditUnivId] = useState(firstUniversity?.id ?? '');
  const [editUnivName, setEditUnivName] = useState(firstUniversity?.name ?? '');
  const [editUnivShort, setEditUnivShort] = useState(firstUniversity?.short_name ?? '');
  const [editUnivSlug, setEditUnivSlug] = useState(firstUniversity?.slug ?? '');
  const [editUnivCity, setEditUnivCity] = useState(firstUniversity?.city ?? '');
  const [editUnivState, setEditUnivState] = useState(firstUniversity?.state ?? '');
  const [editUnivLogo, setEditUnivLogo] = useState(
    firstUniversity?.id ? institutionLogos[firstUniversity.id] ?? '' : ''
  );
  const [editUnivActive, setEditUnivActive] = useState(firstUniversity?.is_active ?? true);

  // Add Institute
  const [newInstUnivId, setNewInstUnivId] = useState(firstUniversity?.id ?? '');
  const [newInstName, setNewInstName] = useState('');
  const [newInstShort, setNewInstShort] = useState('');
  const [newInstSlug, setNewInstSlug] = useState('');
  const [newInstCity, setNewInstCity] = useState('');
  const [newInstLogo, setNewInstLogo] = useState('');

  // Edit Institute
  const [editInstId, setEditInstId] = useState(firstInstitute?.id ?? '');
  const [editInstName, setEditInstName] = useState(firstInstitute?.name ?? '');
  const [editInstShort, setEditInstShort] = useState(firstInstitute?.short_name ?? '');
  const [editInstSlug, setEditInstSlug] = useState(firstInstitute?.slug ?? '');
  const [editInstCity, setEditInstCity] = useState(firstInstitute?.city ?? '');
  const [editInstLogo, setEditInstLogo] = useState(
    firstInstitute?.id ? institutionLogos[firstInstitute.id] ?? '' : ''
  );
  const [editInstActive, setEditInstActive] = useState(firstInstitute?.is_active ?? true);

  function selectUniversityForEdit(u: University) {
    setEditUnivId(u.id);
    setEditUnivName(u.name);
    setEditUnivShort(u.short_name);
    setEditUnivSlug(u.slug);
    setEditUnivCity(u.city ?? '');
    setEditUnivState(u.state ?? '');
    setEditUnivLogo(institutionLogos[u.id] ?? '');
    setEditUnivActive(u.is_active);
    setTab('universities');
    setFormMode('edit');
    setFeedback(null);
  }

  function selectInstituteForEdit(i: Institute) {
    setEditInstId(i.id);
    setEditInstName(i.name);
    setEditInstShort(i.short_name);
    setEditInstSlug(i.slug);
    setEditInstCity(i.city ?? '');
    setEditInstLogo(institutionLogos[i.id] ?? '');
    setEditInstActive(i.is_active);
    setTab('institutes');
    setFormMode('edit');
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
          message: result.error ?? 'Could not save changes.',
          isError: true,
        });
        return;
      }

      if (method === 'POST' && payload.kind === 'university' && result.id) {
        setEditUnivId(result.id);
        setEditUnivName(newUnivName);
        setEditUnivShort(newUnivShort);
        setEditUnivSlug(newUnivSlug);
        setEditUnivCity(newUnivCity);
        setEditUnivState(newUnivState);
        setEditUnivLogo(newUnivLogo);
        setEditUnivActive(true);
        setNewInstUnivId(result.id);
        setNewUnivName('');
        setNewUnivShort('');
        setNewUnivSlug('');
        setNewUnivCity('');
        setNewUnivState('');
        setNewUnivLogo('');
        setFormMode('edit');
      } else if (method === 'POST' && payload.kind === 'institute' && result.id) {
        setEditInstId(result.id);
        setEditInstName(newInstName);
        setEditInstShort(newInstShort);
        setEditInstSlug(newInstSlug);
        setEditInstCity(newInstCity);
        setEditInstLogo(newInstLogo);
        setEditInstActive(true);
        setNewInstName('');
        setNewInstShort('');
        setNewInstSlug('');
        setNewInstCity('');
        setNewInstLogo('');
        setFormMode('edit');
      }

      setFeedback({ message: successMessage, isError: false });
      router.refresh();
    } catch {
      setFeedback({
        message: 'Network error while saving changes.',
        isError: true,
      });
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    'h-9 w-full rounded-lg border border-neutral-300 bg-white px-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600';
  const labelClass = 'block text-xs font-medium text-neutral-700';

  return (
    <section className="space-y-5">
      {/* Flat header + underlined tab switcher */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-neutral-200 pb-3">
        <div>
          <h2 className="text-lg font-semibold text-neutral-900">
            {isSuperAdmin ? 'Institutions' : 'Institute Profile'}
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500">
            {isSuperAdmin
              ? 'Select a row below to edit, or add a new university or college.'
              : 'Update your institute name, location, URL slug, and visibility.'}
          </p>
        </div>

        {isSuperAdmin && (
          <div className="flex items-center gap-1 rounded-lg bg-neutral-100 p-1">
            <button
              type="button"
              onClick={() => {
                setTab('universities');
                setFeedback(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                tab === 'universities'
                  ? 'bg-white text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-white'
                  : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              Universities ({universities.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('institutes');
                setFeedback(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                tab === 'institutes'
                  ? 'bg-white text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-white'
                  : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white'
              }`}
            >
              <GraduationCap className="h-3.5 w-3.5" />
              Colleges ({institutes.length})
            </button>
          </div>
        )}
      </div>

      {feedback && (
        <div
          role={feedback.isError ? 'alert' : 'status'}
          className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
            feedback.isError
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-green-200 bg-green-50 text-green-800'
          }`}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss message"
            className="opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* UNIVERSITIES TAB */}
      {isSuperAdmin && tab === 'universities' && (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          {/* Existing directory list */}
          <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
            <div className="flex items-center justify-between border-b border-neutral-200 bg-neutral-50 px-4 py-2.5">
              <span className="text-xs font-semibold text-neutral-700">
                Existing Universities
              </span>
              <button
                type="button"
                onClick={() => {
                  setFormMode('create');
                  setFeedback(null);
                }}
                className="inline-flex items-center gap-1 rounded-md bg-neutral-900 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-neutral-800 dark:bg-emerald-600"
              >
                <Plus className="h-3 w-3" />
                New
              </button>
            </div>
            {universities.length === 0 ? (
              <p className="p-6 text-center text-xs text-neutral-500">
                No universities yet. Create your first one using the form.
              </p>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {universities.map((u) => {
                  const selected = formMode === 'edit' && editUnivId === u.id;
                  const logo = institutionLogos[u.id];
                  return (
                    <li key={u.id}>
                      <button
                        type="button"
                        onClick={() => selectUniversityForEdit(u)}
                        className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition ${
                          selected
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/50'
                            : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/60'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          {logo ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={logo}
                              alt={`${u.short_name} logo`}
                              className="h-8 w-auto max-w-[4.5rem] shrink-0 object-contain"
                            />
                          ) : (
                            <Building2 className="h-4 w-4 shrink-0 text-neutral-400" />
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-neutral-900 dark:text-neutral-100">
                              {u.short_name}{' '}
                              <span className="font-normal text-neutral-500 dark:text-neutral-300">
                                {u.name}
                              </span>
                            </p>
                            <p className="truncate font-mono text-[11px] text-neutral-500 dark:text-neutral-400">
                              /{u.slug}
                              {u.city ? ` · ${u.city}` : ''}
                              {!u.is_active ? ' · inactive' : ''}
                            </p>
                          </div>
                        </div>
                        <Pencil className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Add / Edit University Form */}
          <form
            onSubmit={(event) => {
              if (formMode === 'create') {
                return submit(
                  event,
                  'POST',
                  {
                    kind: 'university',
                    name: newUnivName,
                    short_name: newUnivShort,
                    slug: newUnivSlug,
                    city: newUnivCity || undefined,
                    state: newUnivState || undefined,
                    logo_url: newUnivLogo || null,
                  },
                  'University created.'
                );
              }
              return submit(
                event,
                'PATCH',
                {
                  kind: 'university',
                  id: editUnivId,
                  name: editUnivName,
                  short_name: editUnivShort,
                  slug: editUnivSlug,
                  city: editUnivCity || null,
                  state: editUnivState || null,
                  is_active: editUnivActive,
                  logo_url: editUnivLogo || null,
                },
                'University saved.'
              );
            }}
            className="rounded-xl border border-neutral-200 bg-white"
          >
            <div className="border-b border-neutral-200 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-neutral-900">
                {formMode === 'create' ? 'Add University' : `Edit ${editUnivShort || 'University'}`}
              </h3>
            </div>

            <div className="space-y-4 p-5">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1 sm:col-span-2">
                  <label className={labelClass}>Full Name *</label>
                  <input
                    required
                    minLength={2}
                    maxLength={160}
                    placeholder="e.g. Kurukshetra University"
                    value={formMode === 'create' ? newUnivName : editUnivName}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (formMode === 'create') {
                        setNewUnivName(val);
                        setNewUnivSlug(slugFromName(val));
                      } else {
                        setEditUnivName(val);
                      }
                    }}
                    className={inputClass}
                  />
                </div>
                <div className="space-y-1">
                  <label className={labelClass}>Short Name *</label>
                  <input
                    required
                    maxLength={32}
                    placeholder="e.g. KUK"
                    value={formMode === 'create' ? newUnivShort : editUnivShort}
                    onChange={(e) =>
                      formMode === 'create'
                        ? setNewUnivShort(e.target.value)
                        : setEditUnivShort(e.target.value)
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className={labelClass}>Public URL Slug *</label>
                <input
                  required
                  pattern="[a-z0-9-]+"
                  placeholder="kurukshetra-university"
                  value={formMode === 'create' ? newUnivSlug : editUnivSlug}
                  onChange={(e) =>
                    formMode === 'create'
                      ? setNewUnivSlug(e.target.value)
                      : setEditUnivSlug(e.target.value)
                  }
                  className={`${inputClass} font-mono text-xs`}
                />
                <p className="text-[11px] text-neutral-400">
                  /browse/{(formMode === 'create' ? newUnivSlug : editUnivSlug) || 'slug'}
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className={labelClass}>City</label>
                  <input
                    maxLength={80}
                    value={formMode === 'create' ? newUnivCity : editUnivCity}
                    onChange={(e) =>
                      formMode === 'create'
                        ? setNewUnivCity(e.target.value)
                        : setEditUnivCity(e.target.value)
                    }
                    className={inputClass}
                  />
                </div>
                <div className="space-y-1">
                  <label className={labelClass}>State</label>
                  <input
                    maxLength={80}
                    value={formMode === 'create' ? newUnivState : editUnivState}
                    onChange={(e) =>
                      formMode === 'create'
                        ? setNewUnivState(e.target.value)
                        : setEditUnivState(e.target.value)
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="space-y-1.5 border-t border-neutral-100 pt-4">
                <label className={labelClass}>Logo Image URL (https://..., optional)</label>
                <div className="flex items-center gap-3">
                  <input
                    type="url"
                    maxLength={500}
                    placeholder="https://example.edu/logo.png"
                    value={formMode === 'create' ? newUnivLogo : editUnivLogo}
                    onChange={(e) =>
                      formMode === 'create'
                        ? setNewUnivLogo(e.target.value)
                        : setEditUnivLogo(e.target.value)
                    }
                    className={inputClass}
                  />
                  {isPreviewableLogo(formMode === 'create' ? newUnivLogo : editUnivLogo) && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={formMode === 'create' ? newUnivLogo : editUnivLogo}
                      alt="Logo preview"
                      className="h-9 w-auto max-w-[5.5rem] shrink-0 object-contain"
                    />
                  )}
                </div>
              </div>

              {formMode === 'edit' && (
                <label className="flex items-center gap-2 text-xs text-neutral-700">
                  <input
                    type="checkbox"
                    checked={editUnivActive}
                    onChange={(e) => setEditUnivActive(e.target.checked)}
                    className="h-4 w-4 accent-emerald-600"
                  />
                  Visible in public catalogue
                </label>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-neutral-100 bg-neutral-50/70 px-5 py-3">
              {formMode === 'create' && universities.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFormMode('edit')}
                  className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={busy || (formMode === 'edit' && !editUnivId)}
                className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {busy
                  ? 'Saving...'
                  : formMode === 'create'
                    ? 'Create University'
                    : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* INSTITUTES TAB */}
      {(!isSuperAdmin || tab === 'institutes') && (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          {/* Existing colleges directory */}
          <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
            <div className="flex items-center justify-between border-b border-neutral-200 bg-neutral-50 px-4 py-2.5">
              <span className="text-xs font-semibold text-neutral-700">
                {isSuperAdmin ? 'Existing Colleges / Institutes' : 'Your Institute'}
              </span>
              {isSuperAdmin && (
                <button
                  type="button"
                  disabled={universities.length === 0}
                  onClick={() => {
                    setFormMode('create');
                    setFeedback(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-md bg-neutral-900 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-neutral-800 disabled:opacity-50 dark:bg-emerald-600"
                >
                  <Plus className="h-3 w-3" />
                  New
                </button>
              )}
            </div>
            {institutes.length === 0 ? (
              <p className="p-6 text-center text-xs text-neutral-500">
                No colleges added yet.
              </p>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {institutes.map((inst) => {
                  const selected = formMode === 'edit' && editInstId === inst.id;
                  const univ = universities.find((u) => u.id === inst.university_id);
                  const logo = institutionLogos[inst.id];
                  return (
                    <li key={inst.id}>
                      <button
                        type="button"
                        onClick={() => selectInstituteForEdit(inst)}
                        className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition ${
                          selected
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/50'
                            : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/60'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          {logo ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={logo}
                              alt={`${inst.short_name} logo`}
                              className="h-8 w-auto max-w-[4.5rem] shrink-0 object-contain"
                            />
                          ) : (
                            <GraduationCap className="h-4 w-4 shrink-0 text-neutral-400" />
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-neutral-900 dark:text-neutral-100">
                              {inst.short_name}{' '}
                              <span className="font-normal text-neutral-500 dark:text-neutral-300">
                                {inst.name}
                              </span>
                            </p>
                            <p className="truncate font-mono text-[11px] text-neutral-500 dark:text-neutral-400">
                              {univ ? `${univ.short_name} · ` : ''}/{inst.slug}
                              {inst.city ? ` · ${inst.city}` : ''}
                              {!inst.is_active ? ' · inactive' : ''}
                            </p>
                          </div>
                        </div>
                        <Pencil className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Add / Edit Institute Form */}
          <form
            onSubmit={(event) => {
              if (isSuperAdmin && formMode === 'create') {
                return submit(
                  event,
                  'POST',
                  {
                    kind: 'institute',
                    university_id: newInstUnivId,
                    name: newInstName,
                    short_name: newInstShort,
                    slug: newInstSlug,
                    city: newInstCity || undefined,
                    logo_url: newInstLogo || null,
                  },
                  'College / institute created.'
                );
              }
              return submit(
                event,
                'PATCH',
                {
                  kind: 'institute',
                  id: editInstId,
                  name: editInstName,
                  short_name: editInstShort,
                  slug: editInstSlug,
                  city: editInstCity || null,
                  is_active: editInstActive,
                  ...(isSuperAdmin ? { logo_url: editInstLogo || null } : {}),
                },
                'Institute saved.'
              );
            }}
            className="rounded-xl border border-neutral-200 bg-white"
          >
            <div className="border-b border-neutral-200 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-neutral-900">
                {isSuperAdmin && formMode === 'create'
                  ? 'Add College / Institute'
                  : `Edit ${editInstShort || 'Institute'}`}
              </h3>
            </div>

            <div className="space-y-4 p-5">
              {isSuperAdmin && formMode === 'create' && (
                <div className="space-y-1">
                  <label className={labelClass}>Parent University *</label>
                  <select
                    required
                    value={newInstUnivId}
                    onChange={(e) => setNewInstUnivId(e.target.value)}
                    className={inputClass}
                  >
                    {universities.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.short_name} - {u.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1 sm:col-span-2">
                  <label className={labelClass}>Full Name *</label>
                  <input
                    required
                    minLength={2}
                    maxLength={200}
                    placeholder="e.g. Seth Jai Parkash Mukand Lal Institute..."
                    value={isSuperAdmin && formMode === 'create' ? newInstName : editInstName}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (isSuperAdmin && formMode === 'create') {
                        setNewInstName(val);
                        setNewInstSlug(slugFromName(val));
                      } else {
                        setEditInstName(val);
                      }
                    }}
                    className={inputClass}
                  />
                </div>
                <div className="space-y-1">
                  <label className={labelClass}>Short Name *</label>
                  <input
                    required
                    maxLength={32}
                    placeholder="e.g. JMIT"
                    value={isSuperAdmin && formMode === 'create' ? newInstShort : editInstShort}
                    onChange={(e) =>
                      isSuperAdmin && formMode === 'create'
                        ? setNewInstShort(e.target.value)
                        : setEditInstShort(e.target.value)
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className={labelClass}>Public URL Slug *</label>
                  <input
                    required
                    pattern="[a-z0-9-]+"
                    placeholder="jmit"
                    value={isSuperAdmin && formMode === 'create' ? newInstSlug : editInstSlug}
                    onChange={(e) =>
                      isSuperAdmin && formMode === 'create'
                        ? setNewInstSlug(e.target.value)
                        : setEditInstSlug(e.target.value)
                    }
                    className={`${inputClass} font-mono text-xs`}
                  />
                </div>
                <div className="space-y-1">
                  <label className={labelClass}>City</label>
                  <input
                    maxLength={80}
                    value={isSuperAdmin && formMode === 'create' ? newInstCity : editInstCity}
                    onChange={(e) =>
                      isSuperAdmin && formMode === 'create'
                        ? setNewInstCity(e.target.value)
                        : setEditInstCity(e.target.value)
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              {isSuperAdmin && (
                <div className="space-y-1.5 border-t border-neutral-100 pt-4">
                  <label className={labelClass}>
                    Logo Image URL (https://..., Superadmin only)
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="url"
                      maxLength={500}
                      placeholder="https://example.edu/college-logo.png"
                      value={formMode === 'create' ? newInstLogo : editInstLogo}
                      onChange={(e) =>
                        formMode === 'create'
                          ? setNewInstLogo(e.target.value)
                          : setEditInstLogo(e.target.value)
                      }
                      className={inputClass}
                    />
                    {isPreviewableLogo(formMode === 'create' ? newInstLogo : editInstLogo) && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={formMode === 'create' ? newInstLogo : editInstLogo}
                        alt="Logo preview"
                        className="h-9 w-auto max-w-[5.5rem] shrink-0 object-contain"
                      />
                    )}
                  </div>
                </div>
              )}

              {(!isSuperAdmin || formMode === 'edit') && (
                <label className="flex items-center gap-2 text-xs text-neutral-700">
                  <input
                    type="checkbox"
                    checked={editInstActive}
                    onChange={(e) => setEditInstActive(e.target.checked)}
                    className="h-4 w-4 accent-emerald-600"
                  />
                  Visible in public catalogue
                </label>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-neutral-100 bg-neutral-50/70 px-5 py-3">
              {isSuperAdmin && formMode === 'create' && institutes.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFormMode('edit')}
                  className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={
                  busy ||
                  (isSuperAdmin && formMode === 'create' && universities.length === 0) ||
                  (!(isSuperAdmin && formMode === 'create') && !editInstId)
                }
                className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {busy
                  ? 'Saving...'
                  : isSuperAdmin && formMode === 'create'
                    ? 'Create College'
                    : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
