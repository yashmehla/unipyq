'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { LayoutDashboard } from 'lucide-react';

export function HeroAuthButton() {
  const [signedIn, setSignedIn] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      try {
        const cached = window.sessionStorage.getItem('unipyq_nav_auth');
        if (cached) {
          return Boolean((JSON.parse(cached) as { signedIn?: boolean }).signedIn);
        }
      } catch {
        // Ignore storage errors
      }
    }
    return false;
  });

  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/me', { credentials: 'same-origin' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { signedIn?: boolean } | null) => {
        if (!cancelled && data && typeof data.signedIn === 'boolean') {
          setSignedIn(data.signedIn);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  if (signedIn) {
    return (
      <Link
        href="/test/dashboard"
        className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-sm font-medium text-neutral-800 shadow-2xs transition hover:border-neutral-400 hover:bg-neutral-50"
      >
        <LayoutDashboard className="h-4 w-4 text-emerald-600" />
        My Dashboard
      </Link>
    );
  }

  return (
    <Link
      href="/test/login"
      className="inline-flex items-center rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-sm font-medium text-neutral-800 shadow-2xs transition hover:border-neutral-400 hover:bg-neutral-50"
    >
      Student / CR Sign in
    </Link>
  );
}
