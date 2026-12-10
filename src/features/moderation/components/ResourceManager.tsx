'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ExternalLink, Pencil, Save, Trash2, X } from 'lucide-react';
import type { PyqExamType, Resource, ResourceStatus } from '@/types/database';

interface ResourceManagerProps {
  resources: Resource[];
}

interface ResourceEditForm {
  title: string;
  description: string;
  exam_year: string;
  pyq_exam_type: PyqExamType | '';
  session_label: string;
  contributor_name: string;
  class_or_teacher_source: string;
}

const resourceStatuses: ResourceStatus[] = [
  'pending',
  'approved',
  'rejected',
  'removed',
];

const statusClassNames: Record<ResourceStatus, string> = {
  pending: 'bg-amber-50 text-amber-800',
  approved: 'bg-emerald-50 text-emerald-800',
  rejected: 'bg-red-50 text-red-700',
  removed: 'bg-neutral-100 text-neutral-600',
};

function toEditForm(resource: Resource): ResourceEditForm {
  return {
    title: resource.title,
    description: resource.description ?? '',
    exam_year: resource.exam_year?.toString() ?? '',
    pyq_exam_type: resource.pyq_exam_type ?? '',
    session_label: resource.session_label ?? '',
    contributor_name: resource.contributor_name ?? '',
    class_or_teacher_source: resource.class_or_teacher_source ?? '',
  };
}

