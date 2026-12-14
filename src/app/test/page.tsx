import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowRight,
  BookOpen,
  FileText,
  Search,
  Youtube,
} from 'lucide-react';
import { getUniversities } from '@/features/catalogue/queries';
import { LoggedInHomeSection } from '@/features/student/components/LoggedInHomeSection';

export const revalidate = 120;

export default async function HomePage() {
  const universities = await getUniversities();

  return (
    <main className="animate-page-in bg-neutral-50/60">
      <div className="border-b border-neutral-200/80 bg-gradient-to-b from-white to-neutral-50/70">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
          <section className="flex flex-col items-center text-center">
            <div className="flex h-20 w-64 items-center justify-center overflow-hidden sm:h-24 sm:w-72">
              <Image
                src="/logo.png"
                alt="UniPYQ - A CodeLABS Project"
                width={340}
                height={340}
                priority
                className="h-56 w-auto max-w-none select-none object-contain sm:h-64"
              />
            </div>

            <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-700">
              Open Student Archive &middot; No Login Required
            </p>

            <h1 className="mt-3 max-w-2xl text-2xl font-semibold tracking-tight text-neutral-900 sm:text-4xl">
              Previous-year papers, notes, and curated lectures for your
              semester.
            </h1>

            <p className="mt-3 max-w-xl text-sm leading-relaxed text-neutral-600 sm:text-base">
              Organised by university, institute, programme, scheme, semester,
              and subject. Built by students, free forever.
            </p>

            <form
              action="/test/search"
              method="GET"
              className="mt-7 flex w-full max-w-xl items-center gap-2 rounded-xl border border-neutral-300 bg-white p-1.5 shadow-xs focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/15"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <input
                  type="search"
                  name="q"
                  placeholder="Search by code (e.g. CS301) or subject name..."
                  className="w-full bg-transparent py-2.5 pl-10 pr-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-700"
              >
                Search
              </button>
            </form>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/test/browse"
                className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-800 transition hover:border-neutral-400 hover:bg-neutral-50"
              >
                Browse Catalogue
                <ArrowRight className="h-4 w-4 text-emerald-600" />
              </Link>
            </div>
          </section>
        </div>
      </div>

      <LoggedInHomeSection />

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
        {universities.length > 0 && (
          <section className="mb-12">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-neutral-900">
                Browse by University
              </h2>
              <Link
                href="/test/browse"
                className="text-xs font-medium text-emerald-700 hover:underline"
              >
                View all
              </Link>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {universities.map((u) => (
                <Link
                  key={u.id}
                  href={`/test/browse/${u.slug}`}
                  className="group rounded-2xl border border-neutral-200 bg-white p-5 shadow-2xs transition hover:border-emerald-500 hover:shadow-md"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-md bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider text-emerald-700">
                      {u.short_name}
                    </span>
                    <ArrowRight className="h-4 w-4 text-neutral-400 transition group-hover:translate-x-0.5 group-hover:text-emerald-600" />
                  </div>
                  <h3 className="mt-3 font-medium text-neutral-900">
                    {u.name}
                  </h3>
                  {u.city && (
                    <p className="mt-1 text-xs text-neutral-500">
                      {u.city}
                      {u.state ? `, ${u.state}` : ''}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-neutral-200 bg-white p-5">
            <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <FileText className="h-4 w-4" />
            </div>
            <h2 className="mt-3.5 font-semibold text-neutral-900">PYQ Archive</h2>
            <p className="mt-1 text-sm leading-relaxed text-neutral-600">
              University end-sem papers alongside institute mid-sem and reappear
              question papers.
            </p>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-white p-5">
            <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <BookOpen className="h-4 w-4" />
            </div>
            <h2 className="mt-3.5 font-semibold text-neutral-900">
              Reviewed Notes
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-neutral-600">
              Class-representative notes checked for clear attribution and
              originality.
            </p>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-white p-5">
            <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <Youtube className="h-4 w-4" />
            </div>
            <h2 className="mt-3.5 font-semibold text-neutral-900">
              Curated Videos
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-neutral-600">
              Topic-mapped YouTube lectures embedded in privacy-enhanced mode.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
