'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Download, LogOut, Trash2, UserCog } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export function AccountControls() {
  const router = useRouter();
  const [showDangerZone, setShowDangerZone] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);

  async function handleSignOut() {
    try {
      window.sessionStorage.removeItem('unipyq_nav_auth');
    } catch {
      // Ignore storage errors
    }
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/test');
    router.refresh();
  }

  async function handleDeleteAccount() {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') return;
    setDeleting(true);
    try {
      const res = await fetch('/api/account/delete', { method: 'POST' });
      if (res.ok) {
        try {
          window.sessionStorage.removeItem('unipyq_nav_auth');
        } catch {
          // Ignore storage errors
        }
        router.push('/test');
        router.refresh();
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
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
      </div>

      <div className="border-t border-neutral-200 pt-3">
        {!showDangerZone ? (
          <button
            type="button"
            onClick={() => setShowDangerZone(true)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-red-700"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Account deletion options
          </button>
        ) : (
          <div className="rounded-xl border border-red-200 bg-red-50/70 p-4 text-xs">
            <p className="font-semibold text-red-900">Danger Zone</p>
            <p className="mt-1 text-red-800">
              Permanently delete your profile, bookmarks, and study progress. Type{' '}
              <strong>DELETE</strong> below to confirm.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="Type DELETE"
                className="w-36 rounded-lg border border-red-300 bg-white px-2.5 py-1.5 text-xs text-neutral-900"
              />
              <button
                type="button"
                disabled={deleting || deleteConfirmText.trim().toUpperCase() !== 'DELETE'}
                onClick={handleDeleteAccount}
                className="rounded-lg bg-red-600 px-3 py-1.5 font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deleting ? 'Deleting...' : 'Delete Account'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDangerZone(false);
                  setDeleteConfirmText('');
                }}
                className="rounded-lg px-2.5 py-1.5 text-neutral-700 hover:bg-white"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
