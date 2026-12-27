import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Search } from 'lucide-react';
import { LinkPendingArrow } from '@/components/ui/LinkPendingArrow';
import { getUniversities } from '@/features/catalogue/queries';
import { getInstitutionLogos } from '@/lib/platform-settings';
import { LoggedInHomeSection } from '@/features/student/components/LoggedInHomeSection';
import { HeroAuthButton } from '@/features/student/components/HeroAuthButton';

export const revalidate = 120;

export default async function HomePage() {
  const [universities, institutionLogos] = await Promise.all([
    getUniversities(),
    getInstitutionLogos(),
  ]);

  return (
    <main className="animate-page-in">
      <div className="border-b border-neutral-200 bg-white">
        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
          <section className="flex flex-col items-center text-center">
            <div className="flex h-20 w-64 items-center justify-center overflow-hidden sm:h-24 sm:w-72">
              <Image
                src="/logo.png"
                alt="UniPYQ - A CodeLABS Project"
                width={340}
                height={340}
                priority
                className="h-56 w-auto max-w-none select-none object-contain sm:h-64 dark:hidden"
              />
              <Image
                src="/logo-dark.png"
                alt="UniPYQ - A CodeLABS Project"
                width={340}
                height={340}
                priority
                className="hidden h-56 w-auto max-w-none select-none object-contain sm:h-64 dark:block"
              />
            </div>

            <h1 className="font-serif mt-3 max-w-2xl text-2xl font-medium tracking-tight text-neutral-950 sm:text-4xl sm:leading-[1.15]">
              Previous-year papers, notes, and lectures for your semester.
            </h1>

            <p className="mt-2.5 max-w-lg text-sm text-neutral-600 sm:text-base">
              Free academic archive organised by university, college, and
              subject. No login needed to browse.
            </p>

            <form
              action="/test/search"
              method="GET"
              className="mt-6 flex w-full max-w-xl items-center gap-2 rounded-lg border border-neutral-300 bg-neutral-50 p-1.5 focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/15"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <input
                  type="search"
                  name="q"
                  placeholder="Search by subject code or name (e.g. CS301, COA)..."
                  className="w-full bg-transparent py-2 pl-9 pr-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-700"
              >
                Search
              </button>
            </form>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/test/browse"
                className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-950 dark:hover:bg-white"
              >
                Browse Catalogue
                <ArrowRight className="h-4 w-4" />
              </Link>
              <HeroAuthButton />
            </div>
          </section>
        </div>
      </div>

      <LoggedInHomeSection />

      {universities.length > 0 && (
        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
          <section>
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
              <h2 className="font-serif text-xl font-medium text-neutral-900 sm:text-2xl">
                Browse by University
              </h2>
              <Link
                href="/test/browse"
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline"
              >
                View all
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {universities.map((u) => (
                <Link
                  key={u.id}
                  href={`/test/browse/${u.slug}`}
                  className="group rounded-xl border border-neutral-200 bg-white p-4 transition hover:border-emerald-500"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {institutionLogos[u.id] && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={institutionLogos[u.id]}
                          alt={`${u.short_name} logo`}
                          className="h-9 w-auto max-w-[8rem] object-contain"
                        />
                      )}
                      <span className="rounded bg-emerald-50 px-2 py-0.5 font-mono text-xs font-semibold uppercase tracking-wider text-emerald-800">
                        {u.short_name}
                      </span>
                    </div>
                    <LinkPendingArrow className="h-4 w-4 text-neutral-400 group-hover:text-emerald-600" />
                  </div>
                  <h3 className="mt-2.5 font-medium text-neutral-900">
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
        </div>
      )}
    </main>
  );
}
