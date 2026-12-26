'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { LayoutDashboard } from 'lucide-react';

export function HeroAuthButton() {
  const [auth, setAuth] = useState<{ signedIn: boolean; isAdmin: boolean }>(() => {
    if (typeof window !== 'undefined') {
      try {
        const cached = window.sessionStorage.getItem('unipyq_nav_auth');
        if (cached) {
          const parsed = JSON.parse(cached) as {
            signedIn?: boolean;
            isAdmin?: boolean;
          };
          return {
            signedIn: Boolean(parsed.signedIn),
            isAdmin: Boolean(parsed.isAdmin),
          };
        }
      } catch {
        // Ignore storage errors
      }
    }
    return { signedIn: false, isAdmin: false };
  });

  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/me', { credentials: 'same-origin' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { signedIn?: boolean; isAdmin?: boolean } | null) => {
        if (!cancelled && data && typeof data.signedIn === 'boolean') {
          setAuth({
            signedIn: data.signedIn,
            isAdmin: Boolean(data.isAdmin),
          });
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  if (auth.signedIn) {
    return (
      <Link
        href={auth.isAdmin ? '/test/admin' : '/test/dashboard'}
        className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-sm font-medium text-neutral-800 shadow-2xs transition hover:border-neutral-400 hover:bg-neutral-50"
      >
        <LayoutDashboard className="h-4 w-4 text-emerald-600" />
        {auth.isAdmin ? 'Admin Console' : 'My Dashboard'}
      </Link>
    );
  }

  return (
    <Link
      href="/test/signup"
      className="inline-flex items-center rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-sm font-medium text-neutral-800 shadow-2xs transition hover:border-neutral-400 hover:bg-neutral-50"
    >
      Sign up
    </Link>
  );
}
