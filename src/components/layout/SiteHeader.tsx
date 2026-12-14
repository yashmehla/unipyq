import Link from 'next/link';
import Image from 'next/image';
import { BookOpen, Search } from 'lucide-react';
import { HeaderAuthNav } from './HeaderAuthNav';
import { ThemeToggle } from '@/components/theme/ThemeToggle';

export function SiteHeader() {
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
            className="h-36 w-auto max-w-none object-contain object-left sm:h-40 dark:hidden"
          />
          <Image
            src="/logo-dark.png"
            alt="UniPYQ - A CodeLABS Project"
            width={220}
            height={220}
            priority
            className="hidden h-36 w-auto max-w-none object-contain object-left sm:h-40 dark:block"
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

          <ThemeToggle />

          <HeaderAuthNav />
        </nav>
      </div>
    </header>
  );
}
