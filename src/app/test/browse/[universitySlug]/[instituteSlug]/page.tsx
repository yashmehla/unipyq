import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { BookOpen } from 'lucide-react';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { LinkPendingArrow } from '@/components/ui/LinkPendingArrow';
import {
  getInstituteBySlug,
  getProgrammesByUniversity,
  getUniversityBySlug,
} from '@/features/catalogue/queries';

export const revalidate = 120;

interface Props {
  params: Promise<{ universitySlug: string; instituteSlug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { universitySlug, instituteSlug } = await params;
  const university = await getUniversityBySlug(universitySlug);
  const institute = university
    ? await getInstituteBySlug(university.id, instituteSlug)
    : null;
  return {
    title: institute
      ? `${institute.short_name} (${university?.short_name})`
      : 'Institute Not Found',
  };
}

export default async function InstitutePage({ params }: Props) {
  const { universitySlug, instituteSlug } = await params;
  const university = await getUniversityBySlug(universitySlug);
  if (!university) notFound();

  const [institute, programmes] = await Promise.all([
    getInstituteBySlug(university.id, instituteSlug),
    getProgrammesByUniversity(university.id),
  ]);
  if (!institute) notFound();

  return (
    <main className="animate-page-in mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Breadcrumbs
        items={[
          { label: 'Browse', href: '/test/browse' },
          { label: university.short_name, href: `/test/browse/${university.slug}` },
          { label: institute.short_name },
        ]}
      />

      <h1 className="font-serif text-2xl font-medium text-neutral-950 sm:text-3xl">
        {institute.short_name} · {institute.name}
      </h1>
      <p className="mt-1 text-sm text-neutral-600">
        Select your programme to browse semesters and subjects.
      </p>

      {programmes.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-neutral-300 p-10 text-center text-sm text-neutral-500">
          No programmes added yet.
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {programmes.map((prog) => (
            <Link
              key={prog.id}
              href={`/test/browse/${university.slug}/${institute.slug}/${prog.slug}`}
              className="group flex flex-col justify-between rounded-xl border border-neutral-200 bg-white p-5 transition duration-150 hover:border-emerald-500 hover:shadow-sm active:scale-[0.99]"
            >
              <div>
                <div className="flex items-center justify-between">
                  <BookOpen className="h-5 w-5 text-emerald-600" />
                  <span className="text-xs font-medium text-neutral-500">
                    {prog.duration_semesters} Semesters
                  </span>
                </div>
                <h2 className="mt-3 font-medium text-neutral-900">
                  {prog.short_name}
                </h2>
                <p className="mt-1 text-xs text-neutral-500">{prog.name}</p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                View semesters
                <LinkPendingArrow className="h-3.5 w-3.5" />
              </span>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
