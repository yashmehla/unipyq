import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { Layers } from 'lucide-react';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { LinkPendingArrow } from '@/components/ui/LinkPendingArrow';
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
    <main className="animate-page-in mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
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

      <h1 className="font-serif text-2xl font-medium text-neutral-950 sm:text-3xl">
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
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:mt-6 sm:gap-4 lg:grid-cols-4">
          {semesters.map((sem) => (
            <Link
              key={sem.id}
              href={`/test/browse/${university.slug}/${institute.slug}/${programme.slug}/sem-${sem.number}--${sem.id}`}
              className="group flex flex-col justify-between rounded-xl border border-neutral-200 bg-white p-3.5 transition duration-150 hover:border-emerald-500 hover:shadow-sm active:scale-[0.98] sm:p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-1.5">
                  <Layers className="h-4 w-4 shrink-0 text-emerald-600 sm:h-5 sm:w-5" />
                  {sem.scheme && (
                    <span className="truncate rounded bg-neutral-100 px-1.5 py-0.5 text-[11px] font-medium text-neutral-600 sm:px-2 sm:text-xs">
                      {sem.scheme.code}
                    </span>
                  )}
                </div>
                <h2 className="mt-2.5 text-sm font-semibold leading-snug text-neutral-900 sm:mt-3 sm:text-base">
                  {sem.label}
                </h2>
              </div>
              <span className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 sm:mt-4 sm:text-xs">
                <span className="sm:hidden">Subjects</span>
                <span className="hidden sm:inline">View subjects</span>
                <LinkPendingArrow className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              </span>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
