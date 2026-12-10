'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Download, LogOut, Trash2, UserCog } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export function AccountControls() {
  const router = useRouter();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/test');
    router.refresh();
  }

  async function handleDeleteAccount() {
    setDeleting(true);
    try {
      const res = await fetch('/api/account/delete', { method: 'POST' });
      if (res.ok) {
        router.push('/test');
        router.refresh();
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Link
        href="/test/onboarding"
        className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
      >
        <UserCog className="h-3.5 w-3.5" />
        Edit Profile
      </Link>

      <a
        href="/api/account/export"
        className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
      >
        <Download className="h-3.5 w-3.5" />
        Export My Data (JSON)
      </a>

      <button
        type="button"
        onClick={handleSignOut}
        className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
      >
        <LogOut className="h-3.5 w-3.5" />
        Sign Out
      </button>

      {!confirmingDelete ? (
        <button
          type="button"
          onClick={() => setConfirmingDelete(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-100"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Delete Account
        </button>
      ) : (
        <div className="flex items-center gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs">
          <span className="text-red-800">
            Permanently delete profile, bookmarks &amp; progress?
          </span>
          <button
            type="button"
            disabled={deleting}
            onClick={handleDeleteAccount}
            className="rounded bg-red-600 px-2.5 py-1 font-medium text-white hover:bg-red-700"
          >
            {deleting ? 'Deleting...' : 'Confirm'}
          </button>
          <button
            type="button"
            onClick={() => setConfirmingDelete(false)}
            className="text-neutral-600 hover:underline"
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}