export function ResourceManager({ resources }: ResourceManagerProps) {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ResourceStatus | 'all'>('all');
  const [page, setPage] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<ResourceEditForm | null>(null);
  const [removalReasons, setRemovalReasons] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    message: string;
    isError: boolean;
  } | null>(null);

  const normalizedSearch = search.trim().toLowerCase();
  const filteredResources = resources.filter((resource) => {
    if (statusFilter !== 'all' && resource.status !== statusFilter) return false;
    if (!normalizedSearch) return true;
    return [
      resource.title,
      resource.subject_code,
      resource.subject_name,
      resource.resource_type,
      resource.contributor_name ?? '',
      resource.class_or_teacher_source ?? '',
    ]
      .join(' ')
      .toLowerCase()
      .includes(normalizedSearch);
  });
  const pageSize = 25;
  const pageCount = Math.max(1, Math.ceil(filteredResources.length / pageSize));
  const pageResources = filteredResources.slice(page * pageSize, (page + 1) * pageSize);

  function startEditing(resource: Resource) {
    setEditingId(resource.id);
    setEditForm(toEditForm(resource));
    setFeedback(null);
  }

  function updateEditForm<K extends keyof ResourceEditForm>(
    key: K,
    value: ResourceEditForm[K]
  ) {
    setEditForm((current) => (current ? { ...current, [key]: value } : current));
  }

  async function saveResource(resource: Resource, event: FormEvent) {
    event.preventDefault();
    if (!editForm) return;

    setBusyId(resource.id);
    setFeedback(null);
    try {
      const payload = {
        resource_id: resource.id,
        title: editForm.title,
        description: editForm.description.trim() || null,
        exam_year: editForm.exam_year ? Number(editForm.exam_year) : null,
        ...(resource.resource_type === 'pyq'
          ? { pyq_exam_type: editForm.pyq_exam_type || null }
          : {}),
        session_label: editForm.session_label.trim() || null,
        contributor_name: editForm.contributor_name.trim() || null,
        class_or_teacher_source: editForm.class_or_teacher_source.trim() || null,
      };
      const response = await fetch('/api/moderation/resources', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setFeedback({
          message: result.error ?? 'Could not save resource changes.',
          isError: true,
        });
        return;
      }

      setFeedback({ message: 'Resource details updated.', isError: false });
      setEditingId(null);
      setEditForm(null);
      router.refresh();
    } catch {
      setFeedback({ message: 'Network error while updating the resource.', isError: true });
    } finally {
      setBusyId(null);
    }
  }

  async function removeResource(resource: Resource) {
    const reason = removalReasons[resource.id]?.trim();
    if (!reason || !window.confirm(`Remove "${resource.title}" from UniPYQ?`)) return;

    setBusyId(resource.id);
    setFeedback(null);
    try {
      const response = await fetch('/api/moderation/resources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resource_id: resource.id,
          action: 'remove',
          reason,
        }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setFeedback({
          message: result.error ?? 'Could not remove the resource.',
          isError: true,
        });
        return;
      }
      setFeedback({
        message: 'Resource removed from UniPYQ and its stored file deleted.',
        isError: false,
      });
      router.refresh();
    } catch {
      setFeedback({ message: 'Network error while removing the resource.', isError: true });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold text-neutral-900">Manage resources</h2>
        <p className="mt-1 text-sm text-neutral-600">
          Search submissions, correct their details, or remove a resource and its stored file.
          Removal keeps an audit record and cannot be undone here.
        </p>
      </div>

      {feedback && (
        <p
          className={`rounded-lg px-3 py-2 text-sm ${
            feedback.isError ? 'bg-red-50 text-red-800' : 'bg-emerald-50 text-emerald-800'
          }`}
          role={feedback.isError ? 'alert' : 'status'}
        >
          {feedback.message}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <label className="sr-only" htmlFor="resource-manager-search">Search resources</label>
        <input
          id="resource-manager-search"
          type="search"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(0);
          }}
          placeholder="Search title, subject, contributor..."
          className="rounded-lg border border-neutral-300 px-3 py-2 text-sm"
        />
        <label className="sr-only" htmlFor="resource-manager-status">Filter by status</label>
        <select
          id="resource-manager-status"
          value={statusFilter}
          onChange={(event) => {
            setStatusFilter(event.target.value as ResourceStatus | 'all');
            setPage(0);
          }}
          className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
        >
          <option value="all">All statuses</option>
          {resourceStatuses.map((status) => (
            <option key={status} value={status}>{status}</option>
          ))}
        </select>
      </div>

      <p className="text-xs text-neutral-500">
        Showing {filteredResources.length === 0 ? 0 : page * pageSize + 1}–
        {Math.min((page + 1) * pageSize, filteredResources.length)} of {filteredResources.length}
      </p>

      {pageResources.length === 0 ? (
        <p className="rounded-xl border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-500">
          No resources match this search and status.
        </p>
      ) : (
        <div className="space-y-3">
          {pageResources.map((resource) => (
            <article
              key={resource.id}
              className="rounded-xl border border-neutral-200 bg-white p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${statusClassNames[resource.status]}`}>
                      {resource.status}
                    </span>
                    <span className="text-xs font-medium uppercase text-neutral-500">
                      {resource.resource_type.replace('_', ' ')}
                    </span>
                  </div>
                  <h3 className="mt-2 break-words font-semibold text-neutral-900">
                    {resource.title}
                  </h3>
                  <p className="mt-1 text-sm text-neutral-600">
                    {resource.subject_code} · {resource.subject_name}
                  </p>
                  <p className="mt-1 text-xs text-neutral-500">
                    {resource.contributor_name ? `By ${resource.contributor_name} · ` : ''}
                    Added {new Date(resource.created_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/test/resources/${resource.id}`}
                    target="_blank"
                    className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
                  >
                    Inspect <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                  {resource.status !== 'removed' && (
                    <button
                      type="button"
                      disabled={busyId === resource.id}
                      onClick={() => startEditing(resource)}
                      className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </button>
                  )}
                </div>
              </div>

              {editingId === resource.id && editForm && (
                <form
                  onSubmit={(event) => saveResource(resource, event)}
                  className="mt-4 grid gap-3 border-t border-neutral-100 pt-4 sm:grid-cols-2"
                >
                  <label className="space-y-1 text-xs font-medium text-neutral-700 sm:col-span-2">
                    <span>Title</span>
                    <input
                      value={editForm.title}
                      onChange={(event) => updateEditForm('title', event.target.value)}
                      required
                      minLength={4}
                      maxLength={160}
                      className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-medium text-neutral-700 sm:col-span-2">
                    <span>Description</span>
                    <textarea
                      value={editForm.description}
                      onChange={(event) => updateEditForm('description', event.target.value)}
                      maxLength={600}
                      rows={3}
                      className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-medium text-neutral-700">
                    <span>Exam year (optional)</span>
                    <input
                      type="number"
                      value={editForm.exam_year}
                      onChange={(event) => updateEditForm('exam_year', event.target.value)}
                      min={1995}
                      max={2100}
                      className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                    />
                  </label>
                  {resource.resource_type === 'pyq' && (
                    <label className="space-y-1 text-xs font-medium text-neutral-700">
                      <span>Exam type</span>
                      <select
                        value={editForm.pyq_exam_type}
                        onChange={(event) =>
                          updateEditForm('pyq_exam_type', event.target.value as PyqExamType | '')
                        }
                        required
                        className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                      >
                        <option value="">Select exam type</option>
                        <option value="mid_sem">Mid-semester</option>
                        <option value="end_sem">End-semester</option>
                        <option value="reappear">Reappear</option>
                        <option value="supplementary">Supplementary</option>
                      </select>
                    </label>
                  )}
                  <label className="space-y-1 text-xs font-medium text-neutral-700">
                    <span>Session label (optional)</span>
                    <input
                      value={editForm.session_label}
                      onChange={(event) => updateEditForm('session_label', event.target.value)}
                      maxLength={40}
                      className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-medium text-neutral-700">
                    <span>Contributor</span>
                    <input
                      value={editForm.contributor_name}
                      onChange={(event) => updateEditForm('contributor_name', event.target.value)}
                      maxLength={100}
                      className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-medium text-neutral-700 sm:col-span-2">
                    <span>Class or teacher source</span>
                    <input
                      value={editForm.class_or_teacher_source}
                      onChange={(event) =>
                        updateEditForm('class_or_teacher_source', event.target.value)
                      }
                      maxLength={120}
                      className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                    />
                  </label>
                  <div className="flex flex-wrap gap-2 sm:col-span-2">
                    <button
                      type="submit"
                      disabled={busyId === resource.id}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      <Save className="h-3.5 w-3.5" />
                      {busyId === resource.id ? 'Saving...' : 'Save changes'}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === resource.id}
                      onClick={() => {
                        setEditingId(null);
                        setEditForm(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
                    >
                      <X className="h-3.5 w-3.5" /> Cancel
                    </button>
                  </div>
                </form>
              )}

              {resource.status !== 'removed' && (
                <div className="mt-4 flex flex-col gap-2 border-t border-neutral-100 pt-4 sm:flex-row">
                  <label className="sr-only" htmlFor={`remove-reason-${resource.id}`}>
                    Reason for removing {resource.title}
                  </label>
                  <input
                    id={`remove-reason-${resource.id}`}
                    value={removalReasons[resource.id] ?? ''}
                    onChange={(event) =>
                      setRemovalReasons((previous) => ({
                        ...previous,
                        [resource.id]: event.target.value,
                      }))
                    }
                    maxLength={500}
                    placeholder="Removal reason (required)"
                    className="min-w-0 flex-1 rounded-lg border border-neutral-300 px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    disabled={busyId === resource.id || !removalReasons[resource.id]?.trim()}
                    onClick={() => removeResource(resource)}
                    className="inline-flex items-center justify-center gap-1 rounded-lg bg-red-700 px-3 py-2 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {busyId === resource.id ? 'Removing...' : 'Delete from UniPYQ'}
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {pageCount > 1 && (
        <div className="flex items-center justify-between border-t border-neutral-200 pt-4">
          <button
            type="button"
            disabled={page === 0}
            onClick={() => setPage((current) => Math.max(0, current - 1))}
            className="rounded-lg border border-neutral-300 px-3 py-2 text-xs font-medium text-neutral-700 disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-xs text-neutral-500">Page {page + 1} of {pageCount}</span>
          <button
            type="button"
            disabled={page + 1 >= pageCount}
            onClick={() => setPage((current) => Math.min(pageCount - 1, current + 1))}
            className="rounded-lg border border-neutral-300 px-3 py-2 text-xs font-medium text-neutral-700 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </section>
  );
}
