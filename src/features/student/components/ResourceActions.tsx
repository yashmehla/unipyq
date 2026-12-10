'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Bookmark, CheckCircle2 } from 'lucide-react';

interface ResourceActionsProps {
  resourceId: string;
  isSignedIn: boolean;
  initialBookmarked: boolean;
  initialSolved: boolean;
}

export function ResourceActions({
  resourceId,
  isSignedIn,
  initialBookmarked,
  initialSolved,
}: ResourceActionsProps) {
  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [solved, setSolved] = useState(initialSolved);
  const [busy, setBusy] = useState<'bookmark' | 'solved' | null>(null);

  if (!isSignedIn) {
    return (
      <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-neutral-500">
        <Link href="/test/login" className="font-medium text-emerald-700 underline">
          Sign in
        </Link>{' '}
        to bookmark this resource or track it in your solved checklist.
      </div>
    );
  }

  async function toggleBookmark() {
    setBusy('bookmark');
    try {
      const res = await fetch('/api/student/bookmarks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resource_id: resourceId }),
      });
      if (res.ok) {
        const json = (await res.json()) as { bookmarked: boolean };
        setBookmarked(json.bookmarked);
      }
    } finally {
      setBusy(null);
    }
  }

  async function toggleSolved() {
    setBusy('solved');
    try {
      const res = await fetch('/api/student/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resource_id: resourceId }),
      });
      if (res.ok) {
        const json = (await res.json()) as { solved: boolean };
        setSolved(json.solved);
      }
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mt-4 flex flex-wrap items-center gap-2.5">
      <button
        type="button"
        disabled={busy === 'bookmark'}
        onClick={toggleBookmark}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
          bookmarked
            ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
            : 'border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50'
        }`}
      >
        <Bookmark
          className={`h-3.5 w-3.5 ${bookmarked ? 'fill-emerald-600' : ''}`}
        />
        {bookmarked ? 'Bookmarked' : 'Bookmark'}
      </button>

      <button
        type="button"
        disabled={busy === 'solved'}
        onClick={toggleSolved}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
          solved
            ? 'border-emerald-600 bg-emerald-600 text-white'
            : 'border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50'
        }`}
      >
        <CheckCircle2 className="h-3.5 w-3.5" />
        {solved ? 'Marked Solved' : 'Mark as Solved'}
      </button>
    </div>
  );
}
