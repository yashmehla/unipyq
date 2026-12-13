'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, ExternalLink, Trash2, XCircle } from 'lucide-react';
import type { Resource } from '@/types/database';
import { ResourceManager } from './ResourceManager';

interface ReportRow {
  id: string;
  resource_id: string;
  reason: string;
  details: string;
  reporter_contact_email: string | null;
  status: string;
  created_at: string;
}

interface ModerationQueueProps {
  pendingResources: Resource[];
  openReports: ReportRow[];
  recentlyApproved: Resource[];
  manageableResources: Resource[];
  queueError: string | null;
}

export function ModerationQueue({
  pendingResources,
  openReports,
  recentlyApproved,
  manageableResources,
  queueError,
}: ModerationQueueProps) {
  const router = useRouter();
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkReason, setBulkReason] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'submissions' | 'reports' | 'resources'>(
    'submissions'
  );
  const [feedback, setFeedback] = useState<{
    message: string;
    isError: boolean;
  } | null>(null);

  async function handleResourceAction(
    resourceId: string,
    action: 'approve' | 'reject' | 'remove'
  ) {
    setBusyId(resourceId);
    setFeedback(null);

    try {
      const res = await fetch('/api/moderation/resources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resource_id: resourceId,
          action,
          reason: reasons[resourceId] || undefined,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({ message: json.error ?? 'Action failed', isError: true });
      } else {
        setFeedback({ message: `Resource ${action}d.`, isError: false });
        router.refresh();
      }
    } catch {
      setFeedback({
        message: 'Network error while updating the resource.',
        isError: true,
      });
    } finally {
      setBusyId(null);
    }
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function toggleSelectAll() {
    if (selectedIds.length === pendingResources.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(pendingResources.map((r) => r.id));
    }
  }

  async function handleBulkAction(action: 'approve' | 'reject') {
    if (selectedIds.length === 0) return;
    if (action === 'reject' && !bulkReason.trim()) {
      setFeedback({
        message: 'Enter a bulk rejection reason before rejecting selected items.',
        isError: true,
      });
      return;
    }

    setBulkBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/moderation/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resource_ids: selectedIds,
          action,
          reason: bulkReason.trim() || undefined,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        succeeded?: number;
        failed?: { id: string; error: string }[];
        error?: string;
      };
      if (!res.ok) {
        setFeedback({
          message: json.error ?? 'Bulk moderation failed.',
          isError: true,
        });
      } else {
        const failedCount = json.failed?.length ?? 0;
        setFeedback({
          message:
            failedCount > 0
              ? `${json.succeeded ?? 0} ${action}d, ${failedCount} failed.`
              : `${json.succeeded ?? selectedIds.length} resource(s) ${action}d.`,
          isError: failedCount > 0,
        });
        setSelectedIds([]);
        setBulkReason('');
        router.refresh();
      }
    } catch {
      setFeedback({
        message: 'Network error during bulk moderation.',
        isError: true,
      });
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleReportAction(
    reportId: string,
    status: 'resolved' | 'dismissed',
    removeResource = false
  ) {
    const resolutionNote = reasons[reportId]?.trim();
    if (removeResource && !resolutionNote) {
      setFeedback({ message: 'Add a reason before removing the reported resource.', isError: true });
      return;
    }
    if (
      removeResource &&
      !window.confirm('Remove this resource from UniPYQ and resolve the report?')
    ) {
      return;
    }

    setBusyId(reportId);
    setFeedback(null);
    try {
      const res = await fetch('/api/reports', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          report_id: reportId,
          status,
          resolution_notes: resolutionNote || undefined,
          remove_resource: removeResource,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (res.ok) {
        setFeedback({
          message: removeResource
            ? 'Resource removed and report resolved.'
            : `Report marked ${status}.`,
          isError: false,
        });
        router.refresh();
      } else {
        setFeedback({
          message: json.error ?? 'Could not update the report.',
          isError: true,
        });
      }
    } catch {
      setFeedback({
        message: 'Network error while updating the report.',
        isError: true,
      });
    } finally {
      setBusyId(null);
    }
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function toggleSelectAll() {
    if (selectedIds.length === pendingResources.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(pendingResources.map((r) => r.id));
    }
  }

  async function handleBulkAction(action: 'approve' | 'reject') {
    if (selectedIds.length === 0) return;
    if (action === 'reject' && !bulkReason.trim()) {
      setFeedback({
        message: 'Enter a bulk rejection reason before rejecting selected items.',
        isError: true,
      });
      return;
    }

    setBulkBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/moderation/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resource_ids: selectedIds,
          action,
          reason: bulkReason.trim() || undefined,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        succeeded?: number;
        failed?: { id: string; error: string }[];
        error?: string;
      };
      if (!res.ok) {
        setFeedback({
          message: json.error ?? 'Bulk moderation failed.',
          isError: true,
        });
      } else {
        const failedCount = json.failed?.length ?? 0;
        setFeedback({
          message:
            failedCount > 0
              ? `${json.succeeded ?? 0} ${action}d, ${failedCount} failed.`
              : `${json.succeeded ?? selectedIds.length} resource(s) ${action}d.`,
          isError: failedCount > 0,
        });
        setSelectedIds([]);
        setBulkReason('');
        router.refresh();
      }
    } catch {
      setFeedback({
        message: 'Network error during bulk moderation.',
        isError: true,
      });
    } finally {
      setBulkBusy(false);
    }
  }

  return (
    <div className="space-y-10">
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
        <strong>Reviewer Guidance:</strong> Reject textbook scans, paid-course
        material, and any PDF containing student roll numbers, phone numbers, or
        private personal info. Queue order: <strong>PYQs → Notes → Links</strong>.
      </div>

      {feedback && (
        <p
          className={`rounded-lg px-3 py-2 text-xs ${
            feedback.isError
              ? 'bg-red-50 text-red-800'
              : 'bg-green-50 text-green-800'
          }`}
          role={feedback.isError ? 'alert' : 'status'}
        >
          {feedback.message}
        </p>
      )}
      {queueError && (
        <p
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
          role="alert"
        >
          Moderation data could not be loaded: {queueError} Apply
          `0007_service_role_grants.sql` in Supabase SQL Editor and verify the
          server uses the `service_role` key.
        </p>
      )}

      <nav className="flex flex-wrap gap-2 border-b border-neutral-200 pb-3" aria-label="Moderation sections">
        {([
          ['submissions', `Submissions (${pendingResources.length})`],
          ['reports', `Reports (${openReports.length})`],
          ['resources', `Manage resources (${manageableResources.length})`],
        ] as const).map(([tab, label]) => (
          <button
            key={tab}
            type="button"
            aria-current={activeTab === tab ? 'page' : undefined}
            onClick={() => setActiveTab(tab)}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              activeTab === tab
                ? 'bg-emerald-700 text-white'
                : 'border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {activeTab === 'submissions' && (
        <>
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-neutral-900">
            Pending Submissions ({pendingResources.length})
          </h2>
          {pendingResources.length > 0 && (
            <button
              type="button"
              onClick={toggleSelectAll}
              className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
            >
              {selectedIds.length === pendingResources.length
                ? 'Deselect all'
                : 'Select all'}
            </button>
          )}
        </div>
        {pendingResources.length > 0 && selectedIds.length > 0 && (
          <div className="mt-3 flex flex-col gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-3 sm:flex-row sm:items-center">
            <span className="text-xs font-semibold text-neutral-700">
              {selectedIds.length} selected
            </span>
            <input
              type="text"
              placeholder="Bulk rejection reason (required for Reject Selected)"
              value={bulkReason}
              onChange={(e) => setBulkReason(e.target.value)}
              className="flex-1 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => handleBulkAction('approve')}
                className="inline-flex items-center gap-1 rounded-lg bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Approve Selected
              </button>
              <button
                type="button"
                disabled={bulkBusy || !bulkReason.trim()}
                onClick={() => handleBulkAction('reject')}
                className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700 disabled:opacity-50"
              >
                <XCircle className="h-3.5 w-3.5" />
                Reject Selected
              </button>
            </div>
          </div>
        )}
        {pendingResources.length === 0 ? (
          <p className="mt-3 text-sm text-neutral-500">
            No pending submissions in the queue. Recently approved items,
            including auto-published PYQs, are listed below.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            {pendingResources.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-neutral-200 bg-white p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(r.id)}
                        onChange={() => toggleSelect(r.id)}
                        aria-label={`Select ${r.title}`}
                        className="h-4 w-4 rounded border-neutral-300 text-emerald-700 focus:ring-emerald-600"
                      />
                      <span className="rounded bg-emerald-50 px-2 py-0.5 font-mono text-xs font-semibold text-emerald-800">
                        {r.resource_type.toUpperCase()}
                      </span>
                      <span className="text-xs font-medium text-neutral-600">
                        {r.subject_code} &middot; {r.subject_name}
                      </span>
                    </div>
                    <h3 className="mt-1.5 font-medium text-neutral-900">
                      {r.title}
                    </h3>
                    {r.youtube_title && (
                      <p className="mt-1 text-xs text-neutral-600">
                        YouTube: {r.youtube_title} ({r.youtube_channel})
                      </p>
                    )}
                    {r.contributor_name && (
                      <p className="mt-1 text-xs text-neutral-500">
                        Contributor: {r.contributor_name}
                        {r.class_or_teacher_source
                          ? ` · ${r.class_or_teacher_source}`
                          : ''}
                      </p>
                    )}
                  </div>

                  <Link
                    href={`/test/resources/${r.id}`}
                    target="_blank"
                    className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
                  >
                    Inspect
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </div>

                <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    placeholder="Reason (required for reject/takedown)"
                    value={reasons[r.id] ?? ''}
                    onChange={(e) =>
                      setReasons((prev) => ({ ...prev, [r.id]: e.target.value }))
                    }
                    className="flex-1 rounded-lg border border-neutral-300 px-3 py-1.5 text-xs"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => handleResourceAction(r.id, 'approve')}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={busyId === r.id || !reasons[r.id]?.trim()}
                      onClick={() => handleResourceAction(r.id, 'reject')}
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700 disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={busyId === r.id || !reasons[r.id]?.trim()}
                      onClick={() => handleResourceAction(r.id, 'remove')}
                      className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Takedown
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="text-lg font-semibold text-neutral-900">
          Recently Approved ({recentlyApproved.length})
        </h2>
        {recentlyApproved.length === 0 ? (
          <p className="mt-3 text-sm text-neutral-500">
            No recently approved submissions.
          </p>
        ) : (
          <div className="mt-4 space-y-2">
            {recentlyApproved.map((resource) => (
              <div
                key={resource.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-neutral-900">
                    {resource.title}
                  </p>
                  <p className="text-xs text-neutral-500">
                    {resource.subject_code} &middot; {resource.subject_name} ·{' '}
                    {resource.resource_type.toUpperCase()} ·{' '}
                    {new Date(resource.created_at).toLocaleDateString()}
                  </p>
                </div>
                <Link
                  href={`/test/resources/${resource.id}`}
                  target="_blank"
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 underline"
                >
                  Inspect <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>
        </>
      )}

      {activeTab === 'reports' && <section>
        <h2 className="text-lg font-semibold text-neutral-900">
          Open Reports ({openReports.length})
        </h2>
        {openReports.length === 0 ? (
          <p className="mt-3 text-sm text-neutral-500">No open reports.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {openReports.map((rep) => (
              <div
                key={rep.id}
                className="rounded-xl border border-neutral-200 bg-white p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded bg-red-50 px-2 py-0.5 text-xs font-semibold uppercase text-red-700">
                    {rep.reason.replace('_', ' ')}
                  </span>
                  <Link
                    href={`/test/resources/${rep.resource_id}`}
                    className="text-xs font-medium text-emerald-700 underline"
                  >
                    View resource
                  </Link>
                </div>
                <p className="mt-2 text-sm text-neutral-800">{rep.details}</p>
                {rep.reporter_contact_email && (
                  <p className="mt-1 text-xs text-neutral-500">
                    Contact: {rep.reporter_contact_email}
                  </p>
                )}
                <label className="mt-3 block">
                  <span className="sr-only">Resolution or removal reason</span>
                  <input
                    type="text"
                    maxLength={500}
                    placeholder="Resolution note (required to remove the resource)"
                    value={reasons[rep.id] ?? ''}
                    onChange={(event) =>
                      setReasons((previous) => ({
                        ...previous,
                        [rep.id]: event.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs"
                  />
                </label>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId === rep.id}
                    onClick={() => handleReportAction(rep.id, 'resolved')}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                  >
                    Resolve (keep resource)
                  </button>
                  <button
                    type="button"
                    disabled={busyId === rep.id || !reasons[rep.id]?.trim()}
                    onClick={() => handleReportAction(rep.id, 'resolved', true)}
                    className="inline-flex items-center gap-1 rounded-lg bg-red-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove resource &amp; resolve
                  </button>
                  <button
                    type="button"
                    disabled={busyId === rep.id}
                    onClick={() => handleReportAction(rep.id, 'dismissed')}
                    className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>}

      {activeTab === 'resources' && (
        <ResourceManager resources={manageableResources} />
      )}
    </div>
  );
}
