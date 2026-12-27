'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  Ban,
  CheckCircle2,
  Download,
  ExternalLink,
  GitMerge,
  KeyRound,
  Lock,
  Search,
  ShieldAlert,
  Trash2,
  UserPlus,
  Users,
  FileSearch,
  ScrollText,
  X,
  XCircle,
} from 'lucide-react';
import {
  AdminActionModal,
  type AdminActionModalConfig,
} from './AdminActionModal';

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
  full_name?: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  email_confirmed?: boolean;
  banned_until?: string | null;
  roles?: string[];
}

interface AuditLogRow {
  id: string;
  actor_user_id: string | null;
  actor_email?: string | null;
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

export type OpTab =
  | 'users'
  | 'resources'
  | 'audit'
  | 'maintenance'
  | 'security'
  | 'insights';

interface InsightsData {
  totalResources: number;
  statusCounts: {
    approved: number;
    pending: number;
    rejected: number;
    removed: number;
  };
  storageByProvider: { provider: string; count: number; bytes: number }[];
  googleDriveCount: number;
  youtubeCount: number;
  duplicates: {
    hash: string;
    items: { id: string; title: string; subject_code: string; status: string }[];
  }[];
  topContributors: {
    user_id: string;
    email: string;
    approved: number;
    pending: number;
    removed: number;
    total: number;
  }[];
  studentRequests: {
    id: string;
    subject_offering_id: string | null;
    subject_code: string;
    resource_type: string;
    note: string;
    requester_email: string;
    created_at: string;
    fulfilled: boolean;
  }[];
  truncated?: boolean;
}

interface RateLimitRow {
  key: string;
  window_start: string;
  count: number;
}

interface SecurityReportRow {
  id: string;
  resource_id: string;
  reason: string;
  details: string;
  reporter_contact_email: string | null;
  status: string;
  created_at: string;
  resource: {
    id: string;
    title: string;
    subject_code: string;
    status: string;
  } | null;
}

interface InstituteRequestRow {
  id: string;
  created_at: string;
  metadata: {
    university_id?: string | null;
    university_name?: string | null;
    institute_name?: string;
    short_name?: string;
    city?: string | null;
    requester_name?: string;
    requester_email?: string;
    designation?: string;
    notes?: string | null;
  } | null;
}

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
  const [recoveryLink, setRecoveryLink] = useState<{
    email: string;
    url: string;
  } | null>(null);

  // Security telemetry state
  const [securityEvents, setSecurityEvents] = useState<AuditLogRow[]>([]);
  const [rateLimits, setRateLimits] = useState<RateLimitRow[]>([]);
  const [openReports, setOpenReports] = useState<SecurityReportRow[]>([]);
  const [instituteRequests, setInstituteRequests] = useState<
    InstituteRequestRow[]
  >([]);
  const [securityLoaded, setSecurityLoaded] = useState(false);
  const [securityBusy, setSecurityBusy] = useState(false);

  // Insights state
  const [insights, setInsights] = useState<InsightsData | null>(null);
  const [insightsBusy, setInsightsBusy] = useState(false);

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
  const [driveLockBusy, setDriveLockBusy] = useState(false);
  const [driveLockNextToken, setDriveLockNextToken] = useState<string | null>(null);
  const [driveLockSummary, setDriveLockSummary] = useState<{
    dryRun: boolean;
    folderName: string;
    scanned: number;
    lockedCopy: number;
    updatedViewerLinks: number;
    alreadyLocked: number;
    skipped: number;
    errors: number;
    errorSamples: string[];
    hasMore: boolean;
  } | null>(null);
  const [sourceOfferingId, setSourceOfferingId] = useState('');
  const [targetOfferingId, setTargetOfferingId] = useState('');
  const [mergeNotes, setMergeNotes] = useState('');
  const [mergeBusy, setMergeBusy] = useState(false);
  const [modalConfig, setModalConfig] = useState<AdminActionModalConfig | null>(null);

