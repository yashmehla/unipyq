'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Shield, Upload, User } from 'lucide-react';

interface SessionNavState {
  signedIn: boolean;
  isAdmin: boolean;
  isMod: boolean;
  isCr: boolean;
}

const DEFAULT_STATE: SessionNavState = {
  signedIn: false,
  isAdmin: false,
  isMod: false,
  isCr: false,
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

  return (
    <>
      {(nav.isCr || nav.isMod) && (
        <Link
          href="/test/upload"
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 hover:text-neutral-900"
        >
          <Upload className="h-4 w-4 text-emerald-600" />
          <span className="hidden md:inline">Upload</span>
        </Link>
      )}

      {nav.isMod && (
        <Link
          href="/test/moderation"
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 hover:text-neutral-900"
        >
          <Shield className="h-4 w-4 text-emerald-600" />
          <span className="hidden md:inline">Moderate</span>
        </Link>
      )}

      {nav.isAdmin && (
        <Link
          href="/test/admin"
          className="hidden rounded-lg px-3 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 hover:text-neutral-900 md:inline-flex"
        >
          Admin
        </Link>
      )}

      {nav.signedIn ? (
        <Link
          href={nav.isAdmin ? '/test/admin' : '/test/dashboard'}
          className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm font-medium text-neutral-800 transition hover:bg-neutral-100"
        >
          <User className="h-4 w-4 text-emerald-600" />
          <span className="hidden sm:inline">
            {nav.isAdmin ? 'Admin Console' : 'Account'}
          </span>
        </Link>
      ) : (
        <Link
          href="/test/login"
          className="inline-flex items-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-emerald-700"
        >
          Sign in
        </Link>
      )}
    </>
  );
}
