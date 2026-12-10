import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowRight,
  BookOpen,
  FileText,
  Search,
  ShieldCheck,
  Youtube,
} from 'lucide-react';
import { getAuthSession } from '@/features/auth/server';
import { getUniversities } from '@/features/catalogue/queries';

export default async function HomePage() {
  const [universities, { user, profile }] = await Promise.all([
    getUniversities(),
    getAuthSession(),
  ]);

  return (
    <main className="bg-neutral-50/50">
      <div className="border-b border-neutral-200/80 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <section className="flex flex-col items-center text-center">
            <div className="flex h-24 w-72 items-center justify-center overflow-hidden sm:h-28 sm:w-80">
              <Image
                src="/logo.png"
                alt="UniPYQ - A CodeLABS Project"
                width={340}
                height={340}
                priority
                className="h-64 w-auto max-w-none select-none object-contain sm:h-72"
              />
            </div>

            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/80 px-3.5 py-1 text-xs font-medium text-emerald-800">
              <ShieldCheck className="h-3.5 w-3.5" />
              Open Student Archive · No Login Required
            </div>

            <h1 className="mt-5 max-w-2xl text-3xl font-semibold tracking-tight text-neutral-900 sm:text-4xl">
              Previous-year papers, notes, and curated lectures for your
              semester.
            </h1>

            <p className="mt-3 max-w-xl text-base text-neutral-600">
              Organised by university, institute, programme, scheme, semester,
              and subject. Built by students, free forever.
            </p>

            <form
              action="/test/search"
              method="GET"
              className="mt-8 flex w-full max-w-xl items-center gap-2 rounded-2xl border border-neutral-200 bg-white p-1.5 shadow-sm focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/15"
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
                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-700"
              >
                Search
              </button>
            </form>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/test/browse"
                className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-4 py-2 text-sm font-medium text-neutral-800 shadow-2xs transition hover:border-neutral-300 hover:bg-neutral-50"
              >
                Browse Catalogue
                <ArrowRight className="h-4 w-4 text-emerald-600" />
              </Link>
              {user && (
                <Link
                  href="/test/dashboard"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-800 transition hover:bg-emerald-100"
                >
                  {profile?.current_semester
                    ? `My Sem ${profile.current_semester} Feed`
                    : 'My Dashboard'}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          </section>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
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

        <section className="grid gap-5 sm:grid-cols-3">
          <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xs">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <FileText className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-semibold text-neutral-900">PYQ Archive</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-neutral-600">
              University end-sem papers alongside institute mid-sem and reappear
              question papers.
            </p>
          </div>
          <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xs">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <BookOpen className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-semibold text-neutral-900">
              Reviewed Notes
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-neutral-600">
              Class-representative notes checked for clear attribution and
              originality.
            </p>
          </div>
          <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xs">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Youtube className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-semibold text-neutral-900">
              Curated Videos
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-neutral-600">
              Topic-mapped YouTube lectures embedded in privacy-enhanced mode.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
