import Link from 'next/link';
import Image from 'next/image';
import { BookOpen, Search, Shield, Upload, User } from 'lucide-react';
import { getAuthSession } from '@/features/auth/server';
import {
  hasAdminConsoleRole,
  getActiveCrScopes,
  hasModeratorOrAdminRole,
} from '@/features/auth/permissions';

export async function SiteHeader() {
  const { user, roles } = await getAuthSession();
  const isAdmin = hasAdminConsoleRole(roles);
  const isMod = hasModeratorOrAdminRole(roles);
  const isCr = getActiveCrScopes(roles).length > 0;

  return (
    <header className="sticky top-0 z-40 border-b border-neutral-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/test"
          className="flex h-12 w-40 items-center overflow-hidden focus:outline-none sm:w-48"
          aria-label="UniPYQ Home"
        >
          <Image
            src="/logo.png"
            alt="UniPYQ - A CodeLABS Project"
            width={220}
            height={220}
            priority
            className="h-36 w-auto max-w-none object-contain object-left sm:h-40"
          />
        </Link>

        <nav
          aria-label="Main navigation"
          className="flex items-center gap-1 sm:gap-2"
        >
          <Link
            href="/test/browse"
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 hover:text-neutral-900"
          >
            <BookOpen className="h-4 w-4 text-emerald-600" />
            <span className="hidden sm:inline">Browse</span>
          </Link>

          <Link
            href="/test/search"
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 hover:text-neutral-900"
          >
            <Search className="h-4 w-4 text-emerald-600" />
            <span className="hidden sm:inline">Search</span>
          </Link>

          {(isCr || isMod) && (
            <Link
              href="/test/upload"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 hover:text-neutral-900"
            >
              <Upload className="h-4 w-4 text-emerald-600" />
              <span className="hidden md:inline">Upload</span>
            </Link>
          )}

          {isMod && (
            <Link
              href="/test/moderation"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 hover:text-neutral-900"
            >
              <Shield className="h-4 w-4 text-emerald-600" />
              <span className="hidden md:inline">Moderate</span>
            </Link>
          )}

          {isAdmin && (
            <Link
              href="/test/admin"
              className="hidden rounded-lg px-3 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 hover:text-neutral-900 md:inline-flex"
            >
              Admin
            </Link>
          )}

          {user ? (
            <Link
              href="/test/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm font-medium text-neutral-800 transition hover:bg-neutral-100"
            >
              <User className="h-4 w-4 text-emerald-600" />
              <span className="hidden sm:inline">Account</span>
            </Link>
          ) : (
            <Link
              href="/test/login"
              className="inline-flex items-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-emerald-700"
            >
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
