'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Download,
  ExternalLink,
  GitMerge,
  Search,
  Trash2,
  UserPlus,
  Users,
  FileSearch,
  ScrollText,
} from 'lucide-react';

interface OfferingSummary {
  id: string;
  subject_code: string;
  subject_name: string;
  canonical_subject_id: string;
  institute?: { short_name: string } | null;
  programme?: { short_name: string } | null;
  semester?: { number: number } | null;
}

interface AdminUserRow {
  id: string;
  email: string;
  created_at: string;
  last_sign_in_at: string | null;
}

interface AuditLogRow {
  id: string;
  actor_user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

interface ResourceSearchRow {
  id: string;
  title: string;
  resource_type: string;
  status: string;
  subject_code: string;
  subject_name: string;
  exam_year: number | null;
  created_at: string;
}

export type OpTab = 'users' | 'resources' | 'audit' | 'maintenance';

interface AdminOperationsPanelProps {
  subjectOfferings: OfferingSummary[];
  expiredSessionsCount: number;
  controlledTab?: OpTab;
}

export function AdminOperationsPanel({
  subjectOfferings,
  expiredSessionsCount,
  controlledTab,
}: AdminOperationsPanelProps) {
  const [internalTab, setActiveTab] = useState<OpTab>(controlledTab ?? 'users');
  const activeTab = controlledTab ?? internalTab;
  const [feedback, setFeedback] = useState<{
    message: string;
    isError: boolean;
  } | null>(null);

  // Users state
  const [userQuery, setUserQuery] = useState('');
  const [userPage, setUserPage] = useState(1);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [usersLoaded, setUsersLoaded] = useState(false);
  const [userBusy, setUserBusy] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newFullName, setNewFullName] = useState('');

  // Resources search state
  const [resQuery, setResQuery] = useState('');
  const [resStatus, setResStatus] = useState('');
  const [resType, setResType] = useState('');
  const [resPage, setResPage] = useState(1);
  const [resTotal, setResTotal] = useState(0);
  const [resources, setResources] = useState<ResourceSearchRow[]>([]);
  const [resLoaded, setResLoaded] = useState(false);
  const [resBusy, setResBusy] = useState(false);

  // Audit logs state
  const [auditAction, setAuditAction] = useState('');
  const [auditEntity, setAuditEntity] = useState('');
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [auditLoaded, setAuditLoaded] = useState(false);
  const [auditBusy, setAuditBusy] = useState(false);

  // Maintenance & equivalence state
  const [sessionsCount, setSessionsCount] = useState(expiredSessionsCount);
  const [cleanupBusy, setCleanupBusy] = useState(false);
  const [sourceOfferingId, setSourceOfferingId] = useState('');
  const [targetOfferingId, setTargetOfferingId] = useState('');
  const [mergeNotes, setMergeNotes] = useState('');
  const [mergeBusy, setMergeBusy] = useState(false);