  useEffect(() => {
    if (activeTab === 'users' && !usersLoaded && !userBusy) {
      void searchUsers(1);
    } else if (activeTab === 'resources' && !resLoaded && !resBusy) {
      void searchResources(1);
    } else if (activeTab === 'audit' && !auditLoaded && !auditBusy) {
      void fetchAuditLogs();
    } else if (activeTab === 'security' && !securityLoaded && !securityBusy) {
      void loadSecurityTelemetry();
    } else if (activeTab === 'insights' && !insights && !insightsBusy) {
      void loadInsights();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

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

  function handleDeleteUser(userId: string, email: string) {
    setModalConfig({
      title: 'Delete User Account',
      description: `This permanently deletes ${email} along with their profile, bookmarks, and roles. Academic uploads remain intact.`,
      confirmLabel: 'Delete Account',
      tone: 'danger',
      requireTextMatch: email,
      onConfirm: async () => {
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
      },
    });
  }

  async function executeUserAction(
    userId: string,
    email: string,
    action: 'ban' | 'unban' | 'confirm_email' | 'generate_recovery',
    duration?: '24h' | '7d' | '30d' | '876000h',
    reason?: string
  ) {
    setUserBusy(true);
    setFeedback(null);
    setRecoveryLink(null);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          user_id: userId,
          duration,
          reason,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        recovery_link?: string;
      };
      if (!res.ok) {
        setFeedback({ message: json.error ?? 'User action failed', isError: true });
      } else if (action === 'generate_recovery' && json.recovery_link) {
        setRecoveryLink({ email, url: json.recovery_link });
        setFeedback({
          message: `Generated one-time recovery link for ${email}.`,
          isError: false,
        });
      } else {
        setFeedback({
          message:
            action === 'ban'
              ? `Suspended ${email} (${duration === '876000h' ? 'permanent' : duration}).`
              : action === 'unban'
                ? `Lifted suspension for ${email}.`
                : `Confirmed email for ${email}.`,
          isError: false,
        });
        await searchUsers(userPage);
      }
    } catch {
      setFeedback({ message: 'Network error during user action', isError: true });
    } finally {
      setUserBusy(false);
    }
  }

  function handleUserAction(
    userId: string,
    email: string,
    action: 'ban' | 'unban' | 'confirm_email' | 'generate_recovery',
    duration?: '24h' | '7d' | '30d' | '876000h'
  ) {
    if (action === 'ban') {
      setModalConfig({
        title: `Suspend ${email}`,
        description:
          'Choose how long to suspend this account. Suspended users cannot sign in until the duration expires or an admin unbans them.',
        confirmLabel: 'Suspend User',
        tone: 'warning',
        showDurationSelect: true,
        initialDuration: duration ?? '7d',
        showReasonInput: true,
        reasonPlaceholder: 'Reason for suspension (recorded in audit logs)...',
        onConfirm: async ({ duration: chosenDuration, reason }) => {
          await executeUserAction(userId, email, 'ban', chosenDuration, reason || undefined);
        },
      });
      return;
    }
    void executeUserAction(userId, email, action, duration);
  }

  async function executeResourceAction(
    resourceId: string,
    title: string,
    action: 'approve' | 'remove' | 'restore' | 'delete',
    reason?: string
  ) {
    setResBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/resources', {
        method: action === 'delete' ? 'DELETE' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          action === 'delete'
            ? { id: resourceId }
            : { id: resourceId, action, reason }
        ),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({
          message: json.error ?? 'Resource action failed',
          isError: true,
        });
      } else {
        setFeedback({
          message: `Resource "${title}" updated (${action}).`,
          isError: false,
        });
        await searchResources(resPage);
      }
    } catch {
      setFeedback({
        message: 'Network error updating resource',
        isError: true,
      });
    } finally {
      setResBusy(false);
    }
  }

  function handleResourceAction(
    resourceId: string,
    title: string,
    action: 'approve' | 'remove' | 'restore' | 'delete'
  ) {
    if (action === 'remove') {
      setModalConfig({
        title: 'Remove Resource',
        description: `Hide "${title}" from public view. You can restore it later from Resource Search.`,
        confirmLabel: 'Remove Resource',
        tone: 'warning',
        showReasonInput: true,
        reasonRequired: true,
        reasonPlaceholder: 'Reason for removal (e.g. wrong paper, copyright, unreadable)...',
        onConfirm: async ({ reason }) => {
          await executeResourceAction(resourceId, title, 'remove', reason || 'Removed by Superadmin');
        },
      });
      return;
    }
    if (action === 'delete') {
      setModalConfig({
        title: 'Permanently Delete Resource',
        description: `This permanently deletes "${title}" and its stored PDF object. This action cannot be undone.`,
        confirmLabel: 'Delete Permanently',
        tone: 'danger',
        requireTextMatch: 'DELETE',
        onConfirm: async () => {
          await executeResourceAction(resourceId, title, 'delete');
        },
      });
      return;
    }
    void executeResourceAction(resourceId, title, action);
  }

  async function loadSecurityTelemetry() {
    setSecurityBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/security');
      const json = (await res.json()) as {
        securityEvents?: AuditLogRow[];
        rateLimits?: RateLimitRow[];
        openReports?: SecurityReportRow[];
        instituteRequests?: InstituteRequestRow[];
        error?: string;
      };
      if (!res.ok) {
        setFeedback({
          message: json.error ?? 'Could not load security telemetry',
          isError: true,
        });
      } else {
        setSecurityEvents(json.securityEvents ?? []);
        setRateLimits(json.rateLimits ?? []);
        setOpenReports(json.openReports ?? []);
        setInstituteRequests(json.instituteRequests ?? []);
        setSecurityLoaded(true);
      }
    } catch {
      setFeedback({
        message: 'Network error loading security telemetry',
        isError: true,
      });
    } finally {
      setSecurityBusy(false);
    }
  }

  async function purgeRateLimits() {
    setSecurityBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/security', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'purge_rate_limits' }),
      });
      const json = (await res.json()) as {
        purgedCount?: number;
        error?: string;
      };
      if (!res.ok) {
        setFeedback({
          message: json.error ?? 'Failed to purge rate limits',
          isError: true,
        });
      } else {
        setFeedback({
          message: `Purged ${json.purgedCount ?? 0} expired rate limit records.`,
          isError: false,
        });
        await loadSecurityTelemetry();
      }
    } catch {
      setFeedback({
        message: 'Network error purging rate limits',
        isError: true,
      });
    } finally {
      setSecurityBusy(false);
    }
  }

  async function executeResolveReport(
    reportId: string,
    status: 'resolved' | 'dismissed',
    removeResource: boolean,
    notes?: string
  ) {
    setSecurityBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/security', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'resolve_report',
          report_id: reportId,
          status,
          remove_resource: removeResource,
          notes,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({
          message: json.error ?? 'Could not update report',
          isError: true,
        });
      } else {
        setFeedback({
          message: removeResource
            ? 'Report resolved and resource removed.'
            : `Report marked as ${status}.`,
          isError: false,
        });
        await loadSecurityTelemetry();
      }
    } catch {
      setFeedback({
        message: 'Network error resolving report',
        isError: true,
      });
    } finally {
      setSecurityBusy(false);
    }
  }

  function resolveReport(
    reportId: string,
    status: 'resolved' | 'dismissed',
    removeResource: boolean
  ) {
    if (removeResource) {
      setModalConfig({
        title: 'Takedown & Resolve Report',
        description:
          'This removes the reported resource from public view and marks the report resolved.',
        confirmLabel: 'Takedown & Resolve',
        tone: 'danger',
        showReasonInput: true,
        reasonRequired: true,
        reasonPlaceholder: 'Enter takedown reason for audit logs...',
        onConfirm: async ({ reason }) => {
          await executeResolveReport(
            reportId,
            status,
            true,
            reason || 'Removed due to user report'
          );
        },
      });
      return;
    }
    void executeResolveReport(reportId, status, false);
  }

  async function handleInstituteRequest(
    requestId: string,
    decision: 'approve' | 'dismiss'
  ) {
    setSecurityBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/security', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'handle_institute_request',
          request_id: requestId,
          decision,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({
          message: json.error ?? 'Could not process institute request',
          isError: true,
        });
      } else {
        setFeedback({
          message:
            decision === 'approve'
              ? 'Institute created and request approved.'
              : 'Institute request dismissed.',
          isError: false,
        });
        await loadSecurityTelemetry();
      }
    } catch {
      setFeedback({
        message: 'Network error handling institute request',
        isError: true,
      });
    } finally {
      setSecurityBusy(false);
    }
  }

  async function loadInsights() {
    setInsightsBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/insights');
      const json = (await res.json()) as InsightsData & { error?: string };
      if (!res.ok) {
        setFeedback({
          message: json.error ?? 'Could not load insights',
          isError: true,
        });
      } else {
        setInsights(json);
      }
    } catch {
      setFeedback({
        message: 'Network error loading insights',
        isError: true,
      });
    } finally {
      setInsightsBusy(false);
    }
  }

  function bulkTakedownUser(userId: string, email: string) {
    setModalConfig({
      title: `Bulk Takedown: ${email}`,
      description:
        'This marks all approved and pending uploads by this user as removed. This is logged in the audit trail.',
      confirmLabel: 'Remove All Uploads',
      tone: 'danger',
      showReasonInput: true,
      reasonRequired: true,
      reasonPlaceholder: 'Enter reason for bulk takedown (e.g. spam or copyright violation)...',
      onConfirm: async ({ reason }) => {
        setInsightsBusy(true);
        setFeedback(null);
        try {
          const res = await fetch('/api/admin/insights', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'bulk_takedown_user',
              user_id: userId,
              reason,
            }),
          });
          const json = (await res.json()) as {
            removedCount?: number;
            error?: string;
          };
          if (!res.ok) {
            setFeedback({
              message: json.error ?? 'Bulk takedown failed',
              isError: true,
            });
          } else {
            setFeedback({
              message: `Removed ${json.removedCount ?? 0} uploads by ${email}.`,
              isError: false,
            });
            await loadInsights();
          }
        } catch {
          setFeedback({ message: 'Network error during takedown', isError: true });
        } finally {
          setInsightsBusy(false);
        }
      },
    });
  }

  async function dismissStudentRequest(requestId: string) {
    setInsightsBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'dismiss_request',
          request_id: requestId,
        }),
      });
      if (res.ok) {
        setFeedback({ message: 'Student request dismissed.', isError: false });
        await loadInsights();
      } else {
        const json = (await res.json()) as { error?: string };
        setFeedback({
          message: json.error ?? 'Could not dismiss request',
          isError: true,
        });
      }
    } catch {
      setFeedback({ message: 'Network error dismissing request', isError: true });
    } finally {
      setInsightsBusy(false);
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

  async function runDriveLockdown(dryRun: boolean, resumeFromToken: string | null = null) {
    setDriveLockBusy(true);
    setFeedback(null);
    const MAX_BATCHES_PER_RUN = 40;
    let pageToken: string | undefined = resumeFromToken ?? undefined;
    const totals = resumeFromToken && driveLockSummary && driveLockSummary.dryRun === dryRun
      ? { ...driveLockSummary }
      : {
          dryRun,
          folderName: 'UniPYQ',
          scanned: 0,
          lockedCopy: 0,
          updatedViewerLinks: 0,
          alreadyLocked: 0,
          skipped: 0,
          errors: 0,
          errorSamples: [] as string[],
          hasMore: false,
        };

    try {
      for (let i = 0; i < MAX_BATCHES_PER_RUN; i += 1) {
        const res = await fetch('/api/admin/drive-lockdown', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dryRun, ...(pageToken ? { pageToken } : {}) }),
        });
        const json = (await res.json()) as {
          error?: string;
          folderName?: string;
          scanned?: number;
          lockedCopy?: number;
          updatedViewerLinks?: number;
          alreadyLocked?: number;
          skipped?: number;
          errors?: number;
          errorSamples?: string[];
          nextPageToken?: string | null;
        };
        if (!res.ok) {
          setFeedback({
            message: json.error ?? 'Google Drive lockdown failed.',
            isError: true,
          });
          setDriveLockNextToken(pageToken ?? null);
          setDriveLockSummary({ ...totals, hasMore: Boolean(pageToken) });
          return;
        }

        totals.folderName = json.folderName ?? totals.folderName;
        totals.scanned += json.scanned ?? 0;
        totals.lockedCopy += json.lockedCopy ?? 0;
        totals.updatedViewerLinks += json.updatedViewerLinks ?? 0;
        totals.alreadyLocked += json.alreadyLocked ?? 0;
        totals.skipped += json.skipped ?? 0;
        totals.errors += json.errors ?? 0;
        if (json.errorSamples?.length && totals.errorSamples.length < 5) {
          totals.errorSamples = [
            ...totals.errorSamples,
            ...json.errorSamples,
          ].slice(0, 5);
        }

        pageToken = json.nextPageToken ?? undefined;
        totals.hasMore = Boolean(pageToken);
        setDriveLockNextToken(pageToken ?? null);
        setDriveLockSummary({ ...totals });

        if (!pageToken) break;
      }

      setFeedback({
        message: dryRun
          ? `Preview complete for "${totals.folderName}" folder: ${totals.scanned} file(s) scanned, ${totals.lockedCopy} would disable download/print, ${totals.updatedViewerLinks} link(s) would be set to Viewer.`
          : `Lockdown ${totals.hasMore ? 'paused (more batches remain)' : 'complete'} for "${totals.folderName}" folder: ${totals.lockedCopy} file(s) locked, ${totals.updatedViewerLinks} link(s) set to Viewer.`,
        isError: false,
      });
    } catch {
      setFeedback({
        message: 'Network error while updating Google Drive permissions.',
        isError: true,
      });
    } finally {
      setDriveLockBusy(false);
    }
  }

  function confirmDriveLockdown(resumeFromToken: string | null = null) {
    setModalConfig({
      title: 'Lock down UniPYQ Google Drive files',
      description:
        'Only direct files inside the managed UniPYQ folder (verified by its unipyqFolder=v1 marker) will be updated. Download/print/copy will be disabled and "Anyone with the link" will be enforced as Viewer (reader, non-searchable). Folders and files outside UniPYQ are never touched.',
      confirmLabel: resumeFromToken ? 'Continue Lockdown' : 'Lock Down UniPYQ Files',
      onConfirm: () => {
        void runDriveLockdown(false, resumeFromToken);
      },
    });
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
    security: {
      title: 'Security Telemetry & Open Reports',
      subtitle: 'Monitor failed admin logins, active rate limits, and resolve user reports.',
    },
    insights: {
      title: 'Insights, Storage Health & Student Requests',
      subtitle: 'Check storage usage, duplicate files, contributor stats, paper requests, and catalogue backups.',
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
            ['security', 'Security & Reports', ShieldAlert],
            ['insights', 'Insights & Health', Activity],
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
        <div
          role="alert"
          className={`mt-4 flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs ${
            feedback.isError
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-green-200 bg-green-50 text-green-800'
          }`}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss notification"
            className="rounded p-0.5 opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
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

            {recoveryLink && (
              <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <p className="font-semibold">
                  One-time password recovery link for {recoveryLink.email}:
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={recoveryLink.url}
                    className="min-w-0 flex-1 rounded border border-amber-300 bg-white px-2 py-1 font-mono text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => navigator.clipboard?.writeText(recoveryLink.url)}
                    className="rounded border border-amber-300 bg-white px-2 py-1 font-medium hover:bg-amber-100"
                  >
                    Copy
                  </button>
                </div>
              </div>
            )}

            {usersLoaded && (
              <div className="mt-3 overflow-x-auto rounded-xl border border-neutral-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-neutral-50 text-neutral-600">
                    <tr>
                      <th className="px-3 py-2 font-medium">User</th>
                      <th className="px-3 py-2 font-medium">Roles &amp; Status</th>
                      <th className="px-3 py-2 font-medium">Last Sign In</th>
                      <th className="px-3 py-2 font-medium text-right">Security Actions</th>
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
                          <td className="px-3 py-2">
                            <div className="font-medium text-neutral-900">{u.email}</div>
                            {u.full_name && (
                              <div className="text-[11px] text-neutral-500">{u.full_name}</div>
                            )}
                            <div className="font-mono text-[10px] text-neutral-400">{u.id}</div>
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex flex-wrap gap-1">
                              {u.banned_until && (
                                <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold text-red-800">
                                  Suspended
                                </span>
                              )}
                              {u.email_confirmed === false && (
                                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                  Unverified
                                </span>
                              )}
                              {(u.roles ?? []).length > 0 ? (
                                (u.roles ?? []).map((r) => (
                                  <span
                                    key={r}
                                    className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800"
                                  >
                                    {r}
                                  </span>
                                ))
                              ) : (
                                <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] text-neutral-600">
                                  student
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2 text-neutral-500">
                            {u.last_sign_in_at
                              ? new Date(u.last_sign_in_at).toLocaleDateString()
                              : 'Never'}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <div className="inline-flex flex-wrap justify-end gap-1">
                              {u.email_confirmed === false && (
                                <button
                                  type="button"
                                  disabled={userBusy}
                                  onClick={() =>
                                    handleUserAction(u.id, u.email, 'confirm_email')
                                  }
                                  className="inline-flex items-center gap-1 rounded border border-emerald-200 px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                                >
                                  <CheckCircle2 className="h-3 w-3" />
                                  Verify
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={userBusy}
                                onClick={() =>
                                  handleUserAction(u.id, u.email, 'generate_recovery')
                                }
                                title="Generate one-time password recovery link"
                                className="inline-flex items-center gap-1 rounded border border-neutral-200 px-2 py-1 text-[11px] font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
                              >
                                <KeyRound className="h-3 w-3" />
                                Reset Link
                              </button>
                              {u.banned_until ? (
                                <button
                                  type="button"
                                  disabled={userBusy}
                                  onClick={() => handleUserAction(u.id, u.email, 'unban')}
                                  className="inline-flex items-center gap-1 rounded border border-emerald-200 px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                                >
                                  Unban
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={userBusy}
                                  onClick={() =>
                                    handleUserAction(u.id, u.email, 'ban', '7d')
                                  }
                                  className="inline-flex items-center gap-1 rounded border border-amber-200 px-2 py-1 text-[11px] font-medium text-amber-800 hover:bg-amber-50 disabled:opacity-50"
                                >
                                  <Ban className="h-3 w-3" />
                                  Suspend
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={userBusy}
                                onClick={() => handleDeleteUser(u.id, u.email)}
                                className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                              >
                                <Trash2 className="h-3 w-3" />
                                Delete
                              </button>
                            </div>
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
                    <th className="px-3 py-2 font-medium text-right">Actions</th>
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
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            <Link
                              href={`/test/resources/${r.id}`}
                              target="_blank"
                              className="inline-flex items-center gap-1 rounded border border-neutral-200 px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-neutral-50"
                            >
                              View
                              <ExternalLink className="h-3 w-3" />
                            </Link>
                            {r.status !== 'approved' && (
                              <button
                                type="button"
                                disabled={resBusy}
                                onClick={() =>
                                  handleResourceAction(
                                    r.id,
                                    r.title,
                                    r.status === 'removed' ? 'restore' : 'approve'
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded border border-emerald-200 px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                {r.status === 'removed' ? 'Restore' : 'Approve'}
                              </button>
                            )}
                            {r.status !== 'removed' && (
                              <button
                                type="button"
                                disabled={resBusy}
                                onClick={() =>
                                  handleResourceAction(r.id, r.title, 'remove')
                                }
                                className="inline-flex items-center gap-1 rounded border border-amber-200 px-2 py-1 text-[11px] font-medium text-amber-800 hover:bg-amber-50 disabled:opacity-50"
                              >
                                <XCircle className="h-3 w-3" />
                                Remove
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={resBusy}
                              onClick={() =>
                                handleResourceAction(r.id, r.title, 'delete')
                              }
                              className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                            >
                              <Trash2 className="h-3 w-3" />
                              Delete
                            </button>
                          </div>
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
                    <th className="px-3 py-2 font-medium">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-3 py-4 text-center text-neutral-500">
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
                        <td className="px-3 py-2 text-neutral-600">
                          {log.actor_email ??
                            (log.actor_user_id ? log.actor_user_id.slice(0, 8) : 'system')}
                        </td>
                        <td className="max-w-xs truncate px-3 py-2 font-mono text-[11px] text-neutral-500">
                          {log.metadata ? JSON.stringify(log.metadata) : '-'}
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

          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 lg:col-span-2">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-neutral-900">
              <Lock className="h-4 w-4" />
              Lock Down UniPYQ Drive Permissions
            </h3>
            <p className="mt-1 text-xs text-neutral-600">
              Applies read-only permissions only to direct files inside the managed{' '}
              <code className="rounded bg-white px-1 py-0.5 text-[11px] font-medium">
                UniPYQ
              </code>{' '}
              Google Drive folder (verified by its{' '}
              <code className="rounded bg-white px-1 py-0.5 text-[11px] font-medium">
                unipyqFolder=v1
              </code>{' '}
              marker). Disables viewer download/print/copy and ensures{' '}
              &ldquo;anyone with the link&rdquo; is strictly set to Viewer
              (reader, non-searchable) so &ldquo;Open in Google Drive&rdquo; works
              read-only. Files and folders outside UniPYQ are never touched;
              external Drive links owned by other accounts are unaffected.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={driveLockBusy}
                onClick={() => void runDriveLockdown(true)}
                className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-xs font-medium text-neutral-800 hover:bg-neutral-100 disabled:opacity-50"
              >
                {driveLockBusy ? 'Processing...' : 'Preview (Dry Run)'}
              </button>
              <button
                type="button"
                disabled={driveLockBusy}
                onClick={() => confirmDriveLockdown(null)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                <Lock className="h-3.5 w-3.5" />
                {driveLockBusy ? 'Locking down...' : 'Apply Read-Only Lockdown'}
              </button>
              {driveLockNextToken && !driveLockBusy && driveLockSummary && (
                <button
                  type="button"
                  onClick={() =>
                    driveLockSummary.dryRun
                      ? void runDriveLockdown(true, driveLockNextToken)
                      : confirmDriveLockdown(driveLockNextToken)
                  }
                  className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-900 hover:bg-amber-100"
                >
                  Continue Next Batch
                </button>
              )}
            </div>
            {driveLockSummary && (
              <div className="mt-4 rounded-lg border border-neutral-200 bg-white p-3 text-xs text-neutral-700">
                <p className="font-semibold text-neutral-900">
                  {driveLockSummary.dryRun ? 'Dry-run preview' : 'Lockdown result'} (
                  {driveLockSummary.folderName} folder only
                  {driveLockSummary.hasMore ? ', more files remaining' : ', complete'})
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                  <div>
                    <span className="text-neutral-500">Scanned:</span>{' '}
                    <strong>{driveLockSummary.scanned}</strong>
                  </div>
                  <div>
                    <span className="text-neutral-500">
                      {driveLockSummary.dryRun ? 'Would lock:' : 'Locked:'}
                    </span>{' '}
                    <strong>{driveLockSummary.lockedCopy}</strong>
                  </div>
                  <div>
                    <span className="text-neutral-500">
                      {driveLockSummary.dryRun ? 'To set Viewer:' : 'Set Viewer:'}
                    </span>{' '}
                    <strong>{driveLockSummary.updatedViewerLinks}</strong>
                  </div>
                  <div>
                    <span className="text-neutral-500">Already ok:</span>{' '}
                    <strong>{driveLockSummary.alreadyLocked}</strong>
                  </div>
                  <div>
                    <span className="text-neutral-500">Skipped:</span>{' '}
                    <strong>{driveLockSummary.skipped}</strong>
                  </div>
                  <div>
                    <span className="text-neutral-500">Errors:</span>{' '}
                    <strong>{driveLockSummary.errors}</strong>
                  </div>
                </div>
                {driveLockSummary.errorSamples.length > 0 && (
                  <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] text-red-700">
                    {driveLockSummary.errorSamples.map((sample, idx) => (
                      <li key={idx}>{sample}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'security' && (
        <div className="mt-5 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={securityBusy}
              onClick={loadSecurityTelemetry}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              {securityLoaded ? 'Refresh Security Telemetry' : 'Load Security Telemetry'}
            </button>
            <button
              type="button"
              disabled={securityBusy}
              onClick={purgeRateLimits}
              className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
            >
              Purge Expired Rate Limits
            </button>
          </div>

          {securityLoaded && (
            <div className="space-y-6">
              <div>
                <h3 className="text-sm font-semibold text-neutral-900">
                  Pending Institute Onboarding Requests ({instituteRequests.length})
                </h3>
                {instituteRequests.length === 0 ? (
                  <p className="mt-2 text-xs text-neutral-500">
                    No pending institute onboarding requests.
                  </p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {instituteRequests.map((req) => {
                      const m = req.metadata ?? {};
                      return (
                        <div
                          key={req.id}
                          className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="font-semibold text-neutral-900">
                              {m.institute_name} ({m.short_name})
                              {m.city ? ` · ${m.city}` : ''}
                            </p>
                            <p className="text-neutral-700">
                              University: {m.university_name ?? 'Unlisted'}
                              {!m.university_id ? ' (new university)' : ''}
                            </p>
                            <p className="text-neutral-600">
                              Requested by {m.requester_name} ({m.designation}) ·{' '}
                              {m.requester_email}
                            </p>
                            {m.notes && (
                              <p className="text-neutral-500">{m.notes}</p>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {m.university_id && (
                              <button
                                type="button"
                                disabled={securityBusy}
                                onClick={() =>
                                  handleInstituteRequest(req.id, 'approve')
                                }
                                className="rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                              >
                                Approve &amp; Create
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={securityBusy}
                              onClick={() =>
                                handleInstituteRequest(req.id, 'dismiss')
                              }
                              className="rounded border border-neutral-200 bg-white px-2.5 py-1 font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-50"
                            >
                              Dismiss
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-sm font-semibold text-neutral-900">
                  Open Resource Reports ({openReports.length})
                </h3>
                {openReports.length === 0 ? (
                  <p className="mt-2 text-xs text-neutral-500">No open reports.</p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {openReports.map((rep) => (
                      <div
                        key={rep.id}
                        className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded bg-red-100 px-1.5 py-0.5 font-semibold uppercase text-red-800">
                              {rep.reason}
                            </span>
                            <span className="font-medium text-neutral-900">
                              {rep.resource
                                ? `${rep.resource.subject_code}: ${rep.resource.title}`
                                : rep.resource_id}
                            </span>
                          </div>
                          <p className="text-neutral-700">{rep.details}</p>
                          <p className="text-[11px] text-neutral-500">
                            {new Date(rep.created_at).toLocaleString()}
                            {rep.reporter_contact_email
                              ? ` · Contact: ${rep.reporter_contact_email}`
                              : ''}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <Link
                            href={`/test/resources/${rep.resource_id}`}
                            target="_blank"
                            className="rounded border border-neutral-200 bg-white px-2.5 py-1 font-medium text-neutral-700 hover:bg-neutral-100"
                          >
                            Inspect
                          </Link>
                          <button
                            type="button"
                            disabled={securityBusy}
                            onClick={() => resolveReport(rep.id, 'dismissed', false)}
                            className="rounded border border-neutral-200 bg-white px-2.5 py-1 font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-50"
                          >
                            Dismiss
                          </button>
                          <button
                            type="button"
                            disabled={securityBusy}
                            onClick={() => resolveReport(rep.id, 'resolved', true)}
                            className="rounded border border-red-200 bg-red-50 px-2.5 py-1 font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
                          >
                            Takedown &amp; Resolve
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <div>
                  <h3 className="text-sm font-semibold text-neutral-900">
                    Recent Security Events ({securityEvents.length})
                  </h3>
                  <div className="mt-2 max-h-80 overflow-y-auto rounded-xl border border-neutral-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-neutral-50 text-neutral-600">
                        <tr>
                          <th className="px-3 py-2 font-medium">Event</th>
                          <th className="px-3 py-2 font-medium">Details</th>
                          <th className="px-3 py-2 font-medium">Time</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-200">
                        {securityEvents.map((ev) => (
                          <tr key={ev.id}>
                            <td className="px-3 py-2 font-mono font-medium text-neutral-900">
                              {ev.action}
                            </td>
                            <td className="px-3 py-2 text-neutral-600">
                              {ev.metadata ? JSON.stringify(ev.metadata) : ev.entity_type}
                            </td>
                            <td className="px-3 py-2 text-neutral-500">
                              {new Date(ev.created_at).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-neutral-900">
                    Rate Limit Buckets ({rateLimits.length})
                  </h3>
                  <div className="mt-2 max-h-80 overflow-y-auto rounded-xl border border-neutral-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-neutral-50 text-neutral-600">
                        <tr>
                          <th className="px-3 py-2 font-medium">Key</th>
                          <th className="px-3 py-2 font-medium">Count</th>
                          <th className="px-3 py-2 font-medium">Window Start</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-200">
                        {rateLimits.map((rl) => (
                          <tr key={rl.key}>
                            <td className="px-3 py-2 font-mono text-neutral-900">
                              {rl.key}
                            </td>
                            <td className="px-3 py-2 font-semibold text-neutral-700">
                              {rl.count}
                            </td>
                            <td className="px-3 py-2 text-neutral-500">
                              {new Date(rl.window_start).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'insights' && (
        <div className="mt-5 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={insightsBusy}
              onClick={loadInsights}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <Activity className="h-3.5 w-3.5" />
              {insights ? 'Refresh Insights' : 'Load Insights & Storage Health'}
            </button>
            <a
              href="/api/admin/export-catalogue"
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export Catalogue Backup (JSON)
            </a>
          </div>

          {insights && (
            <div className="space-y-6">
              {insights.truncated && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  Showing analytics across the first 5,000 resources.
                </p>
              )}

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3.5">
                  <p className="text-[11px] font-medium text-neutral-500">Approved</p>
                  <p className="mt-1 text-xl font-semibold text-green-700">
                    {insights.statusCounts.approved}
                  </p>
                </div>
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3.5">
                  <p className="text-[11px] font-medium text-neutral-500">Pending</p>
                  <p className="mt-1 text-xl font-semibold text-amber-700">
                    {insights.statusCounts.pending}
                  </p>
                </div>
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3.5">
                  <p className="text-[11px] font-medium text-neutral-500">Rejected / Removed</p>
                  <p className="mt-1 text-xl font-semibold text-red-700">
                    {insights.statusCounts.rejected + insights.statusCounts.removed}
                  </p>
                </div>
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3.5">
                  <p className="text-[11px] font-medium text-neutral-500">External Links</p>
                  <p className="mt-1 text-xs font-medium text-neutral-800">
                    Drive: {insights.googleDriveCount} &middot; YouTube: {insights.youtubeCount}
                  </p>
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <div>
                  <h3 className="text-sm font-semibold text-neutral-900">
                    Storage Breakdown by Provider
                  </h3>
                  <div className="mt-2 overflow-x-auto rounded-xl border border-neutral-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-neutral-50 text-neutral-600">
                        <tr>
                          <th className="px-3 py-2 font-medium">Provider</th>
                          <th className="px-3 py-2 font-medium">Items</th>
                          <th className="px-3 py-2 font-medium">Stored Size</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-200">
                        {insights.storageByProvider.map((p) => (
                          <tr key={p.provider}>
                            <td className="px-3 py-2 font-mono font-medium text-neutral-900">
                              {p.provider}
                            </td>
                            <td className="px-3 py-2 text-neutral-700">{p.count}</td>
                            <td className="px-3 py-2 text-neutral-600">
                              {p.bytes > 0
                                ? `${(p.bytes / (1024 * 1024)).toFixed(2)} MB`
                                : 'External / N/A'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-neutral-900">
                    Duplicate File Hashes ({insights.duplicates.length})
                  </h3>
                  {insights.duplicates.length === 0 ? (
                    <p className="mt-2 text-xs text-neutral-500">
                      No duplicate SHA-256 uploads detected.
                    </p>
                  ) : (
                    <div className="mt-2 max-h-60 space-y-2 overflow-y-auto">
                      {insights.duplicates.map((dup) => (
                        <div
                          key={dup.hash}
                          className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs"
                        >
                          <p className="font-mono text-[11px] font-semibold text-amber-900">
                            Hash {dup.hash}... ({dup.items.length} copies)
                          </p>
                          <ul className="mt-1 space-y-0.5 text-neutral-700">
                            {dup.items.map((item) => (
                              <li key={item.id}>
                                <Link
                                  href={`/test/resources/${item.id}`}
                                  target="_blank"
                                  className="hover:underline"
                                >
                                  {item.subject_code}: {item.title} ({item.status})
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-neutral-900">
                  Student Paper Requests ({insights.studentRequests.length})
                </h3>
                {insights.studentRequests.length === 0 ? (
                  <p className="mt-2 text-xs text-neutral-500">
                    No open student paper requests.
                  </p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {insights.studentRequests.map((req) => (
                      <div
                        key={req.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded bg-neutral-200 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-neutral-800">
                              {req.subject_code}
                            </span>
                            <span className="uppercase text-neutral-500">
                              {req.resource_type}
                            </span>
                            {req.fulfilled ? (
                              <span className="rounded bg-green-100 px-1.5 py-0.5 text-[10px] font-semibold text-green-800">
                                Fulfilled
                              </span>
                            ) : (
                              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                Open
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-neutral-800">{req.note}</p>
                          <p className="mt-0.5 text-[11px] text-neutral-500">
                            {req.requester_email} &middot;{' '}
                            {new Date(req.created_at).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Link
                            href="/test/upload"
                            className="rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700 hover:bg-emerald-100"
                          >
                            Upload
                          </Link>
                          <button
                            type="button"
                            disabled={insightsBusy}
                            onClick={() => dismissStudentRequest(req.id)}
                            className="rounded border border-neutral-200 bg-white px-2.5 py-1 font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-50"
                          >
                            Dismiss
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-sm font-semibold text-neutral-900">
                  Top Contributors ({insights.topContributors.length})
                </h3>
                <div className="mt-2 overflow-x-auto rounded-xl border border-neutral-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-neutral-50 text-neutral-600">
                      <tr>
                        <th className="px-3 py-2 font-medium">Contributor</th>
                        <th className="px-3 py-2 font-medium">Approved</th>
                        <th className="px-3 py-2 font-medium">Pending</th>
                        <th className="px-3 py-2 font-medium">Removed / Rejected</th>
                        <th className="px-3 py-2 font-medium text-right">Moderation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200">
                      {insights.topContributors.map((c) => (
                        <tr key={c.user_id}>
                          <td className="px-3 py-2 font-medium text-neutral-900">
                            {c.email}
                          </td>
                          <td className="px-3 py-2 text-green-700">{c.approved}</td>
                          <td className="px-3 py-2 text-amber-700">{c.pending}</td>
                          <td className="px-3 py-2 text-red-700">{c.removed}</td>
                          <td className="px-3 py-2 text-right">
                            <button
                              type="button"
                              disabled={insightsBusy || c.approved + c.pending === 0}
                              onClick={() => bulkTakedownUser(c.user_id, c.email)}
                              className="rounded border border-red-200 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50 disabled:opacity-40"
                            >
                              Takedown All
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
      <AdminActionModal
        config={modalConfig}
        onClose={() => setModalConfig(null)}
      />
    </section>
  );
}
