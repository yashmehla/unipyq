'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  HelpCircle,
  Pin,
  Search,
  Trash2,
} from 'lucide-react';
import type { Resource, SubjectOffering } from '@/types/database';

export interface DashboardSubjectCard {
  offering: SubjectOffering;
  href: string;
  totalStudyItems: number;
  solvedStudyItems: number;
}

interface StudentDashboardTabsProps {
  semesterNumber: number | null;
  subjects: DashboardSubjectCard[];
  recentFeed: Resource[];
  initialBookmarks: Resource[];
  solvedResources: Resource[];
  browseSemesterHref: string | null;
}

interface StudentRequestRow {
  id: string;
  subject_code: string;
  resource_type: string;
  note: string;
  created_at: string;
  fulfilled: boolean;
}

type DashTab = 'subjects' | 'feed' | 'bookmarks' | 'solved' | 'requests';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function StudentDashboardTabs({
  semesterNumber,
  subjects,
  recentFeed,
  initialBookmarks,
  solvedResources,
  browseSemesterHref,
}: StudentDashboardTabsProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<DashTab>(
    subjects.length > 0 ? 'subjects' : 'bookmarks'
  );
  const [bookmarks, setBookmarks] = useState<Resource[]>(initialBookmarks);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [recentReads, setRecentReads] = useState<
    { id: string; title: string; subjectCode?: string; page: number; numPages: number }[]
  >([]);
  const [bookmarkNotes, setBookmarkNotes] = useState<Record<string, string>>({});
  const [pinnedSubjectIds, setPinnedSubjectIds] = useState<string[]>([]);
  const [examTarget, setExamTarget] = useState<{ label: string; date: string } | null>(
    null
  );
  const [editingExam, setEditingExam] = useState(false);
  const [examLabelInput, setExamLabelInput] = useState('End-Sem Exams');
  const [examDateInput, setExamDateInput] = useState('');
  const [requests, setRequests] = useState<StudentRequestRow[]>([]);
  const [requestsLoaded, setRequestsLoaded] = useState(false);

  useEffect(() => {
    try {
      const readsRaw = window.localStorage.getItem('unipyq_recent_reads');
      if (readsRaw) {
        setRecentReads(
          (
            JSON.parse(readsRaw) as {
              id: string;
              title: string;
              subjectCode?: string;
              page: number;
              numPages: number;
            }[]
          ).slice(0, 4)
        );
      }
      const notesRaw = window.localStorage.getItem('unipyq_bookmark_notes');
      if (notesRaw) {
        setBookmarkNotes(JSON.parse(notesRaw) as Record<string, string>);
      }
      const pinnedRaw = window.localStorage.getItem('unipyq_pinned_subjects');
      if (pinnedRaw) {
        setPinnedSubjectIds(JSON.parse(pinnedRaw) as string[]);
      }
      const examRaw = window.localStorage.getItem('unipyq_exam_target');
      if (examRaw) {
        const parsed = JSON.parse(examRaw) as { label: string; date: string };
        if (parsed.date) {
          setExamTarget(parsed);
          setExamLabelInput(parsed.label);
          setExamDateInput(parsed.date);
        }
      }
    } catch {
      // Ignore storage errors
    }

    fetch('/api/requests', { credentials: 'same-origin' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { requests?: StudentRequestRow[] } | null) => {
        if (json?.requests) {
          setRequests(json.requests);
          setRequestsLoaded(true);
        }
      })
      .catch(() => {});
  }, []);

  function updateBookmarkNote(resourceId: string, note: string) {
    setBookmarkNotes((prev) => {
      const next = { ...prev, [resourceId]: note };
      try {
        window.localStorage.setItem('unipyq_bookmark_notes', JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  function togglePinSubject(subjectId: string) {
    setPinnedSubjectIds((prev) => {
      const next = prev.includes(subjectId)
        ? prev.filter((id) => id !== subjectId)
        : [subjectId, ...prev];
      try {
        window.localStorage.setItem('unipyq_pinned_subjects', JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  function saveExamTarget(e: React.FormEvent) {
    e.preventDefault();
    if (!examDateInput) return;
    const next = {
      label: examLabelInput.trim() || 'Exams',
      date: examDateInput,
    };
    setExamTarget(next);
    setEditingExam(false);
    try {
      window.localStorage.setItem('unipyq_exam_target', JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }

  function clearExamTarget() {
    setExamTarget(null);
    setEditingExam(false);
    try {
      window.localStorage.removeItem('unipyq_exam_target');
    } catch {
      // Ignore storage errors
    }
  }

  const totalStudyItems = subjects.reduce((sum, s) => sum + s.totalStudyItems, 0);
  const totalSolvedItems = subjects.reduce((sum, s) => sum + s.solvedStudyItems, 0);
  const overallPct =
    totalStudyItems > 0 ? Math.round((totalSolvedItems / totalStudyItems) * 100) : 0;

  const daysToExam = examTarget?.date
    ? Math.ceil(
        (new Date(`${examTarget.date}T00:00:00`).getTime() - Date.now()) /
          (1000 * 60 * 60 * 24)
      )
    : null;

  const sortedSubjects = [...subjects].sort((a, b) => {
    const aPinned = pinnedSubjectIds.includes(a.offering.id) ? 0 : 1;
    const bPinned = pinnedSubjectIds.includes(b.offering.id) ? 0 : 1;
    return aPinned - bPinned;
  });

  async function handleUnbookmark(resourceId: string) {
    setRemovingId(resourceId);
    try {
      const res = await fetch('/api/student/bookmarks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resource_id: resourceId }),
      });
      if (res.ok) {
        const json = (await res.json()) as { bookmarked?: boolean };
        if (json.bookmarked === false) {
          setBookmarks((prev) => prev.filter((item) => item.id !== resourceId));
          router.refresh();
        }
      }
    } finally {
      setRemovingId(null);
    }
  }

  const nowMs = Date.now();

  return (
    <div className="mt-6 space-y-5">
      {/* Compact mobile-first summary */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        <div className="rounded-xl border border-neutral-200 bg-white p-3.5">
          <p className="text-[11px] font-medium text-neutral-500">My Subjects</p>
          <p className="mt-0.5 text-xl font-semibold text-neutral-900">
            {subjects.length}
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-3.5">
          <p className="text-[11px] font-medium text-neutral-500">
            PYQs &amp; Notes Prep
          </p>
          <p className="mt-0.5 text-xl font-semibold text-emerald-700">
            {overallPct}%
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-3.5">
          <p className="text-[11px] font-medium text-neutral-500">Bookmarks</p>
          <p className="mt-0.5 text-xl font-semibold text-neutral-900">
            {bookmarks.length}
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-3.5">
          <p className="text-[11px] font-medium text-neutral-500">Completed</p>
          <p className="mt-0.5 text-xl font-semibold text-green-700">
            {solvedResources.length}
          </p>
        </div>
      </div>

      {/* Exam Countdown + Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-neutral-200 bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Calendar className="h-4 w-4 text-emerald-600" />
          {examTarget && daysToExam !== null ? (
            <span>
              <strong>
                {daysToExam > 0
                  ? `${daysToExam} day${daysToExam === 1 ? '' : 's'} left`
                  : daysToExam === 0
                    ? 'Exam day today'
                    : 'Exam date passed'}
              </strong>{' '}
              for {examTarget.label} &middot; {overallPct}% PYQs &amp; Notes ready
            </span>
          ) : (
            <span className="text-neutral-600">
              Set an upcoming exam date to track your countdown.
            </span>
          )}
          <button
            type="button"
            onClick={() => setEditingExam((prev) => !prev)}
            className="font-medium text-emerald-700 underline"
          >
            {examTarget ? 'Edit' : 'Set exam date'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {browseSemesterHref && (
            <Link
              href={browseSemesterHref}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
            >
              <BookOpen className="h-3.5 w-3.5" />
              Browse Semester {semesterNumber}
            </Link>
          )}
          <Link
            href="/test/search"
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
          >
            <Search className="h-3.5 w-3.5 text-emerald-600" />
            Search
          </Link>
        </div>
      </div>

      {editingExam && (
        <form
          onSubmit={saveExamTarget}
          className="flex flex-wrap items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs"
        >
          <input
            type="text"
            value={examLabelInput}
            onChange={(e) => setExamLabelInput(e.target.value)}
            placeholder="Exam name (e.g. End-Sem)"
            className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5"
          />
          <input
            type="date"
            required
            value={examDateInput}
            onChange={(e) => setExamDateInput(e.target.value)}
            className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5"
          />
          <button
            type="submit"
            className="rounded-lg bg-emerald-700 px-3 py-1.5 font-medium text-white hover:bg-emerald-800"
          >
            Save
          </button>
          {examTarget && (
            <button
              type="button"
              onClick={clearExamTarget}
              className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-neutral-700"
            >
              Clear
            </button>
          )}
        </form>
      )}

      {/* Continue Reading strip */}
      {recentReads.length > 0 && (
        <div className="rounded-xl border border-neutral-200 bg-white p-3.5">
          <p className="flex items-center gap-1.5 text-xs font-medium text-neutral-600">
            <Clock className="h-3.5 w-3.5 text-emerald-600" />
            Continue reading
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {recentReads.map((item) => (
              <Link
                key={item.id}
                href={`/test/resources/${item.id}`}
                className="inline-flex items-center gap-2 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs hover:border-emerald-500"
              >
                {item.subjectCode && (
                  <span className="font-mono font-semibold text-emerald-800">
                    {item.subjectCode}
                  </span>
                )}
                <span className="max-w-[160px] truncate text-neutral-800">
                  {item.title}
                </span>
                <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-neutral-600">
                  p.{item.page}/{item.numPages}
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Scrollable mobile tabs */}
      <nav
        aria-label="Dashboard sections"
        className="flex gap-1.5 overflow-x-auto border-b border-neutral-200 pb-2.5"
      >
        {([
          ['subjects', `Subjects (${subjects.length})`, BookOpen],
          ['feed', `New Uploads (${recentFeed.length})`, FileText],
          ['bookmarks', `Bookmarks (${bookmarks.length})`, Bookmark],
          ['solved', `Completed (${solvedResources.length})`, CheckCircle2],
          ['requests', `Requests (${requestsLoaded ? requests.length : 0})`, HelpCircle],
        ] as const).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition ${
              activeTab === id
                ? 'bg-emerald-700 text-white'
                : 'border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </nav>

      {/* Tab 1: Clickable + Pinnable Subjects */}
      {activeTab === 'subjects' && (
        <section>
          {sortedSubjects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-500">
              No subjects matched your profile semester yet.{' '}
              <Link href="/test/browse" className="font-medium text-emerald-700 underline">
                Browse all courses
              </Link>
              .
            </div>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2 sm:gap-3.5 lg:grid-cols-3">
              {sortedSubjects.map(
                ({
                  offering: sub,
                  href,
                  totalStudyItems: total,
                  solvedStudyItems: solved,
                }) => {
                  const pct = total > 0 ? Math.round((solved / total) * 100) : 0;
                  const isPinned = pinnedSubjectIds.includes(sub.id);
                  return (
                    <div
                      key={sub.id}
                      className={`group relative flex flex-col justify-between rounded-xl border p-3.5 transition sm:p-4 ${
                        isPinned
                          ? 'border-amber-300 bg-amber-50/30'
                          : 'border-neutral-200 bg-white hover:border-emerald-500'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800">
                          {sub.subject_code}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => togglePinSubject(sub.id)}
                            aria-label={isPinned ? 'Unpin subject' : 'Pin priority subject'}
                            title={isPinned ? 'Pinned priority subject' : 'Pin to top'}
                            className={`rounded-md p-1 transition ${
                              isPinned
                                ? 'text-amber-600 hover:bg-amber-100'
                                : 'text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700'
                            }`}
                          >
                            <Pin className={`h-3.5 w-3.5 ${isPinned ? 'fill-amber-500' : ''}`} />
                          </button>
                          <Link
                            href={href}
                            aria-label={`Open ${sub.subject_name}`}
                            className="rounded-md p-1 text-emerald-700 hover:bg-emerald-50"
                          >
                            <ArrowRight className="h-4 w-4" />
                          </Link>
                        </div>
                      </div>

                      <Link href={href} className="mt-2 block flex-1">
                        <h3 className="line-clamp-2 text-sm font-medium leading-snug text-neutral-900 group-hover:text-emerald-700">
                          {sub.subject_name}
                        </h3>

                        <div className="mt-3">
                          <div className="flex justify-between text-[11px] text-neutral-500">
                            <span>PYQs &amp; Notes</span>
                            <span>
                              {solved}/{total} ({pct}%)
                            </span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-neutral-100">
                            <div
                              className="h-full bg-green-600 transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </Link>
                    </div>
                  );
                }
              )}
            </div>
          )}
        </section>
      )}

      {/* Tab 2: Recent Uploads with "New" badge */}
      {activeTab === 'feed' && (
        <section>
          {recentFeed.length === 0 ? (
            <p className="rounded-xl border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-500">
              No recent uploads for Semester {semesterNumber ?? ''} yet.
            </p>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {recentFeed.map((r) => {
                const refDate = r.approved_at ?? r.created_at;
                const isNewThisWeek =
                  refDate && nowMs - new Date(refDate).getTime() <= SEVEN_DAYS_MS;
                return (
                  <Link
                    key={r.id}
                    href={`/test/resources/${r.id}`}
                    className="rounded-xl border border-neutral-200 bg-white p-3.5 transition hover:border-emerald-500 active:scale-[0.99]"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-medium text-emerald-800">
                          {r.subject_code}
                        </span>
                        {isNewThisWeek && (
                          <span className="rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-green-800">
                            New
                          </span>
                        )}
                      </div>
                      <span className="rounded bg-neutral-100 px-2 py-0.5 text-[11px] uppercase text-neutral-600">
                        {r.pyq_exam_type?.replace('_', '-') ?? r.resource_type.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-neutral-900">{r.title}</p>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Tab 3: Bookmarks with private notes & instant unbookmark */}
      {activeTab === 'bookmarks' && (
        <section>
          {bookmarks.length === 0 ? (
            <p className="rounded-xl border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-500">
              No bookmarks yet. Open any PYQ, note, or video to save it here.
            </p>
          ) : (
            <div className="space-y-2">
              {bookmarks.map((r) => (
                <div
                  key={r.id}
                  className="space-y-2 rounded-xl border border-neutral-200 bg-white p-3.5 text-sm"
                >
                  <div className="flex items-center justify-between gap-3">
                    <Link
                      href={`/test/resources/${r.id}`}
                      className="min-w-0 flex-1 hover:text-emerald-700"
                    >
                      <span className="font-mono text-xs text-emerald-800">
                        {r.subject_code}
                      </span>
                      <p className="truncate font-medium text-neutral-900">{r.title}</p>
                    </Link>
                    <button
                      type="button"
                      disabled={removingId === r.id}
                      onClick={() => handleUnbookmark(r.id)}
                      aria-label={`Remove bookmark for ${r.title}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-medium text-neutral-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Remove</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    value={bookmarkNotes[r.id] ?? ''}
                    onChange={(e) => updateBookmarkNote(r.id, e.target.value)}
                    placeholder="Add private study note (e.g. Unit 3 important)..."
                    className="w-full rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1.5 text-xs text-neutral-700 placeholder:text-neutral-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Tab 4: Solved / Completed */}
      {activeTab === 'solved' && (
        <section>
          {solvedResources.length === 0 ? (
            <p className="rounded-xl border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-500">
              No completed papers or notes yet. Mark items as Solved while studying.
            </p>
          ) : (
            <div className="space-y-2">
              {solvedResources.map((r) => (
                <Link
                  key={r.id}
                  href={`/test/resources/${r.id}`}
                  className="flex items-center justify-between rounded-xl border border-neutral-200 bg-white p-3.5 text-sm hover:border-emerald-500"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-xs text-emerald-800">
                      {r.subject_code}
                    </span>
                    <p className="truncate font-medium text-neutral-900">{r.title}</p>
                  </div>
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" />
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Tab 5: My Requests */}
      {activeTab === 'requests' && (
        <section>
          {requests.length === 0 ? (
            <p className="rounded-xl border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-500">
              No material requests yet. Open any subject page and click{' '}
              <strong>Request Material</strong> if a paper or note is missing.
            </p>
          ) : (
            <div className="space-y-2">
              {requests.map((req) => (
                <div
                  key={req.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-3.5 text-sm"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-emerald-800">
                        {req.subject_code}
                      </span>
                      <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] uppercase text-neutral-600">
                        {req.resource_type.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="mt-1 text-neutral-800">{req.note}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      req.fulfilled
                        ? 'bg-green-100 text-green-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {req.fulfilled ? 'Uploaded' : 'Pending'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
