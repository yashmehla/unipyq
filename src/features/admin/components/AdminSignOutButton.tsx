'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export function AdminSignOutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function handleSignOut() {
    setBusy(true);
    try {
      try {
        window.sessionStorage.removeItem('unipyq_nav_auth');
      } catch {
        // Ignore storage errors
      }
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push('/test');
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={handleSignOut}
      className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 transition hover:bg-neutral-50 hover:text-neutral-950 disabled:opacity-50"
    >
      <LogOut className="h-3.5 w-3.5" />
      {busy ? 'Signing out...' : 'Sign out'}
    </button>
  );
}
