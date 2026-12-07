import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, BookOpen, FileText, Search, Youtube } from 'lucide-react';
import { getAuthSession } from '@/features/auth/server';
import { getUniversities } from '@/features/catalogue/queries';

export default async function HomePage() {
  const [universities, { user, profile }] = await Promise.all([
    getUniversities(),
    getAuthSession(),
  ]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <section className="flex flex-col items-center text-center">
        <Image
          src="/logo.png"
          alt="UniPYQ — A CodeLABS Project"
          width={240}
          height={240}
          priority
          className="-my-10 h-auto w-56 select-none"
        />

        <h1 className="mt-4 max-w-2xl text-3xl font-semibold tracking-tight text-neutral-900 sm:text-4xl">
          Previous-year papers, notes, and curated lectures — free for every
          student.
        </h1>

        <p className="mt-3 max-w-xl text-base text-neutral-600">
          Organised by university, institute, programme, scheme, semester, and
          subject. Browse and download openly without logging in.
        </p>

        <form
          action="/search"
          method="GET"
          className="mt-8 flex w-full max-w-xl items-center gap-2"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              type="search"
              name="q"
              placeholder="Search by subject code (e.g. CS301) or subject name..."
              className="w-full rounded-xl border border-neutral-300 bg-white py-3 pl-10 pr-4 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-emerald-600 px-5 py-3 text-sm font-medium text-white transition hover:bg-emerald-700"
          >
            Search
          </button>
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/browse"
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-50 px-4 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-100"
          >
            Browse Catalogue
            <ArrowRight className="h-4 w-4 text-emerald-600" />
          </Link>
          {user && (
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-800 hover:bg-emerald-100"
            >
              {profile?.current_semester
                ? `My Sem ${profile.current_semester} Feed`
                : 'My Dashboard'}
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>
      </section>

      {universities.length > 0 && (
        <section className="mt-14">
          <h2 className="text-lg font-semibold text-neutral-900">
            Universities
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {universities.map((u) => (
              <Link
                key={u.id}
                href={`/browse/${u.slug}`}
                className="group rounded-xl border border-neutral-200 bg-white p-5 transition hover:border-emerald-500 hover:shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                    {u.short_name}
                  </span>
                  <ArrowRight className="h-4 w-4 text-neutral-400 transition group-hover:translate-x-0.5 group-hover:text-emerald-600" />
                </div>
                <h3 className="mt-2 font-medium text-neutral-900">{u.name}</h3>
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

      <section className="mt-14 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-neutral-200 p-5">
          <FileText className="h-5 w-5 text-emerald-600" />
          <h2 className="mt-3 font-medium text-neutral-900">PYQ Archive</h2>
          <p className="mt-1 text-sm text-neutral-600">
            University end-sem papers alongside institute mid-sem &amp; reappear
            papers.
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 p-5">
          <BookOpen className="h-5 w-5 text-emerald-600" />
          <h2 className="mt-3 font-medium text-neutral-900">Reviewed Notes</h2>
          <p className="mt-1 text-sm text-neutral-600">
            CR-contributed class notes checked for attribution and originality.
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 p-5">
          <Youtube className="h-5 w-5 text-emerald-600" />
          <h2 className="mt-3 font-medium text-neutral-900">Curated Videos</h2>
          <p className="mt-1 text-sm text-neutral-600">
            Topic-mapped YouTube lectures embedded via privacy-enhanced mode.
          </p>
        </div>
      </section>
    </main>
  );
}
