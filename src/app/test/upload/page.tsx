import { requireCrOrModerator } from '@/features/auth/server';
import { createClient } from '@/lib/supabase/server';
import { UploadForm } from '@/features/resources/components/UploadForm';
import type { Institute, Resource, SubjectOffering } from '@/types/database';

type EnrichedOffering = SubjectOffering & {
  institute?: { short_name: string } | null;
  programme?: { short_name: string } | null;
  semester?: { number: number } | null;
};

export default async function UploadDashboardPage() {
  const { user, isMod, crScopes } = await requireCrOrModerator();
  const supabase = await createClient();

  let offeringsQuery = supabase
    .from('subject_offerings')
    .select(
      '*, institute:institutes(short_name), programme:programmes(short_name), semester:semesters(number)'
    )
    .eq('is_active', true)
    .order('subject_code');

  if (!isMod && crScopes.length > 0) {
    const scopeFilters = crScopes
      .map((s) => {
        const parts: string[] = [];
        if (s.institute_id) parts.push(`institute_id.eq.${s.institute_id}`);
        if (s.programme_id) parts.push(`programme_id.eq.${s.programme_id}`);
        return parts.length > 0 ? `and(${parts.join(',')})` : null;
      })
      .filter(Boolean);

    if (scopeFilters.length > 0) {
      offeringsQuery = offeringsQuery.or(scopeFilters.join(','));
    }
  }

  const [{ data: offerings }, { data: institutes }, { data: myUploads }] =
    await Promise.all([
      offeringsQuery,
      isMod
        ? supabase
            .from('institutes')
            .select('*')
            .eq('is_active', true)
            .order('name')
        : Promise.resolve({ data: [] as Institute[] }),
      supabase
        .from('resources')
        .select('*')
        .eq('uploaded_by', user.id)
        .order('created_at', { ascending: false })
        .limit(25),
    ]);

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-semibold text-neutral-900">
        {isMod ? 'Upload Resource' : 'CR Upload Dashboard'}
      </h1>
      <p className="mt-1 text-sm text-neutral-600">
        {isMod
          ? 'Upload PYQs, class notes, or curated YouTube links for any university or institute.'
          : 'Upload PYQs (PDF), class notes (PDF), or curated YouTube links for your assigned scope.'}
      </p>

      <div className="mt-6">
        <UploadForm
          offerings={(offerings as EnrichedOffering[] | null) ?? []}
          institutes={(institutes as Institute[] | null) ?? []}
          canSelectInstitute={isMod}
        />
      </div>

      <section className="mt-10">
        <h2 className="text-lg font-semibold text-neutral-900">
          Your Recent Submissions
        </h2>
        {(myUploads ?? []).length === 0 ? (
          <p className="mt-3 text-sm text-neutral-500">
            You haven&apos;t submitted any resources yet.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {(myUploads as Resource[]).map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-2 rounded-xl border border-neutral-200 bg-white p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="font-medium text-neutral-900">{item.title}</p>
                  <p className="text-xs text-neutral-500">
                    {item.subject_code} &middot; {item.resource_type.toUpperCase()}
                  </p>
                  {item.status === 'rejected' && item.rejection_reason && (
                    <p className="mt-1 text-xs text-red-700">
                      Rejection reason: {item.rejection_reason}
                    </p>
                  )}
                </div>
                <span
                  className={`inline-flex w-fit rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                    item.status === 'approved'
                      ? 'bg-green-50 text-green-800'
                      : item.status === 'rejected' || item.status === 'removed'
                        ? 'bg-red-50 text-red-700'
                        : 'bg-amber-50 text-amber-800'
                  }`}
                >
                  {item.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
