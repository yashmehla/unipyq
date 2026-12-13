import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { BookOpen, ExternalLink, FileText, Flag, Youtube } from 'lucide-react';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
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

function parseSemesterNumber(semesterSlug: string): number | null {
  const match = /^sem-(\d+)$/.exec(semesterSlug);
  if (!match?.[1]) return null;
  const n = Number(match[1]);
  return Number.isInteger(n) && n >= 1 && n <= 16 ? n : null;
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
  const semNum = parseSemesterNumber(semesterSlug);
  const university = await getUniversityBySlug(universitySlug);
  const programme = university
    ? await getProgrammeBySlug(university.id, programmeSlug)
    : null;
  const subject =
    programme && semNum
      ? await getSubjectOfferingBySlug(programme.id, semNum, subjectSlug)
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

  const semNum = parseSemesterNumber(semesterSlug);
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
    sp.sem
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

  const pyqs = resources.filter((r) => r.resource_type === 'pyq');
  const notes = resources.filter((r) => r.resource_type === 'note');
  const videos = resources.filter((r) => r.resource_type === 'video_link');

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

      {resources.length === 0 ? (
        <div className="mt-10 rounded-xl border border-dashed border-neutral-300 p-10 text-center text-sm text-neutral-500">
          No approved resources for {subject.subject_code} match your filters
          yet.
        </div>
      ) : (
        <div className="mt-8 space-y-10">
          {pyqs.length > 0 && (
            <section>
              <h2 className="flex items-center gap-2 text-lg font-semibold text-neutral-900">
                <FileText className="h-5 w-5 text-emerald-600" />
                Previous Year Question Papers ({pyqs.length})
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {pyqs.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-4 rounded-xl border border-neutral-200 bg-white p-4"
                  >
                    <div>
                      <Link
                        href={`/test/resources/${r.id}`}
                        className="font-medium text-neutral-900 hover:text-emerald-700"
                      >
                        {r.title}
                      </Link>
                      <p className="mt-1 text-xs text-neutral-500">
                        {r.pyq_exam_type?.replace('_', '-').toUpperCase()} &middot;{' '}
                        {r.scope === 'university' ? 'University-wide' : institute.short_name}{' '}
                        {r.session_label ? `· ${r.session_label}` : ''}{' '}
                        {r.exam_year ? `(${r.exam_year})` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/test/resources/${r.id}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
                      >
                        Open
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                      <Link
                        href={`/test/resources/${r.id}#report`}
                        title="Report this resource"
                        className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-red-600"
                      >
                        <Flag className="h-4 w-4" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {notes.length > 0 && (
            <section>
              <h2 className="flex items-center gap-2 text-lg font-semibold text-neutral-900">
                <BookOpen className="h-5 w-5 text-emerald-600" />
                Notes &amp; Study Material ({notes.length})
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {notes.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-4 rounded-xl border border-neutral-200 bg-white p-4"
                  >
                    <div>
                      <Link
                        href={`/test/resources/${r.id}`}
                        className="font-medium text-neutral-900 hover:text-emerald-700"
                      >
                        {r.title}
                      </Link>
                      <p className="mt-1 text-xs text-neutral-500">
                        {r.contributor_name
                          ? `By ${r.contributor_name}`
                          : 'Student contribution'}
                        {r.class_or_teacher_source
                          ? ` · ${r.class_or_teacher_source}`
                          : ''}
                      </p>
                    </div>
                    <Link
                      href={`/test/resources/${r.id}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
                    >
                      Open
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                ))}
              </div>
            </section>
          )}

          {videos.length > 0 && (
            <section>
              <h2 className="flex items-center gap-2 text-lg font-semibold text-neutral-900">
                <Youtube className="h-5 w-5 text-emerald-600" />
                Curated Video Lectures ({videos.length})
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {videos.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-4 rounded-xl border border-neutral-200 bg-white p-4"
                  >
                    <div>
                      <Link
                        href={`/test/resources/${r.id}`}
                        className="font-medium text-neutral-900 hover:text-emerald-700"
                      >
                        {r.title}
                      </Link>
                      {r.youtube_channel && (
                        <p className="mt-1 text-xs text-neutral-500">
                          {r.youtube_channel}
                        </p>
                      )}
                    </div>
                    <Link
                      href={`/test/resources/${r.id}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
                    >
                      Watch
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </main>
  );
}
