import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowRight, Building2 } from 'lucide-react';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { getUniversities } from '@/features/catalogue/queries';
import { getInstitutionLogos } from '@/lib/platform-settings';

export const revalidate = 120;

export const metadata: Metadata = {
  title: 'Browse Universities',
  description: 'Browse universities and institutes on UniPYQ.',
};

export default async function BrowseUniversitiesPage() {
  const [universities, institutionLogos] = await Promise.all([
    getUniversities(),
    getInstitutionLogos(),
  ]);

  return (
    <main className="animate-page-in mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Breadcrumbs items={[{ label: 'Browse' }]} />

      <h1 className="font-serif text-2xl font-medium text-neutral-950 sm:text-3xl">
        Select a University
      </h1>
      <p className="mt-1 text-sm text-neutral-600">
        Choose your university to explore institutes, programmes, semesters, and
        subjects.
      </p>

      {universities.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-neutral-300 p-10 text-center text-sm text-neutral-500">
          No universities are published in the catalogue yet. Run the Supabase
          migrations and seed script to populate the catalogue.
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {universities.map((u) => (
            <Link
              key={u.id}
              href={`/test/browse/${u.slug}`}
              className="group flex flex-col justify-between rounded-xl border border-neutral-200 bg-white p-5 transition duration-150 hover:border-emerald-500 hover:shadow-sm active:scale-[0.99]"
            >
              <div>
                <div className="flex items-center justify-between">
                  {institutionLogos[u.id] ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={institutionLogos[u.id]}
                      alt={`${u.short_name} logo`}
                      className="h-8 w-8 rounded-md object-contain bg-white p-0.5 border border-neutral-200"
                    />
                  ) : (
                    <Building2 className="h-5 w-5 text-emerald-600" />
                  )}
                  <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                    {u.short_name}
                  </span>
                </div>
                <h2 className="mt-3 font-medium text-neutral-900">{u.name}</h2>
                {u.city && (
                  <p className="mt-1 text-xs text-neutral-500">
                    {u.city}
                    {u.state ? `, ${u.state}` : ''}
                  </p>
                )}
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                View institutes
                <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      )}

      <div className="mt-8 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs text-neutral-600 flex flex-wrap items-center justify-between gap-2">
        <span>Don&apos;t see your college or institute in the catalogue yet?</span>
        <Link
          href="/test/onboarding/institute"
          className="font-medium text-emerald-700 hover:underline"
        >
          Request institute onboarding &rarr;
        </Link>
      </div>
    </main>
  );
}
