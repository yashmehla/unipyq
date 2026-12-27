import { requireCrOrModerator } from '@/features/auth/server';
import {
  canUploadToScope,
  getActiveInstituteAdminScopes,
  hasAdminConsoleRole,
  hasAdminRole,
  hasModeratorOrAdminRole,
  isRoleActive,
} from '@/features/auth/permissions';
import { createClient } from '@/lib/supabase/server';
import { UploadForm } from '@/features/resources/components/UploadForm';
import { WithdrawSubmissionButton } from '@/features/resources/components/WithdrawSubmissionButton';
import { StaffWorkspaceNav } from '@/components/layout/StaffWorkspaceNav';
import type { Institute, Resource, SubjectOffering } from '@/types/database';

type EnrichedOffering = SubjectOffering & {
  institute?: { short_name: string } | null;
  programme?: { short_name: string } | null;
  semester?: { number: number } | null;
};

export default async function UploadDashboardPage() {
  const { user, roles } = await requireCrOrModerator();
  const isSuperAdmin = hasAdminRole(roles);
  const isGlobalModerator = roles.some(
    (r) => r.role === 'moderator' && isRoleActive(r)
  );
  const isGlobalStaff = isSuperAdmin || isGlobalModerator;
  const instituteAdminIds = getActiveInstituteAdminScopes(roles)
    .map((r) => r.institute_id)
    .filter((id): id is string => Boolean(id));
  const isInstituteAdmin = !isGlobalStaff && instituteAdminIds.length > 0;
  const canAdmin = hasAdminConsoleRole(roles);
  const canModerate = hasModeratorOrAdminRole(roles);

  const supabase = await createClient();

  let offeringsQuery = supabase
    .from('subject_offerings')
    .select(
      '*, institute:institutes(short_name), programme:programmes(short_name), semester:semesters(number)'
    )
    .eq('is_active', true)
    .order('subject_code');

  if (isInstituteAdmin) {
    offeringsQuery = offeringsQuery.in('institute_id', instituteAdminIds);
  }

  let institutesQuery =
    isGlobalStaff || isInstituteAdmin
      ? supabase
          .from('institutes')
          .select('*')
          .eq('is_active', true)
          .order('name')
      : null;

  if (institutesQuery && isInstituteAdmin) {
    institutesQuery = institutesQuery.in('id', instituteAdminIds);
  }

  const [{ data: rawOfferings }, institutesRes, { data: myUploads }] =
    await Promise.all([
      offeringsQuery,
      institutesQuery ?? Promise.resolve({ data: [] as Institute[] }),
      supabase
        .from('resources')
        .select('*')
        .eq('uploaded_by', user.id)
        .order('created_at', { ascending: false })
        .limit(25),
    ]);

  // Filter strictly using the exact same authorization helper as the upload API
  // so CRs only see subjects in their exact institute, programme, and semester scope
  // and Institute Admins only see subjects in their managed institute(s).
  const allowedOfferings = ((rawOfferings as EnrichedOffering[] | null) ?? []).filter(
    (offering) => {
      const semNum = offering.semester?.number;
      if (!semNum) return false;
      return canUploadToScope(roles, {
        instituteId: offering.institute_id,
        programmeId: offering.programme_id,
        semesterNumber: semNum,
      });
    }
  );

  const allowedInstitutes = (institutesRes.data as Institute[] | null) ?? [];
  const roleLabel = isSuperAdmin
    ? 'Superadmin'
    : isGlobalModerator
      ? 'Global Moderator'
      : isInstituteAdmin
        ? 'Institute Admin'
        : 'CR';

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      <StaffWorkspaceNav
        current="upload"
        canAdmin={canAdmin}
        canModerate={canModerate}
        canUpload={true}
        roleLabel={roleLabel}
      />

      <h1 className="text-2xl font-semibold text-neutral-900">
        {isGlobalStaff
          ? 'Upload Resource'
          : isInstituteAdmin
            ? 'Institute Upload Workspace'
            : 'CR Upload Dashboard'}
      </h1>
      <p className="mt-1 text-sm text-neutral-600">
        {isGlobalStaff
          ? 'Upload PYQs, class notes, or curated YouTube links for any university or institute.'
          : isInstituteAdmin
            ? `Upload PYQs, class notes, or curated YouTube links for ${allowedInstitutes
                .map((inst) => inst.short_name)
                .join(', ') || 'your assigned institute'}.`
            : 'Upload PYQs (PDF), class notes (PDF), or curated YouTube links for your exact assigned semester scope.'}
      </p>

      <div className="mt-6">
        {allowedOfferings.length === 0 ? (
          <div className="rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-6 text-sm text-neutral-600">
            No active subjects match your assigned upload scope yet. Ask your
            Institute Admin or Superadmin to add subjects for your scope.
          </div>
        ) : (
          <UploadForm
            offerings={allowedOfferings}
            institutes={allowedInstitutes}
            canSelectInstitute={isGlobalStaff || isInstituteAdmin}
          />
        )}
      </div>

      <section className="mt-10">
        <h2 className="text-lg font-semibold text-neutral-900">
          Your Recent Submissions
        </h2>
        <p className="mt-0.5 text-xs text-neutral-500">
          Pending or rejected submissions can be withdrawn before approval.
        </p>
        {(myUploads ?? []).length === 0 ? (
          <p className="mt-3 text-sm text-neutral-500">
            You haven&apos;t submitted any resources yet.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {(myUploads as Resource[]).map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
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
                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={`inline-flex w-fit rounded-md px-2 py-0.5 text-xs font-medium capitalize ${
                      item.status === 'approved'
                        ? 'bg-green-50 text-green-800'
                        : item.status === 'rejected' || item.status === 'removed'
                          ? 'bg-red-50 text-red-700'
                          : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {item.status}
                  </span>
                  {(item.status === 'pending' || item.status === 'rejected') && (
                    <WithdrawSubmissionButton
                      resourceId={item.id}
                      title={item.title}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
