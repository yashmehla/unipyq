import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ArrowRight, Layers } from 'lucide-react';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import {
  getInstituteBySlug,
  getProgrammeBySlug,
  getSemestersByProgramme,
  getUniversityBySlug,
} from '@/features/catalogue/queries';

export const revalidate = 120;

interface Props {
  params: Promise<{
    universitySlug: string;
    instituteSlug: string;
    programmeSlug: string;
  }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { universitySlug, instituteSlug, programmeSlug } = await params;
  const university = await getUniversityBySlug(universitySlug);
  const programme = university
    ? await getProgrammeBySlug(university.id, programmeSlug)
    : null;
  const institute = university
    ? await getInstituteBySlug(university.id, instituteSlug)
    : null;
  return {
    title:
      programme && institute
        ? `${programme.short_name} - ${institute.short_name}`
        : 'Programme Not Found',
  };
}

export default async function ProgrammePage({ params }: Props) {
  const { universitySlug, instituteSlug, programmeSlug } = await params;
  const university = await getUniversityBySlug(universitySlug);
  if (!university) notFound();

  const [institute, programme] = await Promise.all([
    getInstituteBySlug(university.id, instituteSlug),
    getProgrammeBySlug(university.id, programmeSlug),
  ]);
  if (!institute || !programme) notFound();

  const semesters = await getSemestersByProgramme(programme.id);

  return (
    <main className="animate-page-in mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Breadcrumbs
        items={[
          { label: 'Browse', href: '/test/browse' },
          { label: university.short_name, href: `/test/browse/${university.slug}` },
          {
            label: institute.short_name,
            href: `/test/browse/${university.slug}/${institute.slug}`,
          },
          { label: programme.short_name },
        ]}
      />

      <h1 className="text-2xl font-semibold text-neutral-900">
        {programme.name}
      </h1>
      <p className="mt-1 text-sm text-neutral-600">
        {institute.short_name} &middot; {university.short_name}
      </p>

      {semesters.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-neutral-300 p-10 text-center text-sm text-neutral-500">
          No semesters configured for {programme.short_name} yet.
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {semesters.map((sem) => (
            <Link
              key={sem.id}
              href={`/test/browse/${university.slug}/${institute.slug}/${programme.slug}/sem-${sem.number}?sem=${sem.id}`}
              className="group flex flex-col justify-between rounded-xl border border-neutral-200 bg-white p-5 transition duration-150 hover:border-emerald-500 hover:shadow-sm active:scale-[0.99]"
            >
              <div>
                <div className="flex items-center justify-between">
                  <Layers className="h-5 w-5 text-emerald-600" />
                  {sem.scheme && (
                    <span className="rounded bg-neutral-100 px-2 py-0.5 text-xs text-neutral-600">
                      {sem.scheme.code}
                    </span>
                  )}
                </div>
                <h2 className="mt-3 font-medium text-neutral-900">
                  {sem.label}
                </h2>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                View subjects
                <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
