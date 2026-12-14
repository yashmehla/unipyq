import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, BookOpen, Search } from 'lucide-react';

export default function NotFound() {
  return (
    <main className="bg-paper-grid flex min-h-screen flex-col items-center justify-center px-4 py-12 text-center">
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-8 shadow-sm">
        <div className="mx-auto flex h-14 w-44 items-center justify-center overflow-hidden">
          <Image
            src="/logo.png"
            alt="UniPYQ"
            width={220}
            height={220}
            className="h-40 w-auto max-w-none object-contain dark:hidden"
          />
          <Image
            src="/logo-dark.png"
            alt="UniPYQ"
            width={220}
            height={220}
            className="hidden h-40 w-auto max-w-none object-contain dark:block"
          />
        </div>

        <p className="mt-4 font-mono text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700">
          Error 404
        </p>

        <h1 className="font-serif mt-2 text-3xl font-medium text-neutral-950">
          Page not found
        </h1>

        <p className="mt-2.5 text-sm leading-relaxed text-neutral-600">
          The paper, subject, or page you&apos;re looking for may have moved or
          hasn&apos;t been published yet.
        </p>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Link
            href="/test"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-neutral-900 px-4 py-2.5 text-xs font-medium text-white shadow-xs transition hover:bg-neutral-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Home
          </Link>
          <Link
            href="/test/browse"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-xs font-medium text-neutral-800 transition hover:bg-neutral-50"
          >
            <BookOpen className="h-3.5 w-3.5 text-emerald-600" />
            Browse
          </Link>
          <Link
            href="/test/search"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-xs font-medium text-neutral-800 transition hover:bg-neutral-50"
          >
            <Search className="h-3.5 w-3.5 text-emerald-600" />
            Search
          </Link>
        </div>
      </div>
    </main>
  );
}
