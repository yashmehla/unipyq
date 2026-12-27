'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { LayoutDashboard, ShieldCheck, SlidersHorizontal } from 'lucide-react';

import {
  fetchNavAuthShared,
  readCachedNavState,
} from '@/features/auth/client-session';

interface HeroAuthState {
  signedIn: boolean;
  isSuperAdmin: boolean;
  manageHref: string | null;
}

export function HeroAuthButton() {
  const [auth, setAuth] = useState<HeroAuthState>(() => {
    const parsed = readCachedNavState();
    const fallbackManage = parsed.manageHref
      ? parsed.manageHref
      : parsed.isAdmin
        ? '/test/admin'
        : parsed.isMod
          ? '/test/moderation'
          : parsed.isCr
            ? '/test/upload'
            : null;
    return {
      signedIn: parsed.signedIn,
      isSuperAdmin: parsed.isSuperAdmin,
      manageHref: fallbackManage,
    };
  });

  useEffect(() => {
    let cancelled = false;
    fetchNavAuthShared()
      .then((data) => {
        if (!cancelled) {
          setAuth({
            signedIn: data.signedIn,
            isSuperAdmin: data.isSuperAdmin,
            manageHref: data.manageHref,
          });
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  if (auth.signedIn && auth.isSuperAdmin) {
    return (
      <Link
        href="/test/admin"
        className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-sm font-medium text-neutral-800 shadow-2xs transition hover:border-neutral-400 hover:bg-neutral-50"
      >
        <ShieldCheck className="h-4 w-4 text-emerald-600" />
        Admin
      </Link>
    );
  }

  if (auth.signedIn && auth.manageHref) {
    return (
      <Link
        href={auth.manageHref}
        className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-sm font-medium text-neutral-800 shadow-2xs transition hover:border-neutral-400 hover:bg-neutral-50"
      >
        <SlidersHorizontal className="h-4 w-4 text-emerald-600" />
        Manage
      </Link>
    );
  }

  if (auth.signedIn) {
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
      href="/test/signup"
      className="inline-flex items-center rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-sm font-medium text-neutral-800 shadow-2xs transition hover:border-neutral-400 hover:bg-neutral-50"
    >
      Sign up
    </Link>
  );
}
