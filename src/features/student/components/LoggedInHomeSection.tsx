'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, Clock, Pin, Sparkles } from 'lucide-react';

interface HomeSubject {
  id: string;
  subject_code: string;
  subject_name: string;
  href: string;
}

interface HomeData {
  signedIn: boolean;
  needsOnboarding?: boolean;
  fullName?: string | null;
  semesterNumber?: number | null;
  browseSemesterHref?: string | null;
  subjects?: HomeSubject[];
}

interface RecentRead {
  id: string;
  title: string;
  subjectCode?: string;
  page: number;
  numPages: number;
}

export function LoggedInHomeSection() {
  const [data, setData] = useState<HomeData | null>(null);
  const [recentReads, setRecentReads] = useState<RecentRead[]>([]);
  const [pinnedSubjectIds, setPinnedSubjectIds] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/student/home', { credentials: 'same-origin' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: HomeData | null) => {
        if (!cancelled && json?.signedIn) {
          setData(json);
        }
      })
      .catch(() => {});

    try {
      const raw = window.localStorage.getItem('unipyq_recent_reads');
      if (raw) {
        setRecentReads((JSON.parse(raw) as RecentRead[]).slice(0, 3));
      }
      const pinnedRaw = window.localStorage.getItem('unipyq_pinned_subjects');
      if (pinnedRaw) {
        setPinnedSubjectIds(JSON.parse(pinnedRaw) as string[]);
      }
    } catch {
      // Ignore storage errors
    }

    return () => {
      cancelled = true;
    };
  }, []);

  if (!data?.signedIn) return null;

  return (
    <section className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
      <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-700">
              <Sparkles className="h-3.5 w-3.5" />
              {data.semesterNumber
                ? `My Semester ${data.semesterNumber}`
                : 'Your Workspace'}
            </p>
            <h2 className="mt-1 text-lg font-semibold text-neutral-900 sm:text-xl">
              {data.fullName ? `Welcome back, ${data.fullName}` : 'Welcome back'}
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {data.browseSemesterHref && (
              <Link
                href={data.browseSemesterHref}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700"
              >
                Open Semester {data.semesterNumber}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
            <Link
              href="/test/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
            >
              Dashboard
            </Link>
          </div>
        </div>

        {data.needsOnboarding ? (
          <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            Complete your academic profile to pin your semester subjects right here.{' '}
            <Link href="/test/onboarding" className="font-semibold underline">
              Set up profile
            </Link>
          </p>
        ) : data.subjects && data.subjects.length > 0 ? (
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {[...data.subjects]
              .sort((a, b) => {
                const aPinned = pinnedSubjectIds.includes(a.id) ? 0 : 1;
                const bPinned = pinnedSubjectIds.includes(b.id) ? 0 : 1;
                return aPinned - bPinned;
              })
              .map((sub) => {
                const isPinned = pinnedSubjectIds.includes(sub.id);
                return (
                  <Link
                    key={sub.id}
                    href={sub.href}
                    className={`group flex flex-col justify-between rounded-xl border p-3 transition hover:border-emerald-500 hover:bg-white active:scale-[0.98] ${
                      isPinned
                        ? 'border-amber-200 bg-amber-50/40'
                        : 'border-neutral-200 bg-neutral-50/70'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="inline-block rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
                          {sub.subject_code}
                        </span>
                        {isPinned && (
                          <Pin className="h-3 w-3 shrink-0 fill-amber-500 text-amber-600" />
                        )}
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-xs font-medium leading-snug text-neutral-900 sm:text-sm">
                        {sub.subject_name}
                      </p>
                    </div>
                    <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                      <BookOpen className="h-3 w-3" />
                      Open
                    </span>
                  </Link>
                );
              })}
          </div>
        ) : null}

        {recentReads.length > 0 && (
          <div className="mt-4 border-t border-neutral-100 pt-3">
            <p className="flex items-center gap-1.5 text-xs font-medium text-neutral-500">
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
      </div>
    </section>
  );
}
