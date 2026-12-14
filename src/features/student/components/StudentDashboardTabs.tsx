'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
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

type DashTab = 'subjects' | 'feed' | 'bookmarks' | 'solved';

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
    } catch {
      // Ignore storage errors
    }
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

  const totalStudyItems = subjects.reduce((sum, s) => sum + s.totalStudyItems, 0);
  const totalSolvedItems = subjects.reduce((sum, s) => sum + s.solvedStudyItems, 0);
  const overallPct =
    totalStudyItems > 0 ? Math.round((totalSolvedItems / totalStudyItems) * 100) : 0;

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

  return (
    <div className="mt-6 space-y-5">
      {/* Compact mobile-first summary + quick actions */}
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

      {/* Quick navigation pills */}
      <div className="flex flex-wrap items-center gap-2">
        {browseSemesterHref && (
          <Link
            href={browseSemesterHref}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Browse Semester {semesterNumber}
          </Link>
        )}
        <Link
          href="/test/search"
          className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
        >
          <Search className="h-3.5 w-3.5 text-emerald-600" />
          Search Papers &amp; Notes
        </Link>
      </div>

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

      {/* Tab 1: Clickable Subjects */}
      {activeTab === 'subjects' && (
        <section>
          {subjects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-500">
              No subjects matched your profile semester yet.{' '}
              <Link href="/test/browse" className="font-medium text-emerald-700 underline">
                Browse all courses
              </Link>
              .
            </div>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2 sm:gap-3.5 lg:grid-cols-3">
              {subjects.map(({ offering: sub, href, totalStudyItems: total, solvedStudyItems: solved }) => {
                const pct = total > 0 ? Math.round((solved / total) * 100) : 0;
                return (
                  <Link
                    key={sub.id}
                    href={href}
                    className="group flex flex-col justify-between rounded-xl border border-neutral-200 bg-white p-3.5 transition duration-150 hover:border-emerald-500 hover:shadow-sm active:scale-[0.98] sm:p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800">
                          {sub.subject_code}
                        </span>
                        <ArrowRight className="h-4 w-4 shrink-0 text-emerald-700 transition group-hover:translate-x-0.5" />
                      </div>
                      <h3 className="mt-2 line-clamp-2 text-sm font-medium leading-snug text-neutral-900">
                        {sub.subject_name}
                      </h3>
                    </div>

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
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Tab 2: Recent Uploads */}
      {activeTab === 'feed' && (
        <section>
          {recentFeed.length === 0 ? (
            <p className="rounded-xl border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-500">
              No recent uploads for Semester {semesterNumber ?? ''} yet.
            </p>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {recentFeed.map((r) => (
                <Link
                  key={r.id}
                  href={`/test/resources/${r.id}`}
                  className="rounded-xl border border-neutral-200 bg-white p-3.5 transition hover:border-emerald-500 active:scale-[0.99]"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-medium text-emerald-800">
                      {r.subject_code}
                    </span>
                    <span className="rounded bg-neutral-100 px-2 py-0.5 text-[11px] uppercase text-neutral-600">
                      {r.pyq_exam_type?.replace('_', '-') ?? r.resource_type.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-neutral-900">{r.title}</p>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Tab 3: Bookmarks with instant unbookmark */}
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
    </div>
  );
}
