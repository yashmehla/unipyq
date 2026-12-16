'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileText,
  Flag,
  HelpCircle,
  Youtube,
} from 'lucide-react';
import type { Resource } from '@/types/database';

interface SubjectResourceListProps {
  subjectId: string;
  subjectCode: string;
  instituteShortName: string;
  resources: Resource[];
  hasFilters: boolean;
}

export function SubjectResourceList({
  subjectId,
  subjectCode,
  instituteShortName,
  resources,
  hasFilters,
}: SubjectResourceListProps) {
  const [signedIn, setSignedIn] = useState(false);
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([]);
  const [solvedIds, setSolvedIds] = useState<string[]>([]);
  const [unfinishedOnly, setUnfinishedOnly] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Missing resource request state
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [reqType, setReqType] = useState<'pyq' | 'note' | 'video_link'>('pyq');
  const [reqNote, setReqNote] = useState('');
  const [reqBusy, setReqBusy] = useState(false);
  const [reqFeedback, setReqFeedback] = useState<{
    message: string;
    isError: boolean;
  } | null>(null);

  useEffect(() => {
    const ids = resources.map((r) => r.id).join(',');
    let cancelled = false;
    fetch(`/api/student/state?ids=${encodeURIComponent(ids)}`, {
      credentials: 'same-origin',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          json: {
            signedIn?: boolean;
            bookmarkedIds?: string[];
            solvedIds?: string[];
          } | null
        ) => {
          if (cancelled || !json?.signedIn) return;
          setSignedIn(true);
          setBookmarkedIds(json.bookmarkedIds ?? []);
          setSolvedIds(json.solvedIds ?? []);
        }
      )
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [resources]);

  async function toggleBookmark(resourceId: string) {
    setBusyKey(`bm:${resourceId}`);
    try {
      const res = await fetch('/api/student/bookmarks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resource_id: resourceId }),
      });
      if (res.ok) {
        const json = (await res.json()) as { bookmarked?: boolean };
        setBookmarkedIds((prev) =>
          json.bookmarked
            ? [...new Set([...prev, resourceId])]
            : prev.filter((id) => id !== resourceId)
        );
      }
    } finally {
      setBusyKey(null);
    }
  }

  async function toggleSolved(resourceId: string) {
    setBusyKey(`sv:${resourceId}`);
    try {
      const res = await fetch('/api/student/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resource_id: resourceId }),
      });
      if (res.ok) {
        const json = (await res.json()) as { solved?: boolean };
        setSolvedIds((prev) =>
          json.solved
            ? [...new Set([...prev, resourceId])]
            : prev.filter((id) => id !== resourceId)
        );
      }
    } finally {
      setBusyKey(null);
    }
  }

  async function submitRequest(e: React.FormEvent) {
    e.preventDefault();
    setReqBusy(true);
    setReqFeedback(null);
    try {
      const res = await fetch('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject_offering_id: subjectId,
          subject_code: subjectCode,
          resource_type: reqType,
          note: reqNote.trim(),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setReqFeedback({
          message: json.error ?? 'Could not submit request.',
          isError: true,
        });
      } else {
        setReqFeedback({
          message: 'Request sent to your semester CRs and moderators.',
          isError: false,
        });
        setReqNote('');
      }
    } catch {
      setReqFeedback({
        message: 'Network error while sending request.',
        isError: true,
      });
    } finally {
      setReqBusy(false);
    }
  }

  const visibleResources = unfinishedOnly
    ? resources.filter((r) => !solvedIds.includes(r.id))
    : resources;

  const pyqs = visibleResources.filter((r) => r.resource_type === 'pyq');
  const notes = visibleResources.filter((r) => r.resource_type === 'note');
  const videos = visibleResources.filter((r) => r.resource_type === 'video_link');

  function renderQuickActions(r: Resource) {
    const isBm = bookmarkedIds.includes(r.id);
    const isSv = solvedIds.includes(r.id);
    return (
      <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
        {signedIn && (
          <>
            <button
              type="button"
              disabled={busyKey === `bm:${r.id}`}
              onClick={() => toggleBookmark(r.id)}
              aria-label={isBm ? 'Remove bookmark' : 'Bookmark'}
              title={isBm ? 'Bookmarked (click to remove)' : 'Bookmark'}
              className={`rounded-lg border p-1.5 transition ${
                isBm
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                  : 'border-neutral-200 text-neutral-500 hover:bg-neutral-50'
              }`}
            >
              <Bookmark className={`h-3.5 w-3.5 ${isBm ? 'fill-emerald-600' : ''}`} />
            </button>
            <button
              type="button"
              disabled={busyKey === `sv:${r.id}`}
              onClick={() => toggleSolved(r.id)}
              aria-label={isSv ? 'Marked solved' : 'Mark as solved'}
              title={isSv ? 'Solved' : 'Mark as solved'}
              className={`rounded-lg border p-1.5 transition ${
                isSv
                  ? 'border-green-600 bg-green-600 text-white'
                  : 'border-neutral-200 text-neutral-500 hover:bg-neutral-50'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
            </button>
          </>
        )}
        <Link
          href={`/test/resources/${r.id}`}
          className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
        >
          {r.resource_type === 'video_link' ? 'Watch' : 'Open'}
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
        {r.resource_type === 'pyq' && (
          <Link
            href={`/test/resources/${r.id}#report`}
            title="Report this resource"
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-red-600"
          >
            <Flag className="h-4 w-4" />
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-8">
      {signedIn && resources.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-xs">
          <span className="text-neutral-600">
            Solved in this subject:{' '}
            <strong className="text-neutral-900">
              {resources.filter((r) => solvedIds.includes(r.id)).length}/{resources.length}
            </strong>
          </span>
          <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-neutral-800">
            <input
              type="checkbox"
              checked={unfinishedOnly}
              onChange={(e) => setUnfinishedOnly(e.target.checked)}
              className="h-4 w-4 accent-emerald-600"
            />
            Show unfinished only
          </label>
        </div>
      )}

      {visibleResources.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 p-10 text-center text-sm text-neutral-500">
          {unfinishedOnly
            ? `You have marked all listed resources for ${subjectCode} as solved!`
            : hasFilters
              ? `No approved resources for ${subjectCode} match your filters yet.`
              : `No approved resources for ${subjectCode} yet.`}
        </div>
      ) : (
        <div className="space-y-8">
          {pyqs.length > 0 && (
            <section>
              <h2 className="flex items-center gap-2 text-lg font-semibold text-neutral-900">
                <FileText className="h-5 w-5 text-emerald-600" />
                Previous Year Question Papers ({pyqs.length})
              </h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {pyqs.map((r) => (
                  <div
                    key={r.id}
                    className="flex min-w-0 flex-col gap-2.5 rounded-xl border border-neutral-200 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-4"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/test/resources/${r.id}`}
                        className="block truncate font-medium text-neutral-900 hover:text-emerald-700"
                      >
                        {r.title}
                      </Link>
                      <p className="mt-1 text-xs text-neutral-500">
                        {r.pyq_exam_type?.replace('_', '-').toUpperCase()} &middot;{' '}
                        {r.scope === 'university' ? 'University-wide' : instituteShortName}{' '}
                        {r.session_label ? `· ${r.session_label}` : ''}{' '}
                        {r.exam_year ? `(${r.exam_year})` : ''}
                      </p>
                    </div>
                    {renderQuickActions(r)}
                  </div>
                ))}
              </div>
            </section>
          )}

          {notes.length > 0 && (
            <section>
              <h2 className="flex items-center gap-2 text-lg font-semibold text-neutral-900">
                <BookOpen className="h-5 w-5 text-emerald-600" />
                Notes &amp; Study Material ({notes.length})
              </h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {notes.map((r) => (
                  <div
                    key={r.id}
                    className="flex min-w-0 flex-col gap-2.5 rounded-xl border border-neutral-200 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-4"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/test/resources/${r.id}`}
                        className="block truncate font-medium text-neutral-900 hover:text-emerald-700"
                      >
                        {r.title}
                      </Link>
                      <p className="mt-1 text-xs text-neutral-500">
                        {r.contributor_name
                          ? `By ${r.contributor_name}`
                          : 'Student contribution'}
                        {r.class_or_teacher_source
                          ? ` · ${r.class_or_teacher_source}`
                          : ''}
                      </p>
                    </div>
                    {renderQuickActions(r)}
                  </div>
                ))}
              </div>
            </section>
          )}

          {videos.length > 0 && (
            <section>
              <h2 className="flex items-center gap-2 text-lg font-semibold text-neutral-900">
                <Youtube className="h-5 w-5 text-emerald-600" />
                Curated Video Lectures ({videos.length})
              </h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {videos.map((r) => (
                  <div
                    key={r.id}
                    className="flex min-w-0 flex-col gap-2.5 rounded-xl border border-neutral-200 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-4"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/test/resources/${r.id}`}
                        className="block truncate font-medium text-neutral-900 hover:text-emerald-700"
                      >
                        {r.title}
                      </Link>
                      {r.youtube_channel && (
                        <p className="mt-1 text-xs text-neutral-500">
                          {r.youtube_channel}
                        </p>
                      )}
                    </div>
                    {renderQuickActions(r)}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Request Missing Paper / Notes */}
      <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-medium text-neutral-700">
            <HelpCircle className="h-4 w-4 text-emerald-600" />
            Missing a specific year&apos;s PYQ or unit notes for {subjectCode}?
          </div>
          {signedIn ? (
            <button
              type="button"
              onClick={() => setShowRequestForm((prev) => !prev)}
              className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 hover:bg-neutral-100"
            >
              {showRequestForm ? 'Close' : 'Request Material'}
            </button>
          ) : (
            <Link
              href="/test/login"
              className="text-xs font-medium text-emerald-700 underline"
            >
              Sign in to request
            </Link>
          )}
        </div>

        {showRequestForm && signedIn && (
          <form onSubmit={submitRequest} className="mt-3 flex flex-col gap-2 sm:flex-row">
            <select
              value={reqType}
              onChange={(e) => setReqType(e.target.value as typeof reqType)}
              className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs"
            >
              <option value="pyq">PYQ</option>
              <option value="note">Notes</option>
              <option value="video_link">Video Link</option>
            </select>
            <input
              type="text"
              required
              minLength={4}
              maxLength={300}
              value={reqNote}
              onChange={(e) => setReqNote(e.target.value)}
              placeholder="e.g. Dec 2024 End-Sem paper or Unit 3 notes"
              className="flex-1 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs"
            />
            <button
              type="submit"
              disabled={reqBusy}
              className="rounded-lg bg-emerald-700 px-4 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {reqBusy ? 'Sending...' : 'Send Request'}
            </button>
          </form>
        )}

        {reqFeedback && (
          <p
            role="status"
            className={`mt-2 rounded-lg border px-3 py-1.5 text-xs ${
              reqFeedback.isError
                ? 'border-red-200 bg-red-50 text-red-800'
                : 'border-green-200 bg-green-50 text-green-800'
            }`}
          >
            {reqFeedback.message}
          </p>
        )}
      </div>
    </div>
  );
}
