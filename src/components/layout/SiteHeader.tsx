import Link from 'next/link';
import Image from 'next/image';
import { BookOpen, Search, Shield, Upload, User } from 'lucide-react';
import { getAuthSession } from '@/features/auth/server';
import {
  getActiveCrScopes,
  hasAdminRole,
  hasModeratorOrAdminRole,
} from '@/features/auth/permissions';

export async function SiteHeader() {
  const { user, roles } = await getAuthSession();
  const isAdmin = hasAdminRole(roles);
  const isMod = hasModeratorOrAdminRole(roles);
  const isCr = getActiveCrScopes(roles).length > 0;

  return (
    <header className="sticky top-0 z-40 border-b border-neutral-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2 focus:outline-none"
          aria-label="UniPYQ Home"
        >
          <Image
            src="/logo.png"
            alt="UniPYQ"
            width={110}
            height={110}
            className="h-10 w-auto object-contain"
          />
        </Link>

        <nav
          aria-label="Main navigation"
          className="flex items-center gap-1.5 sm:gap-3"
        >
          <Link
            href="/browse"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
          >
            <BookOpen className="h-4 w-4 text-emerald-600" />
            <span className="hidden sm:inline">Browse</span>
          </Link>

          <Link
            href="/search"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
          >
            <Search className="h-4 w-4 text-emerald-600" />
            <span className="hidden sm:inline">Search</span>
          </Link>

          {(isCr || isMod) && (
            <Link
              href="/upload"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
            >
              <Upload className="h-4 w-4 text-emerald-600" />
              <span className="hidden md:inline">Upload</span>
            </Link>
          )}

          {isMod && (
            <Link
              href="/moderation"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
            >
              <Shield className="h-4 w-4 text-emerald-600" />
              <span className="hidden md:inline">Moderate</span>
            </Link>
          )}

          {isAdmin && (
            <Link
              href="/admin"
              className="hidden rounded-lg px-2.5 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-100 md:inline-flex"
            >
              Admin
            </Link>
          )}

          {user ? (
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-sm font-medium text-neutral-800 hover:bg-neutral-100"
            >
              <User className="h-4 w-4 text-emerald-600" />
              <span className="hidden sm:inline">Account</span>
            </Link>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-emerald-700"
            >
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
