'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bookmark, CheckCircle2 } from 'lucide-react';

interface ResourceActionsProps {
  resourceId: string;
}

export function ResourceActions({ resourceId }: ResourceActionsProps) {
  const router = useRouter();
  const [signedIn, setSignedIn] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [solved, setSolved] = useState(false);
  const [busy, setBusy] = useState<'bookmark' | 'solved' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/student/state?ids=${encodeURIComponent(resourceId)}`, {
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
          if (cancelled || !json) return;
          if (json.signedIn) {
            setSignedIn(true);
            setBookmarked((json.bookmarkedIds ?? []).includes(resourceId));
            setSolved((json.solvedIds ?? []).includes(resourceId));
          }
        }
      )
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [resourceId]);

  if (!signedIn) {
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
    setErrorMsg(null);
    try {
      const res = await fetch('/api/student/bookmarks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resource_id: resourceId }),
      });
      const json = (await res.json()) as { bookmarked?: boolean; error?: string };
      if (res.ok && typeof json.bookmarked === 'boolean') {
        setBookmarked(json.bookmarked);
        router.refresh();
      } else {
        setErrorMsg(json.error ?? 'Could not update bookmark.');
      }
    } catch {
      setErrorMsg('Network error while updating bookmark.');
    } finally {
      setBusy(null);
    }
  }

  async function toggleSolved() {
    setBusy('solved');
    setErrorMsg(null);
    try {
      const res = await fetch('/api/student/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resource_id: resourceId }),
      });
      const json = (await res.json()) as { solved?: boolean; error?: string };
      if (res.ok && typeof json.solved === 'boolean') {
        setSolved(json.solved);
        router.refresh();
      } else {
        setErrorMsg(json.error ?? 'Could not update progress.');
      }
    } catch {
      setErrorMsg('Network error while updating progress.');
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
            ? 'border-green-600 bg-green-600 text-white'
            : 'border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50'
        }`}
      >
        <CheckCircle2 className="h-3.5 w-3.5" />
        {solved ? 'Marked Solved' : 'Mark as Solved'}
      </button>

      {errorMsg && (
        <span className="text-xs text-red-600" role="alert">
          {errorMsg}
        </span>
      )}
    </div>
  );
}
