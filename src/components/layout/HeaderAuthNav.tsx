'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, SlidersHorizontal, User } from 'lucide-react';

interface SessionNavState {
  signedIn: boolean;
  isSuperAdmin: boolean;
  isAdmin: boolean;
  isMod: boolean;
  isCr: boolean;
  manageHref: string | null;
}

const DEFAULT_STATE: SessionNavState = {
  signedIn: false,
  isSuperAdmin: false,
  isAdmin: false,
  isMod: false,
  isCr: false,
  manageHref: null,
};

export function HeaderAuthNav() {
  const [nav, setNav] = useState<SessionNavState>(() => {
    if (typeof window !== 'undefined') {
      try {
        const cached = window.sessionStorage.getItem('unipyq_nav_auth');
        if (cached) return JSON.parse(cached) as SessionNavState;
      } catch {
        // Ignore storage errors
      }
    }
    return DEFAULT_STATE;
  });

  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/me', { credentials: 'same-origin' })
      .then((res) => (res.ok ? res.json() : DEFAULT_STATE))
      .then((data: SessionNavState) => {
        if (cancelled) return;
        setNav(data);
        try {
          window.sessionStorage.setItem('unipyq_nav_auth', JSON.stringify(data));
        } catch {
          // Ignore storage errors
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  if (!nav.signedIn) {
    return (
      <Link
        href="/test/login"
        className="inline-flex items-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-emerald-700"
      >
        Sign in
      </Link>
    );
  }

  // Superadmin: ONLY "Admin"
  if (nav.isSuperAdmin) {
    return (
      <Link
        href="/test/admin"
        className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-neutral-900 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-neutral-800 dark:border-neutral-700 dark:bg-neutral-100 dark:text-neutral-950 dark:hover:bg-white"
      >
        <ShieldCheck className="h-4 w-4" />
        <span>Admin</span>
      </Link>
    );
  }

  const manageHref =
    nav.manageHref ??
    (nav.isAdmin
      ? '/test/admin'
      : nav.isMod
        ? '/test/moderation'
        : nav.isCr
          ? '/test/upload'
          : null);

  // Institute Admin / Moderator / CR: "Manage" (which contains upload/mod controls)
  // CRs also retain "Account" for their student semester dashboard
  if (manageHref) {
    const showAccount = nav.isCr && !nav.isAdmin && !nav.isMod;
    return (
      <>
        <Link
          href={manageHref}
          className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-sm font-medium text-neutral-900 transition hover:bg-neutral-50"
        >
          <SlidersHorizontal className="h-4 w-4 text-emerald-600" />
          <span>Manage</span>
        </Link>
        {showAccount && (
          <Link
            href="/test/dashboard"
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100"
          >
            <User className="h-4 w-4 text-emerald-600" />
            <span className="hidden sm:inline">Account</span>
          </Link>
        )}
      </>
    );
  }

  // Regular Student: "Account"
  return (
    <Link
      href="/test/dashboard"
      className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm font-medium text-neutral-800 transition hover:bg-neutral-100"
    >
      <User className="h-4 w-4 text-emerald-600" />
      <span className="hidden sm:inline">Account</span>
    </Link>
  );
}
