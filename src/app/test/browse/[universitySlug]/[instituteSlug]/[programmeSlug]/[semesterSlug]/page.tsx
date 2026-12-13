import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ArrowRight, BookMarked } from 'lucide-react';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import {
  getInstituteBySlug,
  getProgrammeBySlug,
  getSemesterById,
  getSubjectOfferingsForSemester,
  getUniversityBySlug,
} from '@/features/catalogue/queries';

export const revalidate = 120;

interface Props {
  params: Promise<{
    universitySlug: string;
    instituteSlug: string;
    programmeSlug: string;
    semesterSlug: string;
  }>;
  searchParams: Promise<{
    sem?: string;
  }>;
}

function parseSemesterNumber(semesterSlug: string): number | null {
  const match = /^sem-(\d+)$/.exec(semesterSlug);
  if (!match?.[1]) return null;
  const n = Number(match[1]);
  return Number.isInteger(n) && n >= 1 && n <= 16 ? n : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { universitySlug, programmeSlug, semesterSlug } = await params;
  const semNum = parseSemesterNumber(semesterSlug);
  const university = await getUniversityBySlug(universitySlug);
  const programme = university
    ? await getProgrammeBySlug(university.id, programmeSlug)
    : null;
  return {
    title:
      programme && semNum
        ? `${programme.short_name} Semester ${semNum}`
        : 'Semester Not Found',
  };
}

export default async function SemesterSubjectsPage({ params, searchParams }: Props) {
  const { universitySlug, instituteSlug, programmeSlug, semesterSlug } =
    await params;
  const { sem: selectedSemesterId } = await searchParams;
  const semNum = parseSemesterNumber(semesterSlug);
  if (!semNum) notFound();

  const university = await getUniversityBySlug(universitySlug);
  if (!university) notFound();

  const [institute, programme] = await Promise.all([
    getInstituteBySlug(university.id, instituteSlug),
    getProgrammeBySlug(university.id, programmeSlug),
  ]);
  if (!institute || !programme) notFound();

  const [subjects, selectedSemester] = await Promise.all([
    getSubjectOfferingsForSemester(
      programme.id,
      semNum,
      institute.id,
      selectedSemesterId
    ),
    selectedSemesterId ? getSemesterById(selectedSemesterId) : Promise.resolve(null),
  ]);

  const semesterHeading = selectedSemester?.label ?? `Semester ${semNum}`;
  const semQuery = selectedSemesterId ? `?sem=${encodeURIComponent(selectedSemesterId)}` : '';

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
          {
            label: programme.short_name,
            href: `/test/browse/${university.slug}/${institute.slug}/${programme.slug}`,
          },
          { label: semesterHeading },
        ]}
      />

      <h1 className="text-2xl font-semibold text-neutral-900">
        {programme.short_name} · {semesterHeading}
      </h1>
      <p className="mt-1 text-sm text-neutral-600">
        {institute.short_name} &middot; {university.short_name}
      </p>

      {subjects.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-neutral-300 p-10 text-center text-sm text-neutral-500">
          No subjects listed for {semesterHeading} yet.
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {subjects.map((sub) => (
            <Link
              key={sub.id}
              href={`/test/browse/${university.slug}/${institute.slug}/${programme.slug}/${semesterSlug}/${sub.slug}${semQuery}`}
              className="group flex flex-col justify-between rounded-xl border border-neutral-200 bg-white p-5 transition duration-150 hover:border-emerald-500 hover:shadow-sm active:scale-[0.99]"
            >
              <div>
                <div className="flex items-center justify-between">
                  <BookMarked className="h-5 w-5 text-emerald-600" />
                  <span className="rounded bg-emerald-50 px-2 py-0.5 font-mono text-xs font-medium text-emerald-800">
                    {sub.subject_code}
                  </span>
                </div>
                <h2 className="mt-3 font-medium text-neutral-900">
                  {sub.subject_name}
                </h2>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                Open papers &amp; notes
                <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
