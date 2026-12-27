import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { BookMarked } from 'lucide-react';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { LinkPendingArrow } from '@/components/ui/LinkPendingArrow';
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
}

function parseSemesterSlug(semesterSlug: string): {
  semNum: number | null;
  semesterId: string | undefined;
} {
  const match = /^sem-(\d+)(?:--([0-9a-f-]{36}))?$/i.exec(semesterSlug);
  if (!match?.[1]) return { semNum: null, semesterId: undefined };
  const n = Number(match[1]);
  if (!Number.isInteger(n) || n < 1 || n > 16) {
    return { semNum: null, semesterId: undefined };
  }
  return { semNum: n, semesterId: match[2] };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { universitySlug, programmeSlug, semesterSlug } = await params;
  const { semNum } = parseSemesterSlug(semesterSlug);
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

export default async function SemesterSubjectsPage({ params }: Props) {
  const { universitySlug, instituteSlug, programmeSlug, semesterSlug } =
    await params;
  const { semNum, semesterId: selectedSemesterId } = parseSemesterSlug(semesterSlug);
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
          {
            label: programme.short_name,
            href: `/test/browse/${university.slug}/${institute.slug}/${programme.slug}`,
          },
          { label: semesterHeading },
        ]}
      />

      <h1 className="font-serif text-2xl font-medium text-neutral-950 sm:text-3xl">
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
        <div className="mt-4 grid gap-2.5 sm:mt-6 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {subjects.map((sub) => (
            <Link
              key={sub.id}
              href={`/test/browse/${university.slug}/${institute.slug}/${programme.slug}/${semesterSlug}/${sub.slug}`}
              className="group flex items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-3.5 transition duration-150 hover:border-emerald-500 hover:shadow-sm active:scale-[0.98] sm:flex-col sm:items-stretch sm:justify-between sm:p-5"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 sm:justify-between">
                  <BookMarked className="hidden h-5 w-5 shrink-0 text-emerald-600 sm:block" />
                  <span className="inline-block rounded bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800 sm:text-xs">
                    {sub.subject_code}
                  </span>
                </div>
                <h2 className="mt-1.5 line-clamp-2 text-sm font-medium leading-snug text-neutral-900 sm:mt-3 sm:text-base">
                  {sub.subject_name}
                </h2>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-emerald-700 sm:mt-4">
                <span className="hidden sm:inline">Open papers &amp; notes</span>
                <LinkPendingArrow className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              </span>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
