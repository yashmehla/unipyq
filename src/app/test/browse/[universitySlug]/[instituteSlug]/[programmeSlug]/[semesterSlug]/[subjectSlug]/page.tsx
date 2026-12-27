import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { SubjectResourceList } from '@/features/student/components/SubjectResourceList';
import {
  getApprovedResourcesForSubject,
  getInstituteBySlug,
  getProgrammeBySlug,
  getSubjectOfferingBySlug,
  getUniversityBySlug,
} from '@/features/catalogue/queries';
import type { PyqExamType, ResourceType } from '@/types/database';

export const revalidate = 120;

interface Props {
  params: Promise<{
    universitySlug: string;
    instituteSlug: string;
    programmeSlug: string;
    semesterSlug: string;
    subjectSlug: string;
  }>;
  searchParams: Promise<{
    sem?: string;
    type?: string;
    exam?: string;
    year?: string;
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

const VALID_TYPES: ResourceType[] = ['pyq', 'note', 'video_link'];
const VALID_EXAMS: PyqExamType[] = [
  'end_sem',
  'mid_sem',
  'reappear',
  'supplementary',
];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { universitySlug, programmeSlug, semesterSlug, subjectSlug } =
    await params;
  const { semNum, semesterId } = parseSemesterSlug(semesterSlug);
  const university = await getUniversityBySlug(universitySlug);
  const programme = university
    ? await getProgrammeBySlug(university.id, programmeSlug)
    : null;
  const subject =
    programme && semNum
      ? await getSubjectOfferingBySlug(programme.id, semNum, subjectSlug, semesterId)
      : null;

  return {
    title: subject
      ? `${subject.subject_code} ${subject.subject_name} - PYQs & Notes`
      : 'Subject Not Found',
    description: subject
      ? `Free PYQs, class notes, and curated videos for ${subject.subject_name} (${subject.subject_code}).`
      : undefined,
  };
}

export default async function SubjectResourcesPage({
  params,
  searchParams,
}: Props) {
  const {
    universitySlug,
    instituteSlug,
    programmeSlug,
    semesterSlug,
    subjectSlug,
  } = await params;
  const sp = await searchParams;

  const { semNum, semesterId } = parseSemesterSlug(semesterSlug);
  if (!semNum) notFound();

  const university = await getUniversityBySlug(universitySlug);
  if (!university) notFound();

  const [institute, programme] = await Promise.all([
    getInstituteBySlug(university.id, instituteSlug),
    getProgrammeBySlug(university.id, programmeSlug),
  ]);
  if (!institute || !programme) notFound();

  const subject = await getSubjectOfferingBySlug(
    programme.id,
    semNum,
    subjectSlug,
    semesterId ?? sp.sem
  );
  if (!subject) notFound();

  const typeFilter = VALID_TYPES.includes(sp.type as ResourceType)
    ? (sp.type as ResourceType)
    : undefined;
  const examFilter = VALID_EXAMS.includes(sp.exam as PyqExamType)
    ? (sp.exam as PyqExamType)
    : undefined;
  const yearFilter = sp.year && /^\d{4}$/.test(sp.year) ? Number(sp.year) : undefined;

  const resources = await getApprovedResourcesForSubject(subject, institute.id, {
    type: typeFilter,
    examType: examFilter,
    year: yearFilter,
  });

  const semQuery = sp.sem ? `?sem=${encodeURIComponent(sp.sem)}` : '';
  const baseHref = `/test/browse/${university.slug}/${institute.slug}/${programme.slug}/${semesterSlug}/${subject.slug}`;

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
          {
            label: `Semester ${semNum}`,
            href: `/test/browse/${university.slug}/${institute.slug}/${programme.slug}/${semesterSlug}${semQuery}`,
          },
          { label: subject.subject_code },
        ]}
      />

      <div className="flex flex-col justify-between gap-4 border-b border-neutral-200 pb-6 sm:flex-row sm:items-end">
        <div>
          <span className="inline-block rounded bg-emerald-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-emerald-800">
            {subject.subject_code}
          </span>
          <h1 className="mt-2 text-2xl font-semibold text-neutral-900 sm:text-3xl">
            {subject.subject_name}
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            {programme.short_name} &middot; Semester {semNum} &middot;{' '}
            {institute.short_name} ({university.short_name})
          </p>
        </div>
      </div>

      {/* PYQ Coverage Matrix */}
      {!typeFilter && !examFilter && !yearFilter && (() => {
        const pyqRows = resources.filter((r) => r.resource_type === 'pyq' && r.exam_year);
        const years = [...new Set(pyqRows.map((r) => r.exam_year as number))].sort((a, b) => b - a).slice(0, 6);
        if (years.length === 0) return null;
        const examCols: { key: PyqExamType; label: string }[] = [
          { key: 'end_sem', label: 'End-Sem' },
          { key: 'mid_sem', label: 'Mid-Sem' },
          { key: 'reappear', label: 'Reappear' },
          { key: 'supplementary', label: 'Supp.' },
        ];
        return (
          <section className="mt-6 rounded-xl border border-neutral-200 bg-white p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              PYQ Coverage by Year
            </h2>
            <div className="mt-2.5 overflow-x-auto">
              <table className="w-full min-w-[24rem] text-left text-xs">
                <thead className="text-neutral-500">
                  <tr className="border-b border-neutral-100">
                    <th className="py-1.5 pr-3 font-medium">Year</th>
                    {examCols.map((col) => (
                      <th key={col.key} className="px-2 py-1.5 text-center font-medium">
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {years.map((yr) => (
                    <tr key={yr}>
                      <td className="py-1.5 pr-3 font-mono font-semibold text-neutral-900">
                        {yr}
                      </td>
                      {examCols.map((col) => {
                        const count = pyqRows.filter(
                          (r) => r.exam_year === yr && r.pyq_exam_type === col.key
                        ).length;
                        return (
                          <td key={col.key} className="px-2 py-1.5 text-center">
                            {count > 0 ? (
                              <Link
                                href={`${baseHref}?type=pyq&exam=${col.key}&year=${yr}`}
                                className="inline-block rounded bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800 hover:bg-emerald-100"
                              >
                                {count}
                              </Link>
                            ) : (
                              <span className="text-neutral-300">-</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })()}

      {/* Filters */}
      <form
        action={baseHref}
        method="GET"
        className="mt-6 flex flex-wrap items-center gap-3"
      >
        <select
          name="type"
          defaultValue={typeFilter ?? ''}
          aria-label="Filter by resource type"
          className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All types</option>
          <option value="pyq">PYQs</option>
          <option value="note">Notes</option>
          <option value="video_link">Video Links</option>
        </select>

        <select
          name="exam"
          defaultValue={examFilter ?? ''}
          aria-label="Filter by exam type"
          className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All exam types</option>
          <option value="end_sem">End-Sem (University)</option>
          <option value="mid_sem">Mid-Sem (Institute)</option>
          <option value="reappear">Reappear</option>
          <option value="supplementary">Supplementary</option>
        </select>

        <input
          type="number"
          name="year"
          defaultValue={yearFilter ?? ''}
          placeholder="Year (e.g. 2024)"
          aria-label="Filter by year"
          className="w-36 rounded-lg border border-neutral-300 px-3 py-2 text-sm"
        />

        <button
          type="submit"
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          Apply
        </button>
        {(typeFilter || examFilter || yearFilter) && (
          <Link
            href={baseHref}
            className="text-sm text-neutral-600 hover:underline"
          >
            Reset
          </Link>
        )}
      </form>

      <SubjectResourceList
        subjectId={subject.id}
        subjectCode={subject.subject_code}
        instituteShortName={institute.short_name}
        resources={resources}
        hasFilters={Boolean(typeFilter || examFilter || yearFilter)}
      />
    </main>
  );
}
