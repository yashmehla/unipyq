'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Download, LogOut, Settings, Trash2, UserCog } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export function AccountControls({
  isSuperAdmin = false,
}: {
  isSuperAdmin?: boolean;
}) {
  const router = useRouter();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showDangerZone, setShowDangerZone] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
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
    if (deleteConfirmText.trim() !== 'I confirm') return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch('/api/account/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmation: deleteConfirmText.trim() }),
      });
      if (res.ok) {
        try {
          window.sessionStorage.removeItem('unipyq_nav_auth');
        } catch {
          // Ignore storage errors
        }
        router.push('/test');
        router.refresh();
      } else {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        setDeleteError(json.error ?? 'Could not delete account.');
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => setSettingsOpen((prev) => !prev)}
          aria-expanded={settingsOpen}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition ${
            settingsOpen
              ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
              : 'border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50'
          }`}
        >
          <Settings className="h-3.5 w-3.5" />
          Account Settings
        </button>

        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>

      {settingsOpen && (
        <div className="space-y-4 rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            {!isSuperAdmin && (
              <Link
                href="/test/onboarding"
                className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-2 font-medium text-neutral-800 hover:bg-neutral-100"
              >
                <UserCog className="h-3.5 w-3.5" />
                Edit Profile &amp; Semester
              </Link>
            )}

            <a
              href="/api/account/export"
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-2 font-medium text-neutral-800 hover:bg-neutral-100"
            >
              <Download className="h-3.5 w-3.5" />
              Export My Data (JSON)
            </a>
          </div>

          {!isSuperAdmin && (
          <div className="border-t border-neutral-200 pt-3">
            {!showDangerZone ? (
              <button
                type="button"
                onClick={() => setShowDangerZone(true)}
                className="inline-flex items-center gap-1.5 font-medium text-neutral-500 hover:text-red-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Account
              </button>
            ) : (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3.5">
                <p className="font-semibold text-red-900">
                  Permanent Data Deletion Warning
                </p>
                <p className="mt-1 leading-relaxed text-red-800">
                  This will permanently wipe all of your data, including your
                  account, academic profile, bookmarks, and study progress. This
                  action cannot be undone. Type <strong>I confirm</strong> below
                  to enable deletion.
                </p>
                {deleteError && (
                  <p className="mt-2 font-medium text-red-900">{deleteError}</p>
                )}
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder="Type I confirm"
                    className="w-40 rounded-lg border border-red-300 bg-white px-2.5 py-1.5 text-xs text-neutral-900"
                  />
                  <button
                    type="button"
                    disabled={
                      deleting || deleteConfirmText.trim() !== 'I confirm'
                    }
                    onClick={handleDeleteAccount}
                    className="rounded-lg bg-red-600 px-3 py-1.5 font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {deleting ? 'Deleting...' : 'Delete All My Data'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowDangerZone(false);
                      setDeleteConfirmText('');
                      setDeleteError(null);
                    }}
                    className="rounded-lg px-2.5 py-1.5 text-neutral-700 hover:bg-white"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
          )}
        </div>
      )}
    </div>
  );
}
