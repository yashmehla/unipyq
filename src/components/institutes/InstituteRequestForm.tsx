'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { University } from '@/types/database';

interface InstituteRequestFormProps {
  universities: Pick<University, 'id' | 'name' | 'short_name'>[];
}

export function InstituteRequestForm({
  universities,
}: InstituteRequestFormProps) {
  const [universityId, setUniversityId] = useState(universities[0]?.id ?? '');
  const [universityName, setUniversityName] = useState('');
  const [instituteName, setInstituteName] = useState('');
  const [shortName, setShortName] = useState('');
  const [city, setCity] = useState('');
  const [requesterName, setRequesterName] = useState('');
  const [requesterEmail, setRequesterEmail] = useState('');
  const [designation, setDesignation] = useState<
    'cr' | 'student_lead' | 'faculty' | 'admin' | 'other'
  >('cr');
  const [notes, setNotes] = useState('');
  const [website, setWebsite] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/institutes/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          university_id: universityId === 'other' ? '' : universityId,
          university_name: universityId === 'other' ? universityName : '',
          institute_name: instituteName,
          short_name: shortName,
          city,
          requester_name: requesterName,
          requester_email: requesterEmail,
          designation,
          notes,
          website,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? 'Could not submit request.');
      } else {
        setSubmitted(true);
      }
    } catch {
      setError('Network error while submitting request.');
    } finally {
      setBusy(false);
    }
  }

  if (submitted) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-sm text-emerald-900">
        <h2 className="text-base font-semibold">Request received</h2>
        <p className="mt-1 text-xs leading-relaxed">
          Thank you! Our team will review your institute details and reach out to{' '}
          <strong>{requesterEmail}</strong> once it is added.
        </p>
        <Link
          href="/test/browse"
          className="mt-4 inline-block rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
        >
          Back to Browse
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-xl border border-neutral-200 bg-white p-5 sm:p-6"
    >
      <div className="hidden" aria-hidden="true">
        <input
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-neutral-700">
          Affiliated University
        </label>
        <select
          value={universityId}
          onChange={(e) => setUniversityId(e.target.value)}
          className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
        >
          {universities.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name} ({u.short_name})
            </option>
          ))}
          <option value="other">Other / Not listed yet</option>
        </select>
      </div>

      {universityId === 'other' && (
        <div>
          <label className="block text-xs font-medium text-neutral-700">
            University Name
          </label>
          <input
            type="text"
            required
            value={universityName}
            onChange={(e) => setUniversityName(e.target.value)}
            placeholder="e.g. Kurukshetra University"
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-neutral-700">
            Institute / College Full Name
          </label>
          <input
            type="text"
            required
            value={instituteName}
            onChange={(e) => setInstituteName(e.target.value)}
            placeholder="e.g. Seth Jai Parkash Mukand Lal Institute..."
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-neutral-700">
            Short Name
          </label>
          <input
            type="text"
            required
            value={shortName}
            onChange={(e) => setShortName(e.target.value)}
            placeholder="e.g. JMIT"
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium text-neutral-700">
            City
          </label>
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="e.g. Radaur"
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-neutral-700">
            Your Role
          </label>
          <select
            value={designation}
            onChange={(e) => setDesignation(e.target.value as typeof designation)}
            className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
          >
            <option value="cr">Class Representative (CR)</option>
            <option value="student_lead">Student Lead</option>
            <option value="faculty">Faculty / Coordinator</option>
            <option value="admin">Institute Staff / Admin</option>
            <option value="other">Student / Other</option>
          </select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium text-neutral-700">
            Your Full Name
          </label>
          <input
            type="text"
            required
            value={requesterName}
            onChange={(e) => setRequesterName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-neutral-700">
            Contact Email
          </label>
          <input
            type="email"
            required
            value={requesterEmail}
            onChange={(e) => setRequesterEmail(e.target.value)}
            placeholder="you@college.edu.in"
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-neutral-700">
          Programmes / Notes (optional)
        </label>
        <textarea
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Mention programmes (B.Tech CSE, BCA, etc.) or if you'd like to volunteer as CR."
          className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
        />
      </div>

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50 sm:w-auto"
      >
        {busy ? 'Submitting...' : 'Submit Onboarding Request'}
      </button>
    </form>
  );
}