  async function searchUsers(page = 1) {
    setUserBusy(true);
    setFeedback(null);
    try {
      const params = new URLSearchParams();
      if (userQuery.trim()) params.set('q', userQuery.trim());
      params.set('page', String(page));
      const res = await fetch(`/api/admin/users?${params.toString()}`);
      const json = (await res.json()) as {
        users?: AdminUserRow[];
        page?: number;
        error?: string;
      };
      if (!res.ok) {
        setFeedback({ message: json.error ?? 'Failed to load users', isError: true });
      } else {
        setUsers(json.users ?? []);
        setUserPage(json.page ?? page);
        setUsersLoaded(true);
      }
    } catch {
      setFeedback({ message: 'Network error while searching users', isError: true });
    } finally {
      setUserBusy(false);
    }
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setUserBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: newEmail.trim(),
          password: newPassword,
          full_name: newFullName.trim(),
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        user?: { email?: string };
        error?: string;
      };
      if (!res.ok) {
        setFeedback({ message: json.error ?? 'Failed to create user', isError: true });
      } else {
        setFeedback({
          message: `Created confirmed account for ${json.user?.email ?? newEmail}.`,
          isError: false,
        });
        setNewEmail('');
        setNewPassword('');
        setNewFullName('');
        await searchUsers(1);
      }
    } catch {
      setFeedback({ message: 'Network error while creating user', isError: true });
    } finally {
      setUserBusy(false);
    }
  }

  async function handleDeleteUser(userId: string, email: string) {
    if (!window.confirm(`Permanently delete account ${email}? This cannot be undone.`)) {
      return;
    }
    setUserBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({ message: json.error ?? 'Failed to delete user', isError: true });
      } else {
        setFeedback({ message: `Deleted account ${email}.`, isError: false });
        setUsers((prev) => prev.filter((u) => u.id !== userId));
      }
    } catch {
      setFeedback({ message: 'Network error while deleting user', isError: true });
    } finally {
      setUserBusy(false);
    }
  }

  async function searchResources(page = 1) {
    setResBusy(true);
    setFeedback(null);
    try {
      const params = new URLSearchParams();
      if (resQuery.trim()) params.set('q', resQuery.trim());
      if (resStatus) params.set('status', resStatus);
      if (resType) params.set('type', resType);
      params.set('page', String(page));
      const res = await fetch(`/api/admin/resources?${params.toString()}`);
      const json = (await res.json()) as {
        resources?: ResourceSearchRow[];
        total?: number;
        page?: number;
        error?: string;
      };
      if (!res.ok) {
        setFeedback({ message: json.error ?? 'Failed to search resources', isError: true });
      } else {
        setResources(json.resources ?? []);
        setResTotal(json.total ?? 0);
        setResPage(json.page ?? page);
        setResLoaded(true);
      }
    } catch {
      setFeedback({ message: 'Network error while searching resources', isError: true });
    } finally {
      setResBusy(false);
    }
  }

  async function fetchAuditLogs() {
    setAuditBusy(true);
    setFeedback(null);
    try {
      const params = new URLSearchParams();
      if (auditAction.trim()) params.set('action', auditAction.trim());
      if (auditEntity.trim()) params.set('entityType', auditEntity.trim());
      params.set('limit', '100');
      const res = await fetch(`/api/admin/audit-logs?${params.toString()}`);
      const json = (await res.json()) as { logs?: AuditLogRow[]; error?: string };
      if (!res.ok) {
        setFeedback({ message: json.error ?? 'Failed to load audit logs', isError: true });
      } else {
        setAuditLogs(json.logs ?? []);
        setAuditLoaded(true);
      }
    } catch {
      setFeedback({ message: 'Network error while loading audit logs', isError: true });
    } finally {
      setAuditBusy(false);
    }
  }

  function downloadAuditExport(format: 'csv' | 'json') {
    const params = new URLSearchParams();
    if (auditAction.trim()) params.set('action', auditAction.trim());
    if (auditEntity.trim()) params.set('entityType', auditEntity.trim());
    params.set('limit', '500');
    params.set('format', format);
    window.open(`/api/admin/audit-logs?${params.toString()}`, '_blank');
  }

  async function handleCleanupSessions() {
    setCleanupBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/cleanup-sessions', { method: 'POST' });
      const json = (await res.json()) as {
        cleanedSessions?: number;
        deletedFiles?: number;
        error?: string;
      };
      if (!res.ok) {
        setFeedback({ message: json.error ?? 'Cleanup failed', isError: true });
      } else {
        setSessionsCount(0);
        setFeedback({
          message: `Cleaned ${json.cleanedSessions ?? 0} expired upload session(s) and deleted ${json.deletedFiles ?? 0} orphan file(s).`,
          isError: false,
        });
      }
    } catch {
      setFeedback({ message: 'Network error during session cleanup', isError: true });
    } finally {
      setCleanupBusy(false);
    }
  }

  async function handleMergeEquivalence(e: React.FormEvent) {
    e.preventDefault();
    const targetOffering = subjectOfferings.find((o) => o.id === targetOfferingId);
    if (!sourceOfferingId || !targetOffering) {
      setFeedback({ message: 'Select both source and target subject offerings.', isError: true });
      return;
    }
    if (sourceOfferingId === targetOfferingId) {
      setFeedback({ message: 'Source and target offerings must be different.', isError: true });
      return;
    }

    setMergeBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/equivalences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source_offering_id: sourceOfferingId,
          target_canonical_subject_id: targetOffering.canonical_subject_id,
          notes: mergeNotes.trim() || undefined,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({ message: json.error ?? 'Merge failed', isError: true });
      } else {
        setFeedback({
          message: 'Subject offerings merged under the target canonical subject.',
          isError: false,
        });
        setSourceOfferingId('');
        setTargetOfferingId('');
        setMergeNotes('');
      }
    } catch {
      setFeedback({ message: 'Network error while merging offerings', isError: true });
    } finally {
      setMergeBusy(false);
    }
  }

  const tabMeta: Record<OpTab, { title: string; subtitle: string }> = {
    users: {
      title: 'User Accounts',
      subtitle: 'Search users, create confirmed accounts, or delete accounts.',
    },
    resources: {
      title: 'Resource Search',
      subtitle: 'Search and filter across all uploaded resources server-side.',
    },
    audit: {
      title: 'Audit Logs & Exports',
      subtitle: 'Filter admin actions and export CSV or JSON logs.',
    },
    maintenance: {
      title: 'Cleanup & Subject Merging',
      subtitle: 'Clean expired upload sessions and merge equivalent subject offerings.',
    },
  };

  return (
    <section className={controlledTab ? 'rounded-xl border border-neutral-200 bg-white p-6' : 'mt-10 rounded-2xl border border-neutral-200 bg-white p-6'}>
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-neutral-900">
            {controlledTab ? tabMeta[activeTab].title : 'Superadmin Operations'}
          </h2>
          <p className="mt-1 text-xs text-neutral-500">
            {controlledTab
              ? tabMeta[activeTab].subtitle
              : 'User lifecycle, full server-side resource search, audit log exports, session cleanup, and subject equivalences.'}
          </p>
        </div>

        {!controlledTab && (
        <div className="flex flex-wrap gap-2">
          {([
            ['users', 'Users', Users],
            ['resources', 'Resource Search', FileSearch],
            ['audit', 'Audit Logs', ScrollText],
            ['maintenance', 'Cleanup & Merge', GitMerge],
          ] as const).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                activeTab === id
                  ? 'bg-emerald-700 text-white'
                  : 'border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>
        )}
      </div>

      {feedback && (
        <p
          role="alert"
          className={`mt-4 rounded-lg border px-3 py-2 text-xs ${
            feedback.isError
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-green-200 bg-green-50 text-green-800'
          }`}
        >
          {feedback.message}
        </p>
      )}

      {activeTab === 'users' && (
        <div className="mt-5 space-y-6">
          <form
            onSubmit={handleCreateUser}
            className="rounded-xl border border-neutral-200 bg-neutral-50 p-4"
          >
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-neutral-900">
              <UserPlus className="h-4 w-4" />
              Create User Account
            </h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-4">
              <input
                type="text"
                required
                placeholder="Full name"
                value={newFullName}
                onChange={(e) => setNewFullName(e.target.value)}
                className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs"
              />
              <input
                type="email"
                required
                placeholder="Email address"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs"
              />
              <input
                type="password"
                required
                minLength={8}
                placeholder="Initial password (min 8 chars)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={userBusy}
                className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                Create User
              </button>
            </div>
          </form>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                placeholder="Search users by email or ID..."
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                className="flex-1 rounded-lg border border-neutral-300 px-3 py-2 text-xs"
              />
              <button
                type="button"
                disabled={userBusy}
                onClick={() => searchUsers(1)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
              >
                <Search className="h-3.5 w-3.5" />
                {usersLoaded ? 'Search Users' : 'Load Users'}
              </button>
            </div>

            {usersLoaded && (
              <div className="mt-3 overflow-x-auto rounded-xl border border-neutral-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-neutral-50 text-neutral-600">
                    <tr>
                      <th className="px-3 py-2 font-medium">Email</th>
                      <th className="px-3 py-2 font-medium">User ID</th>
                      <th className="px-3 py-2 font-medium">Last Sign In</th>
                      <th className="px-3 py-2 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {users.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-3 py-4 text-center text-neutral-500">
                          No users matched on page {userPage}.
                        </td>
                      </tr>
                    ) : (
                      users.map((u) => (
                        <tr key={u.id}>
                          <td className="px-3 py-2 font-medium text-neutral-900">
                            {u.email}
                          </td>
                          <td className="px-3 py-2 font-mono text-neutral-500">
                            {u.id}
                          </td>
                          <td className="px-3 py-2 text-neutral-500">
                            {u.last_sign_in_at
                              ? new Date(u.last_sign_in_at).toLocaleDateString()
                              : 'Never'}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <button
                              type="button"
                              disabled={userBusy}
                              onClick={() => handleDeleteUser(u.id, u.email)}
                              className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                            >
                              <Trash2 className="h-3 w-3" />
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
                <div className="flex items-center justify-between border-t border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-neutral-600">
                  <span>Page {userPage}</span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={userBusy || userPage <= 1}
                      onClick={() => searchUsers(userPage - 1)}
                      className="rounded border border-neutral-200 bg-white px-2 py-1 disabled:opacity-50"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={userBusy || users.length < 50}
                      onClick={() => searchUsers(userPage + 1)}
                      className="rounded border border-neutral-200 bg-white px-2 py-1 disabled:opacity-50"
                    >
                      Next
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'resources' && (
        <div className="mt-5 space-y-4">
          <div className="grid gap-2 sm:grid-cols-4">
            <input
              type="text"
              placeholder="Title, subject code, or name..."
              value={resQuery}
              onChange={(e) => setResQuery(e.target.value)}
              className="rounded-lg border border-neutral-300 px-3 py-2 text-xs sm:col-span-2"
            />
            <select
              value={resStatus}
              onChange={(e) => setResStatus(e.target.value)}
              className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs"
            >
              <option value="">All statuses</option>
              <option value="approved">Approved</option>
              <option value="pending">Pending</option>
              <option value="rejected">Rejected</option>
              <option value="removed">Removed</option>
            </select>
            <div className="flex gap-2">
              <select
                value={resType}
                onChange={(e) => setResType(e.target.value)}
                className="flex-1 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs"
              >
                <option value="">All types</option>
                <option value="pyq">PYQ</option>
                <option value="note">Note</option>
                <option value="video_link">Video Link</option>
              </select>
              <button
                type="button"
                disabled={resBusy}
                onClick={() => searchResources(1)}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                <Search className="h-3.5 w-3.5" />
                Search
              </button>
            </div>
          </div>

          {resLoaded && (
            <div className="overflow-x-auto rounded-xl border border-neutral-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-50 text-neutral-600">
                  <tr>
                    <th className="px-3 py-2 font-medium">Title</th>
                    <th className="px-3 py-2 font-medium">Subject</th>
                    <th className="px-3 py-2 font-medium">Type</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                    <th className="px-3 py-2 font-medium text-right">Open</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {resources.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-3 py-4 text-center text-neutral-500">
                        No matching resources found.
                      </td>
                    </tr>
                  ) : (
                    resources.map((r) => (
                      <tr key={r.id}>
                        <td className="px-3 py-2 font-medium text-neutral-900">
                          {r.title}
                        </td>
                        <td className="px-3 py-2 text-neutral-600">
                          {r.subject_code} ({r.subject_name})
                        </td>
                        <td className="px-3 py-2 uppercase text-neutral-600">
                          {r.resource_type}
                        </td>
                        <td className="px-3 py-2">
                          <span className="rounded bg-neutral-100 px-2 py-0.5 font-medium text-neutral-700">
                            {r.status}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <Link
                            href={`/test/resources/${r.id}`}
                            target="_blank"
                            className="inline-flex items-center gap-1 text-emerald-700 hover:underline"
                          >
                            View
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              <div className="flex items-center justify-between border-t border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-neutral-600">
                <span>
                  Page {resPage} ({resTotal} total)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={resBusy || resPage <= 1}
                    onClick={() => searchResources(resPage - 1)}
                    className="rounded border border-neutral-200 bg-white px-2 py-1 disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={resBusy || resPage * 30 >= resTotal}
                    onClick={() => searchResources(resPage + 1)}
                    className="rounded border border-neutral-200 bg-white px-2 py-1 disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'audit' && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="Filter action (e.g. resource_approve)"
              value={auditAction}
              onChange={(e) => setAuditAction(e.target.value)}
              className="flex-1 rounded-lg border border-neutral-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="Entity type (e.g. resource, user_role)"
              value={auditEntity}
              onChange={(e) => setAuditEntity(e.target.value)}
              className="flex-1 rounded-lg border border-neutral-300 px-3 py-2 text-xs"
            />
            <button
              type="button"
              disabled={auditBusy}
              onClick={fetchAuditLogs}
              className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {auditLoaded ? 'Filter Logs' : 'Load Logs'}
            </button>
            <button
              type="button"
              onClick={() => downloadAuditExport('csv')}
              className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => downloadAuditExport('json')}
              className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
            >
              <Download className="h-3.5 w-3.5" />
              JSON
            </button>
          </div>

          {auditLoaded && (
            <div className="overflow-x-auto rounded-xl border border-neutral-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-50 text-neutral-600">
                  <tr>
                    <th className="px-3 py-2 font-medium">Time</th>
                    <th className="px-3 py-2 font-medium">Action</th>
                    <th className="px-3 py-2 font-medium">Entity</th>
                    <th className="px-3 py-2 font-medium">Actor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-3 py-4 text-center text-neutral-500">
                        No audit entries matched.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="px-3 py-2 text-neutral-500">
                          {new Date(log.created_at).toLocaleString()}
                        </td>
                        <td className="px-3 py-2 font-mono font-medium text-neutral-900">
                          {log.action}
                        </td>
                        <td className="px-3 py-2 text-neutral-600">
                          {log.entity_type}
                          {log.entity_id ? ` (${log.entity_id.slice(0, 8)})` : ''}
                        </td>
                        <td className="px-3 py-2 font-mono text-neutral-500">
                          {log.actor_user_id ? log.actor_user_id.slice(0, 8) : 'system'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'maintenance' && (
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
            <h3 className="text-sm font-semibold text-neutral-900">
              Storage &amp; Expired Upload Sessions
            </h3>
            <p className="mt-1 text-xs text-neutral-600">
              Expired unconsumed upload sessions currently tracked:{' '}
              <strong>{sessionsCount}</strong>
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              Removes expired session records and deletes orphaned pending PDFs from private storage.
            </p>
            <button
              type="button"
              disabled={cleanupBusy}
              onClick={handleCleanupSessions}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {cleanupBusy ? 'Cleaning...' : 'Clean Expired Sessions'}
            </button>
          </div>

          <form
            onSubmit={handleMergeEquivalence}
            className="rounded-xl border border-neutral-200 bg-neutral-50 p-4"
          >
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-neutral-900">
              <GitMerge className="h-4 w-4" />
              Merge Subject Equivalence
            </h3>
            <p className="mt-1 text-xs text-neutral-500">
              Reassign a source offering to share the canonical subject of a target offering and record a verified equivalence.
            </p>
            <div className="mt-3 space-y-2.5">
              <select
                required
                value={sourceOfferingId}
                onChange={(e) => setSourceOfferingId(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs"
              >
                <option value="">Select source offering to merge...</option>
                {subjectOfferings.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.subject_code} - {o.subject_name} ({o.institute?.short_name ?? 'Inst'} / {o.programme?.short_name ?? 'Prog'})
                  </option>
                ))}
              </select>
              <select
                required
                value={targetOfferingId}
                onChange={(e) => setTargetOfferingId(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs"
              >
                <option value="">Select target canonical offering...</option>
                {subjectOfferings.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.subject_code} - {o.subject_name} ({o.institute?.short_name ?? 'Inst'} / {o.programme?.short_name ?? 'Prog'})
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Verification notes (optional)"
                value={mergeNotes}
                onChange={(e) => setMergeNotes(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={mergeBusy}
                className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                {mergeBusy ? 'Merging...' : 'Merge Offerings'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
