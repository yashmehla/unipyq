'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { UserRoleRow } from '@/types/database';

interface AuditLogRow {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  created_at: string;
}

interface AdminConsoleProps {
  autoPublishSetting: { enabled: boolean; threshold: number };
  activeRoles: UserRoleRow[];
  auditLogs: AuditLogRow[];
}

export function AdminConsole({
  autoPublishSetting,
  activeRoles,
  auditLogs,
}: AdminConsoleProps) {
  const router = useRouter();

  // Auto-publish setting state
  const [autoEnabled, setAutoEnabled] = useState(autoPublishSetting.enabled);
  const [threshold, setThreshold] = useState(autoPublishSetting.threshold);
  const [settingMsg, setSettingMsg] = useState<string | null>(null);

  // Role assignment state
  const [targetUserId, setTargetUserId] = useState('');
  const [roleType, setRoleType] = useState<'cr' | 'moderator' | 'admin'>('cr');
  const [semesterNumber, setSemesterNumber] = useState('3');
  const [roleMsg, setRoleMsg] = useState<string | null>(null);

  // CSV import state
  const [csvText, setCsvText] = useState(
    'university_slug,institute_slug,programme_slug,scheme_code,semester_number,subject_code,subject_name,subject_slug\n'
  );
  const [csvReport, setCsvReport] = useState<string | null>(null);

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSettingMsg(null);
    const res = await fetch('/api/admin/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: autoEnabled, threshold }),
    });
    setSettingMsg(res.ok ? 'Settings saved.' : 'Failed to save settings.');
    router.refresh();
  }

  async function assignRole(e: React.FormEvent) {
    e.preventDefault();
    setRoleMsg(null);
    const res = await fetch('/api/admin/roles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: targetUserId,
        role: roleType,
        semester_number: roleType === 'cr' ? Number(semesterNumber) : null,
      }),
    });
    const json = (await res.json()) as { error?: string };
    setRoleMsg(res.ok ? 'Role assigned.' : json.error ?? 'Failed.');
    if (res.ok) {
      setTargetUserId('');
      router.refresh();
    }
  }

  async function revokeRole(roleId: string) {
    await fetch('/api/admin/roles', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role_id: roleId }),
    });
    router.refresh();
  }

  async function runCsvImport(dryRun: boolean) {
    setCsvReport(null);
    const res = await fetch('/api/admin/import-csv', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ csv: csvText, dryRun }),
    });
    const json = await res.json();
    setCsvReport(JSON.stringify(json, null, 2));
    if (!dryRun && res.ok) router.refresh();
  }

  return (
    <div className="space-y-8">
      {/* 1. CR Auto-Publish Toggle */}
      <section className="rounded-xl border border-neutral-200 bg-white p-5">
        <h2 className="text-lg font-semibold text-neutral-900">
          CR PYQ Auto-Publish Setting
        </h2>
        <p className="mt-1 text-xs text-neutral-600">
          Off by default. When enabled, CRs with at least the threshold of
          approved uploads can auto-publish PYQs (notes &amp; links always
          require review).
        </p>
        <form
          onSubmit={saveSettings}
          className="mt-4 flex flex-wrap items-center gap-4"
        >
          <label className="inline-flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={autoEnabled}
              onChange={(e) => setAutoEnabled(e.target.checked)}
              className="h-4 w-4 accent-emerald-600"
            />
            Enable PYQ auto-publish
          </label>
          <label className="inline-flex items-center gap-2 text-sm">
            Threshold:
            <input
              type="number"
              min={1}
              max={100}
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="w-20 rounded-lg border border-neutral-300 px-2.5 py-1 text-sm"
            />
          </label>
          <button
            type="submit"
            className="rounded-lg bg-emerald-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-emerald-700"
          >
            Save
          </button>
          {settingMsg && (
            <span className="text-xs text-emerald-700">{settingMsg}</span>
          )}
        </form>
      </section>

      {/* 2. Role Management */}
      <section className="rounded-xl border border-neutral-200 bg-white p-5">
        <h2 className="text-lg font-semibold text-neutral-900">
          Assign / Revoke CR &amp; Moderator Roles
        </h2>
        <form
          onSubmit={assignRole}
          className="mt-4 grid gap-3 sm:grid-cols-4"
        >
          <input
            type="text"
            required
            value={targetUserId}
            onChange={(e) => setTargetUserId(e.target.value)}
            placeholder="User UUID"
            className="rounded-lg border border-neutral-300 px-3 py-2 text-sm sm:col-span-2"
          />
          <select
            value={roleType}
            onChange={(e) =>
              setRoleType(e.target.value as 'cr' | 'moderator' | 'admin')
            }
            className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
          >
            <option value="cr">CR</option>
            <option value="moderator">Moderator</option>
            <option value="admin">Admin</option>
          </select>
          <div className="flex gap-2">
            {roleType === 'cr' && (
              <input
                type="number"
                min={1}
                max={16}
                value={semesterNumber}
                onChange={(e) => setSemesterNumber(e.target.value)}
                placeholder="Sem"
                className="w-20 rounded-lg border border-neutral-300 px-2 py-2 text-sm"
              />
            )}
            <button
              type="submit"
              className="flex-1 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
            >
              Assign
            </button>
          </div>
        </form>
        {roleMsg && (
          <p className="mt-2 text-xs text-emerald-700">{roleMsg}</p>
        )}

        <div className="mt-4 space-y-2">
          {activeRoles.map((r) => (
            <div
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-neutral-100 bg-neutral-50 px-3 py-2 text-xs"
            >
              <span>
                <strong>{r.role.toUpperCase()}</strong> &middot; {r.user_id}
                {r.semester_number ? ` · Sem ${r.semester_number}` : ''}
              </span>
              <button
                type="button"
                onClick={() => revokeRole(r.id)}
                className="text-red-600 hover:underline"
              >
                Revoke
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 3. CSV Bulk Import */}
      <section className="rounded-xl border border-neutral-200 bg-white p-5">
        <h2 className="text-lg font-semibold text-neutral-900">
          CSV Bulk Catalogue Import
        </h2>
        <p className="mt-1 text-xs text-neutral-600">
          Run Dry-Run Validation first before committing subject offerings.
        </p>
        <textarea
          rows={6}
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
          className="mt-3 w-full rounded-lg border border-neutral-300 p-3 font-mono text-xs"
        />
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => runCsvImport(true)}
            className="rounded-lg border border-neutral-300 px-4 py-2 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
          >
            Dry-Run Validate
          </button>
          <button
            type="button"
            onClick={() => runCsvImport(false)}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
          >
            Commit Import
          </button>
        </div>
        {csvReport && (
          <pre className="mt-3 max-h-60 overflow-auto rounded-lg bg-neutral-900 p-3 text-xs text-neutral-100">
            {csvReport}
          </pre>
        )}
      </section>

      {/* 4. Recent Audit Logs */}
      <section className="rounded-xl border border-neutral-200 bg-white p-5">
        <h2 className="text-lg font-semibold text-neutral-900">
          Recent Audit Logs ({auditLogs.length})
        </h2>
        <div className="mt-3 space-y-2">
          {auditLogs.map((log) => (
            <div
              key={log.id}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-2 text-xs text-neutral-600"
            >
              <span>
                <strong className="text-neutral-900">{log.action}</strong> (
                {log.entity_type})
              </span>
              <span>{new Date(log.created_at).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
