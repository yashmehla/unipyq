import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ArrowRight, GraduationCap } from 'lucide-react';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import {
  getInstitutesByUniversity,
  getUniversityBySlug,
} from '@/features/catalogue/queries';
import { getInstitutionLogos } from '@/lib/platform-settings';

export const revalidate = 120;

interface Props {
  params: Promise<{ universitySlug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { universitySlug } = await params;
  const univ = await getUniversityBySlug(universitySlug);
  return {
    title: univ ? `${univ.short_name} - Institutes` : 'University Not Found',
  };
}

export default async function UniversityPage({ params }: Props) {
  const { universitySlug } = await params;
  const university = await getUniversityBySlug(universitySlug);
  if (!university) notFound();

  const [institutes, institutionLogos] = await Promise.all([
    getInstitutesByUniversity(university.id),
    getInstitutionLogos(),
  ]);

  return (
    <main className="animate-page-in mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Breadcrumbs
        items={[
          { label: 'Browse', href: '/test/browse' },
          { label: university.short_name },
        ]}
      />

      <div className="flex items-center gap-3">
        {institutionLogos[university.id] && (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={institutionLogos[university.id]}
            alt={`${university.short_name} logo`}
            className="h-11 w-11 rounded-lg border border-neutral-200 bg-white object-contain p-1"
          />
        )}
        <div>
          <h1 className="font-serif text-2xl font-medium text-neutral-950 sm:text-3xl">
            {university.name}
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Select an affiliated institute or college.
          </p>
        </div>
      </div>

      {institutes.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-neutral-300 p-10 text-center text-sm text-neutral-500">
          No institutes added for {university.short_name} yet.
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {institutes.map((inst) => (
            <Link
              key={inst.id}
              href={`/test/browse/${university.slug}/${inst.slug}`}
              className="group flex flex-col justify-between rounded-xl border border-neutral-200 bg-white p-5 transition duration-150 hover:border-emerald-500 hover:shadow-sm active:scale-[0.99]"
            >
              <div>
                <div className="flex items-center justify-between">
                  {institutionLogos[inst.id] ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={institutionLogos[inst.id]}
                      alt={`${inst.short_name} logo`}
                      className="h-8 w-8 rounded-md border border-neutral-200 bg-white object-contain p-0.5"
                    />
                  ) : (
                    <GraduationCap className="h-5 w-5 text-emerald-600" />
                  )}
                  <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                    {inst.short_name}
                  </span>
                </div>
                <h2 className="mt-3 font-medium text-neutral-900">
                  {inst.name}
                </h2>
                {inst.city && (
                  <p className="mt-1 text-xs text-neutral-500">{inst.city}</p>
                )}
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                View programmes
                <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
