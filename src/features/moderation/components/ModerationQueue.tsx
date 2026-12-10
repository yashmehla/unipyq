'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, ExternalLink, Trash2, XCircle } from 'lucide-react';
import type { Resource } from '@/types/database';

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
}

export function ModerationQueue({
  pendingResources,
  openReports,
}: ModerationQueueProps) {
  const router = useRouter();
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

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
        setFeedback(json.error ?? 'Action failed');
      } else {
        setFeedback(`Resource ${action}d.`);
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleReportAction(
    reportId: string,
    status: 'resolved' | 'dismissed'
  ) {
    setBusyId(reportId);
    setFeedback(null);
    try {
      const res = await fetch('/api/reports', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          report_id: reportId,
          status,
          resolution_notes: reasons[reportId] || undefined,
        }),
      });
      if (res.ok) {
        setFeedback(`Report marked ${status}.`);
        router.refresh();
      }
    } finally {
      setBusyId(null);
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
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          {feedback}
        </p>
      )}

      <section>
        <h2 className="text-lg font-semibold text-neutral-900">
          Pending Submissions ({pendingResources.length})
        </h2>
        {pendingResources.length === 0 ? (
          <p className="mt-3 text-sm text-neutral-500">
            No pending submissions in the queue.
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
                      disabled={busyId === r.id}
                      onClick={() => handleResourceAction(r.id, 'reject')}
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700 disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={busyId === r.id}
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
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId === rep.id}
                    onClick={() => handleReportAction(rep.id, 'resolved')}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                  >
                    Mark Resolved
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
      </section>
    </div>
  );
}
