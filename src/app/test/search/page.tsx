import Link from 'next/link';
import type { Metadata } from 'next';
import { BookMarked, FileText, Search } from 'lucide-react';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { LinkPendingArrow } from '@/components/ui/LinkPendingArrow';
import {
  getUniversities,
  searchCatalogueAndResources,
} from '@/features/catalogue/queries';
import type { PyqExamType, ResourceType } from '@/types/database';

export const metadata: Metadata = {
  title: 'Search PYQs, Notes & Subjects',
};

interface Props {
  searchParams: Promise<{
    q?: string;
    university?: string;
    type?: string;
    exam?: string;
  }>;
}

export default async function SearchPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = sp.q ?? '';
  const universityId = sp.university || undefined;
  const resourceType =
    sp.type === 'pyq' || sp.type === 'note' || sp.type === 'video_link'
      ? (sp.type as ResourceType)
      : undefined;
  const examType =
    sp.exam === 'end_sem' ||
    sp.exam === 'mid_sem' ||
    sp.exam === 'reappear' ||
    sp.exam === 'supplementary'
      ? (sp.exam as PyqExamType)
      : undefined;

  const [universities, results] = await Promise.all([
    getUniversities(),
    searchCatalogueAndResources({ q, universityId, resourceType, examType }),
  ]);

  return (
    <main className="animate-page-in mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <Breadcrumbs items={[{ label: 'Search' }]} />

      <h1 className="font-serif text-2xl font-medium text-neutral-950 sm:text-3xl">
        Search Archive
      </h1>
      <p className="mt-1 text-sm text-neutral-600">
        Search by subject code (e.g. &ldquo;CS301&rdquo;), initials (e.g.
        &ldquo;COA&rdquo;, &ldquo;DSA&rdquo;), subject name, or paper title.
      </p>

      <form
        action="/test/search"
        method="GET"
        className="mt-6 grid gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4 sm:grid-cols-5"
      >
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Code or title (e.g. CS301, DSA)..."
            className="w-full rounded-lg border border-neutral-300 bg-white py-2 pl-9 pr-3 text-sm"
          />
        </div>

        <select
          name="university"
          defaultValue={universityId ?? ''}
          aria-label="University"
          className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All universities</option>
          {universities.map((u) => (
            <option key={u.id} value={u.id}>
              {u.short_name}
            </option>
          ))}
        </select>

        <select
          name="type"
          defaultValue={resourceType ?? ''}
          aria-label="Resource type"
          className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All types</option>
          <option value="pyq">PYQs</option>
          <option value="note">Notes</option>
          <option value="video_link">Video Links</option>
        </select>

        <button
          type="submit"
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          Search
        </button>
      </form>

      <div className="mt-8 space-y-10">
        <section>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-neutral-900">
            <BookMarked className="h-5 w-5 text-emerald-600" />
            Matching Subjects ({results.subjects.length})
          </h2>
          {results.subjects.length === 0 ? (
            <p className="mt-3 text-sm text-neutral-500">
              No matching subjects found.
            </p>
          ) : (
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {results.subjects.map((sub) => {
                const href =
                  sub.university && sub.institute && sub.programme && sub.semester
                    ? `/test/browse/${sub.university.slug}/${sub.institute.slug}/${sub.programme.slug}/sem-${sub.semester.number}--${sub.semester.id}/${sub.slug}`
                    : '/test/browse';

                return (
                  <Link
                    key={sub.id}
                    href={href}
                    className="group rounded-xl border border-neutral-200 bg-white p-4 transition hover:border-emerald-500"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded bg-emerald-50 px-2 py-0.5 font-mono text-xs font-medium text-emerald-800">
                        {sub.subject_code}
                      </span>
                      <LinkPendingArrow className="h-3.5 w-3.5 text-neutral-400 group-hover:text-emerald-600" />
                    </div>
                    <h3 className="mt-2 font-medium text-neutral-900">
                      {sub.subject_name}
                    </h3>
                    <p className="mt-1 text-xs text-neutral-500">
                      {sub.programme?.short_name}{' '}
                      {sub.semester ? `· Sem ${sub.semester.number}` : ''}
                    </p>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <section>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-neutral-900">
            <FileText className="h-5 w-5 text-emerald-600" />
            Matching Resources ({results.resources.length})
          </h2>
          {results.resources.length === 0 ? (
            <p className="mt-3 text-sm text-neutral-500">
              No matching approved resources found.
            </p>
          ) : (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {results.resources.map((r) => (
                <Link
                  key={r.id}
                  href={`/test/resources/${r.id}`}
                  className="group rounded-xl border border-neutral-200 bg-white p-4 transition hover:border-emerald-500"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-medium text-emerald-800">
                      {r.subject_code}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs uppercase text-neutral-500">
                      <span>{r.resource_type.replace('_', ' ')}</span>
                      <LinkPendingArrow className="h-3 w-3 text-neutral-400 group-hover:text-emerald-600" />
                    </span>
                  </div>
                  <h3 className="mt-1.5 font-medium text-neutral-900">
                    {r.title}
                  </h3>
                  <p className="mt-1 text-xs text-neutral-500">
                    {r.subject_name}
                    {r.exam_year ? ` · ${r.exam_year}` : ''}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
