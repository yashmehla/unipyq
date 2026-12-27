'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  ArrowRight,
  BookOpen,
  Building2,
  FileSearch,
  GitMerge,
  LayoutDashboard,
  ScrollText,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Upload,
  Users,
} from 'lucide-react';
import {
  DEFAULT_PLATFORM_CONTROLS,
  type PlatformControls,
} from '@/lib/platform-settings-types';
import { InstitutionManagement } from './InstitutionManagement';
import { AdminOperationsPanel } from './AdminOperationsPanel';
import {
  AdminActionModal,
  type AdminActionModalConfig,
} from './AdminActionModal';
import {
  ModerationQueue,
  type ModerationQueueProps,
} from '@/features/moderation/components/ModerationQueue';
import type {
  Institute,
  Programme,
  Scheme,
  Semester,
  SubjectOffering,
  University,
  UserRoleRow,
} from '@/types/database';

interface AuditLogRow {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  created_at: string;
}

interface AdminUserSummary {
  id: string;
  email: string;
}

interface CsvImportResult {
  dryRun?: boolean;
  validCount?: number;
  addCount?: number;
  updateCount?: number;
  createdCount?: number;
  updatedCount?: number;
  unchangedCount?: number;
  errorCount?: number;
  errors?: { lineNumber: number; message: string }[];
  preview?: {
    lineNumber: number;
    willChange: boolean;
    data: {
      action: 'add' | 'update';
      subject_offering_id?: string;
      current_subject_code?: string;
      subject_code: string;
      subject_name: string;
      subject_slug?: string;
    };
  }[];
  error?: string;
}

type CatalogueDeleteKind =
  | 'university'
  | 'institute'
  | 'programme'
  | 'scheme'
  | 'semester';

function slugifyCatalogueName(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

interface AdminConsoleProps {
  isSuperAdmin: boolean;
  autoPublishSetting: { enabled: boolean; threshold: number };
  activeRoles: UserRoleRow[];
  auditLogs: AuditLogRow[];
  users: AdminUserSummary[];
  universities: University[];
  institutes: Institute[];
  programmes: Programme[];
  schemes: Scheme[];
  semesters: Semester[];
  subjectOfferings: (SubjectOffering & {
    institute: Pick<Institute, 'short_name'> | null;
    programme: Pick<Programme, 'short_name'> | null;
    scheme: Pick<Scheme, 'code'> | null;
    semester: Pick<Semester, 'label' | 'number'> | null;
  })[];
  expiredSessionsCount?: number;
  platformControls?: PlatformControls;
  institutionLogos?: Record<string, string>;
  moderationData?: ModerationQueueProps;
  stats?: {
    approvedResources: number;
    pendingResources: number;
    openReports: number;
    activeCrs: number;
    expiredSessions: number;
  };
}

export function AdminConsole({
  isSuperAdmin,
  autoPublishSetting,
  activeRoles,
  auditLogs,
  users,
  universities,
  institutes,
  programmes,
  schemes,
  semesters,
  subjectOfferings,
  expiredSessionsCount = 0,
  platformControls = DEFAULT_PLATFORM_CONTROLS,
  institutionLogos = {},
  moderationData,
  stats = {
    approvedResources: 0,
    pendingResources: 0,
    openReports: 0,
    activeCrs: 0,
    expiredSessions: 0,
  },
}: AdminConsoleProps) {
  const router = useRouter();
  const [activePanel, setActivePanel] = useState<
    | 'overview'
    | 'institutions'
    | 'catalogue'
    | 'access'
    | 'moderation'
    | 'settings'
    | 'users'
    | 'resources'
    | 'audit'
    | 'maintenance'
    | 'security'
    | 'insights'
  >('overview');
  const [catalogueMode, setCatalogueMode] = useState<
    'edit' | 'create' | 'bulk' | 'delete'
  >('edit');
  const [catalogueEditor, setCatalogueEditor] = useState<
    'subjects' | 'semesters' | 'schemes' | 'programmes'
  >('subjects');

  // Auto-publish setting state
  const [autoEnabled, setAutoEnabled] = useState(autoPublishSetting.enabled);
  const [threshold, setThreshold] = useState(autoPublishSetting.threshold);
  const [settingMsg, setSettingMsg] = useState<string | null>(null);

  // Platform kill-switches & announcement state
  const [uploadsPaused, setUploadsPaused] = useState(platformControls.uploads_paused);
  const [maintenanceMode, setMaintenanceMode] = useState(
    platformControls.maintenance_mode
  );
  const [announcementEnabled, setAnnouncementEnabled] = useState(
    platformControls.announcement_enabled
  );
  const [announcementText, setAnnouncementText] = useState(
    platformControls.announcement_text
  );
  const [announcementTone, setAnnouncementTone] = useState<
    'info' | 'warning' | 'danger'
  >(platformControls.announcement_tone);
  const [controlsMsg, setControlsMsg] = useState<string | null>(null);

  // Role assignment state
  const [extraUsers, setExtraUsers] = useState<AdminUserSummary[]>([]);
  const allSelectableUsers = [...users, ...extraUsers.filter((eu) => !users.some((u) => u.id === eu.id))];
  const [targetUserId, setTargetUserId] = useState(users[0]?.id ?? '');
  const [userSearch, setUserSearch] = useState('');
  const [userSearchingServer, setUserSearchingServer] = useState(false);
  const filteredUsers = allSelectableUsers.filter((user) =>
    `${user.email} ${user.id}`.toLowerCase().includes(userSearch.toLowerCase())
  );
  const [roleType, setRoleType] = useState<
    'cr' | 'moderator' | 'institute_admin' | 'superadmin'
  >('cr');
  const [roleInstituteId, setRoleInstituteId] = useState(institutes[0]?.id ?? '');
  const [roleProgrammeId, setRoleProgrammeId] = useState('');
  const [semesterNumber, setSemesterNumber] = useState('');
  const [roleValidUntil, setRoleValidUntil] = useState('');
  const [roleListFilter, setRoleListFilter] = useState('');
  const [roleKindFilter, setRoleKindFilter] = useState<
    'all' | 'superadmin' | 'institute_admin' | 'moderator' | 'cr'
  >('all');
  const [roleMsg, setRoleMsg] = useState<string | null>(null);
  const [modalConfig, setModalConfig] = useState<AdminActionModalConfig | null>(null);

  const validPanels = new Set([
    'overview',
    'institutions',
    'catalogue',
    'access',
    'moderation',
    ...(isSuperAdmin
      ? ['settings', 'users', 'resources', 'audit', 'maintenance', 'security', 'insights']
      : []),
  ]);

  useEffect(() => {
    try {
      const tab = new URLSearchParams(window.location.search).get('tab');
      if (tab && validPanels.has(tab)) {
        setActivePanel(tab as typeof activePanel);
      }
    } catch {
      // Ignore URL parse errors
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function goToPanel(next: typeof activePanel) {
    setActivePanel(next);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', next);
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    } catch {
      // Ignore history errors
    }
  }

  const selectedRoleInstitute = institutes.find((i) => i.id === roleInstituteId);
  const filteredRoleProgrammes = selectedRoleInstitute
    ? programmes.filter((p) => p.university_id === selectedRoleInstitute.university_id)
    : programmes;

  // Catalogue creation state
  const [catKind, setCatKind] = useState<
    'programme' | 'scheme' | 'semester' | 'subject_offering'
  >('subject_offering');
  const [catUnivId, setCatUnivId] = useState(universities[0]?.id ?? '');
  const [catInstId, setCatInstId] = useState(institutes[0]?.id ?? '');
  const [catProgId, setCatProgId] = useState(programmes[0]?.id ?? '');
  const [catSchemeId, setCatSchemeId] = useState(schemes[0]?.id ?? '');
  const [catSemId, setCatSemId] = useState(semesters[0]?.id ?? '');
  const [catName, setCatName] = useState('');
  const [catShort, setCatShort] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [catSemNum, setCatSemNum] = useState('');
  const [catMsg, setCatMsg] = useState<string | null>(null);
  const [catIsError, setCatIsError] = useState(false);
  const [creatingCatalogue, setCreatingCatalogue] = useState(false);

  const createInstitutes = institutes.filter(
    (institute) => institute.university_id === catUnivId
  );
  const createProgrammes = programmes.filter(
    (programme) => programme.university_id === catUnivId
  );
  const createSchemes = schemes.filter(
    (scheme) => scheme.university_id === catUnivId
  );
  const effectiveCatProgId = createProgrammes.some((p) => p.id === catProgId)
    ? catProgId
    : (createProgrammes[0]?.id ?? '');
  const effectiveCatSchemeId = createSchemes.some((s) => s.id === catSchemeId)
    ? catSchemeId
    : (createSchemes[0]?.id ?? '');
  const createSemesters = semesters.filter(
    (semester) =>
      semester.programme_id === effectiveCatProgId &&
      semester.scheme_id === effectiveCatSchemeId
  );
  const effectiveCatSemId = createSemesters.some((s) => s.id === catSemId)
    ? catSemId
    : (createSemesters[0]?.id ?? '');
  const effectiveCatInstId = createInstitutes.some((i) => i.id === catInstId)
    ? catInstId
    : isSuperAdmin
      ? catInstId === ''
        ? ''
        : (createInstitutes[0]?.id ?? '')
      : (createInstitutes[0]?.id ?? '');

  const [editSubjectId, setEditSubjectId] = useState(subjectOfferings[0]?.id ?? '');
  const [subjectSearch, setSubjectSearch] = useState('');
  const selectedSubject = subjectOfferings.find(
    (item) => item.id === editSubjectId
  );
  const [subjectInstituteFilter, setSubjectInstituteFilter] = useState(
    selectedSubject
      ? selectedSubject.institute_id
        ? 'all'
        : 'university-wide'
      : 'all'
  );
  const visibleSubjectOfferings = subjectOfferings.filter((item) => {
    const matchesInstitute =
      subjectInstituteFilter === 'all'
        ? item.institute_id !== null
        : subjectInstituteFilter === 'university-wide'
          ? item.institute_id === null
          : item.institute_id === subjectInstituteFilter;
    if (!matchesInstitute) return false;
    const q = subjectSearch.trim().toLowerCase();
    if (!q) return true;
    return `${item.subject_code} ${item.subject_name} ${item.programme?.short_name ?? ''}`
      .toLowerCase()
      .includes(q);
  });
  const [subjectCode, setSubjectCode] = useState(
    selectedSubject?.subject_code ?? ''
  );
  const [subjectName, setSubjectName] = useState(
    selectedSubject?.subject_name ?? ''
  );
  const [subjectSlug, setSubjectSlug] = useState(selectedSubject?.slug ?? '');
  const [subjectActive, setSubjectActive] = useState(
    selectedSubject?.is_active ?? true
  );
  const [editSubjectSchemeId, setEditSubjectSchemeId] = useState(
    selectedSubject?.scheme_id ?? ''
  );
  const [editSubjectSemesterId, setEditSubjectSemesterId] = useState(
    selectedSubject?.semester_id ?? ''
  );
  const subjectSchemes = schemes.filter(
    (scheme) => scheme.university_id === selectedSubject?.university_id
  );
  const subjectSemesters = semesters.filter(
    (semester) =>
      semester.programme_id === selectedSubject?.programme_id &&
      semester.scheme_id === editSubjectSchemeId
  );
  const [editSchemeId, setEditSchemeId] = useState(schemes[0]?.id ?? '');
  const selectedScheme = schemes.find((scheme) => scheme.id === editSchemeId);
  const [schemeName, setSchemeName] = useState(selectedScheme?.name ?? '');
  const [schemeCode, setSchemeCode] = useState(selectedScheme?.code ?? '');
  const [schemeEffectiveYear, setSchemeEffectiveYear] = useState(
    selectedScheme?.effective_from_year?.toString() ?? ''
  );
  const [editSemesterId, setEditSemesterId] = useState(semesters[0]?.id ?? '');
  const selectedSemester = semesters.find((semester) => semester.id === editSemesterId);
  const [semesterLabelEdit, setSemesterLabelEdit] = useState(selectedSemester?.label ?? '');
  const [semesterNumberEdit, setSemesterNumberEdit] = useState(
    selectedSemester?.number?.toString() ?? '1'
  );
  const [editProgrammeId, setEditProgrammeId] = useState(programmes[0]?.id ?? '');
  const selectedProgramme = programmes.find((prog) => prog.id === editProgrammeId);
  const [programmeNameEdit, setProgrammeNameEdit] = useState(selectedProgramme?.name ?? '');
  const [programmeShortEdit, setProgrammeShortEdit] = useState(
    selectedProgramme?.short_name ?? ''
  );
  const [programmeSlugEdit, setProgrammeSlugEdit] = useState(selectedProgramme?.slug ?? '');
  const [programmeDurationEdit, setProgrammeDurationEdit] = useState(
    selectedProgramme?.duration_semesters?.toString() ?? '8'
  );
  const [programmeActiveEdit, setProgrammeActiveEdit] = useState(
    selectedProgramme?.is_active ?? true
  );

  function chooseSemester(id: string) {
    const item = semesters.find((s) => s.id === id);
    setEditSemesterId(id);
    setSemesterLabelEdit(item?.label ?? '');
    setSemesterNumberEdit(item?.number?.toString() ?? '1');
    setEditMsg(null);
  }

  function chooseProgramme(id: string) {
    const item = programmes.find((p) => p.id === id);
    setEditProgrammeId(id);
    setProgrammeNameEdit(item?.name ?? '');
    setProgrammeShortEdit(item?.short_name ?? '');
    setProgrammeSlugEdit(item?.slug ?? '');
    setProgrammeDurationEdit(item?.duration_semesters?.toString() ?? '8');
    setProgrammeActiveEdit(item?.is_active ?? true);
    setEditMsg(null);
  }
  const [schemeActive, setSchemeActive] = useState(
    selectedScheme?.is_active ?? true
  );
  const [editMsg, setEditMsg] = useState<string | null>(null);
  const [savingCatalogue, setSavingCatalogue] = useState(false);
  const [deleteKind, setDeleteKind] = useState<CatalogueDeleteKind>('institute');
  const [deleteRecordId, setDeleteRecordId] = useState(subjectOfferings[0]?.id ?? '');
  const [deletingCatalogue, setDeletingCatalogue] = useState(false);

  // Context-scoped bulk subject edit state
  const initialBulkSubject = subjectOfferings[0];
  const initialBulkUniversityId =
    initialBulkSubject?.university_id ??
    institutes[0]?.university_id ??
    universities[0]?.id ??
    '';
  const initialBulkProgrammeId =
    initialBulkSubject?.programme_id ??
    programmes.find((item) => item.university_id === initialBulkUniversityId)?.id ??
    '';
  const initialBulkSchemeId =
    initialBulkSubject?.scheme_id ??
    schemes.find((item) => item.university_id === initialBulkUniversityId)?.id ??
    '';
  const csvFileInputRef = useRef<HTMLInputElement>(null);
  const [bulkUniversityId, setBulkUniversityId] = useState(
    initialBulkUniversityId
  );
  const [bulkInstituteId, setBulkInstituteId] = useState(
    initialBulkSubject?.institute_id ??
      institutes.find((item) => item.university_id === initialBulkUniversityId)?.id ??
      (isSuperAdmin ? 'university-wide' : '')
  );
  const [bulkProgrammeId, setBulkProgrammeId] = useState(
    initialBulkProgrammeId
  );
  const [bulkSchemeId, setBulkSchemeId] = useState(
    initialBulkSchemeId
  );
  const [bulkSemesterId, setBulkSemesterId] = useState(
    initialBulkSubject?.semester_id ??
      semesters.find(
        (item) =>
          item.programme_id === initialBulkProgrammeId &&
          item.scheme_id === initialBulkSchemeId
      )?.id ??
      ''
  );
  const bulkInstitutes = institutes.filter(
    (institute) => institute.university_id === bulkUniversityId
  );
  const bulkProgrammes = programmes.filter(
    (programme) => programme.university_id === bulkUniversityId
  );
  const bulkSchemes = schemes.filter(
    (scheme) => scheme.university_id === bulkUniversityId
  );
  const bulkSemesters = semesters.filter(
    (semester) =>
      semester.programme_id === bulkProgrammeId &&
      semester.scheme_id === bulkSchemeId
  );
  const bulkOfferings = subjectOfferings.filter(
    (offering) =>
      offering.university_id === bulkUniversityId &&
      offering.institute_id ===
        (bulkInstituteId === 'university-wide' ? null : bulkInstituteId) &&
      offering.programme_id === bulkProgrammeId &&
      offering.scheme_id === bulkSchemeId &&
      offering.semester_id === bulkSemesterId
  );
  const bulkContextReady = Boolean(
    bulkUniversityId &&
      bulkInstituteId &&
      bulkProgrammeId &&
      bulkSchemeId &&
      bulkSemesterId
  );
  function getDeleteCandidates(kind: CatalogueDeleteKind) {
    if (kind === 'university') {
      return universities.map((item) => ({ id: item.id, label: `${item.short_name}: ${item.name}` }));
    }
    if (kind === 'institute') {
      return institutes.map((item) => ({ id: item.id, label: `${item.short_name}: ${item.name}` }));
    }
    if (kind === 'programme') {
      return programmes.map((item) => ({ id: item.id, label: `${item.short_name}: ${item.name}` }));
    }
    if (kind === 'scheme') {
      return schemes.map((item) => ({ id: item.id, label: `${item.name} (${item.code})` }));
    }
    if (kind === 'semester') {
      return semesters.map((item) => ({ id: item.id, label: item.label }));
    }
    return [];
  }
  const deleteCandidates = getDeleteCandidates(deleteKind);
  const [csvText, setCsvText] = useState('');
  const [csvMode, setCsvMode] = useState<'add' | 'update'>('add');
  const [csvReady, setCsvReady] = useState(false);
  const [csvLoading, setCsvLoading] = useState(false);
  const [csvResult, setCsvResult] = useState<CsvImportResult | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSettingMsg(null);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: autoEnabled, threshold }),
      });
      const json = (await res.json()) as { error?: string };
      setSettingMsg(res.ok ? 'Settings saved.' : json.error ?? 'Failed to save settings.');
      if (res.ok) router.refresh();
    } catch {
      setSettingMsg('Network error while saving settings.');
    }
  }

  async function savePlatformControls(e: React.FormEvent) {
    e.preventDefault();
    setControlsMsg(null);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          key: 'platform_controls',
          uploads_paused: uploadsPaused,
          maintenance_mode: maintenanceMode,
          announcement_enabled: announcementEnabled,
          announcement_text: announcementText,
          announcement_tone: announcementTone,
        }),
      });
      const json = (await res.json()) as { error?: string };
      setControlsMsg(
        res.ok ? 'Platform controls updated.' : json.error ?? 'Failed to save controls.'
      );
      if (res.ok) router.refresh();
    } catch {
      setControlsMsg('Network error while saving platform controls.');
    }
  }

  async function searchServerUsersForRole() {
    if (!isSuperAdmin || !userSearch.trim()) return;
    setUserSearchingServer(true);
    try {
      const res = await fetch(
        `/api/admin/users?q=${encodeURIComponent(userSearch.trim())}`
      );
      const json = (await res.json()) as { users?: AdminUserSummary[] };
      if (res.ok && json.users && json.users.length > 0) {
        const matched = json.users;
        setExtraUsers((prev) => {
          const seen = new Set(prev.map((u) => u.id));
          return [...prev, ...matched.filter((u) => !seen.has(u.id))];
        });
        const firstMatch = matched[0];
        if (firstMatch) setTargetUserId(firstMatch.id);
      }
    } finally {
      setUserSearchingServer(false);
    }
  }

  async function assignRole(e: React.FormEvent) {
    e.preventDefault();
    setRoleMsg(null);
    try {
      const scopedInstitute =
        roleType === 'cr' || roleType === 'institute_admin'
          ? roleInstituteId || null
          : null;
      const res = await fetch('/api/admin/roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: targetUserId,
          role: roleType === 'superadmin' || roleType === 'institute_admin'
            ? 'admin'
            : roleType,
          institute_id: scopedInstitute,
          programme_id: roleType === 'cr' && roleProgrammeId ? roleProgrammeId : null,
          semester_number:
            roleType === 'cr' && semesterNumber.trim()
              ? Number(semesterNumber)
              : null,
          valid_until: roleValidUntil
            ? new Date(`${roleValidUntil}T23:59:59Z`).toISOString()
            : null,
        }),
      });
      const json = (await res.json()) as { error?: string };
      setRoleMsg(res.ok ? 'Role assigned.' : json.error ?? 'Failed to assign role.');
      if (res.ok) router.refresh();
    } catch {
      setRoleMsg('Network error while assigning the role.');
    }
  }

  function revokeRole(roleId: string) {
    const target = activeRoles.find((r) => r.id === roleId);
    const targetEmail =
      allSelectableUsers.find((u) => u.id === target?.user_id)?.email ??
      target?.user_id ??
      'this user';
    setModalConfig({
      title: 'Revoke Role Assignment',
      description: `Immediately revoke ${target?.role.toUpperCase() ?? 'this'} access for ${targetEmail}? They will lose scoped permissions right away.`,
      confirmLabel: 'Revoke Role',
      tone: 'danger',
      onConfirm: async () => {
        setRoleMsg(null);
        try {
          const res = await fetch('/api/admin/roles', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ role_id: roleId }),
          });
          const json = (await res.json()) as { error?: string };
          if (!res.ok) {
            setRoleMsg(json.error ?? 'Failed to revoke role.');
            return;
          }
          setRoleMsg('Role revoked.');
          router.refresh();
        } catch {
          setRoleMsg('Network error while revoking the role.');
        }
      },
    });
  }

  function updateRoleExpiry(roleId: string, currentValidUntil: string | null) {
    const defaultVal = currentValidUntil
      ? new Date(currentValidUntil).toISOString().slice(0, 10)
      : '';
    setModalConfig({
      title: 'Update Role Expiry',
      description:
        'Set a term expiration date for this role assignment, or clear it so access stays active until revoked.',
      confirmLabel: 'Save Expiry',
      showDateInput: true,
      dateLabel: 'Valid until',
      initialDate: defaultVal,
      allowClearDate: true,
      onConfirm: async ({ date }) => {
        setRoleMsg(null);
        try {
          const res = await fetch('/api/admin/roles', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              role_id: roleId,
              valid_until: date ? new Date(`${date}T23:59:59Z`).toISOString() : null,
            }),
          });
          const json = (await res.json()) as { error?: string };
          if (!res.ok) {
            setRoleMsg(json.error ?? 'Failed to update expiry.');
            return;
          }
          setRoleMsg(date ? `Expiry updated to ${date}.` : 'Expiry cleared.');
          router.refresh();
        } catch {
          setRoleMsg('Network error while updating role expiry.');
        }
      },
    });
  }

  async function createCatalogueItem(e: React.FormEvent) {
    e.preventDefault();
    setCatMsg(null);
    setCatIsError(false);

    if (catKind === 'subject_offering' && !effectiveCatSemId) {
      setCatIsError(true);
      setCatMsg(
        'Select or create a semester for this programme and scheme before adding a subject.'
      );
      return;
    }

    let payload: Record<string, unknown>;
    if (catKind === 'programme') {
      payload = {
        kind: 'programme',
        university_id: catUnivId,
        name: catName,
        short_name: catShort,
        slug: catSlug,
        duration_semesters: Number(catSemNum) || 8,
      };
    } else if (catKind === 'scheme') {
      payload = {
        kind: 'scheme',
        university_id: catUnivId,
        name: catName,
        code: catShort,
      };
    } else if (catKind === 'semester') {
      payload = {
        kind: 'semester',
        programme_id: effectiveCatProgId,
        scheme_id: effectiveCatSchemeId,
        number: Number(catSemNum),
        label: catName || `Semester ${catSemNum}`,
      };
    } else {
      payload = {
        kind: 'subject_offering',
        university_id: catUnivId,
        institute_id: effectiveCatInstId || null,
        programme_id: effectiveCatProgId,
        scheme_id: effectiveCatSchemeId,
        semester_id: effectiveCatSemId,
        subject_code: catShort,
        subject_name: catName,
        slug: catSlug,
      };
    }

    setCreatingCatalogue(true);
    try {
      const res = await fetch('/api/admin/catalogue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setCatIsError(true);
        setCatMsg(json.error ?? 'Failed to create item.');
      } else {
        const labelMap: Record<typeof catKind, string> = {
          subject_offering: 'Subject',
          programme: 'Programme',
          scheme: 'Scheme',
          semester: 'Semester',
        };
        setCatIsError(false);
        setCatMsg(`${labelMap[catKind]} created successfully.`);
        setCatName('');
        setCatShort('');
        setCatSlug('');
        router.refresh();
      }
    } catch {
      setCatIsError(true);
      setCatMsg('Network error while creating catalogue record.');
    } finally {
      setCreatingCatalogue(false);
    }
  }

  function chooseSubject(id: string) {
    const item = subjectOfferings.find((subject) => subject.id === id);
    setEditSubjectId(id);
    setSubjectCode(item?.subject_code ?? '');
    setSubjectName(item?.subject_name ?? '');
    setSubjectSlug(item?.slug ?? '');
    setSubjectActive(item?.is_active ?? true);
    setEditSubjectSchemeId(item?.scheme_id ?? '');
    setEditSubjectSemesterId(item?.semester_id ?? '');
    setEditMsg(null);
  }

  function chooseSubjectScheme(schemeId: string) {
    const semesterChoices = semesters.filter(
      (semester) =>
        semester.programme_id === selectedSubject?.programme_id &&
        semester.scheme_id === schemeId
    );
    const matchingSemester = semesterChoices.find(
      (semester) => semester.number === selectedSubject?.semester?.number
    );
    setEditSubjectSchemeId(schemeId);
    setEditSubjectSemesterId(
      matchingSemester?.id ?? semesterChoices[0]?.id ?? ''
    );
    setEditMsg(null);
  }

  function chooseScheme(id: string) {
    const item = schemes.find((scheme) => scheme.id === id);
    setEditSchemeId(id);
    setSchemeName(item?.name ?? '');
    setSchemeCode(item?.code ?? '');
    setSchemeEffectiveYear(item?.effective_from_year?.toString() ?? '');
    setSchemeActive(item?.is_active ?? true);
    setEditMsg(null);
  }

  async function updateCatalogueItem(
    e: React.FormEvent,
    payload: Record<string, unknown>
  ) {
    e.preventDefault();
    setEditMsg(null);
    setSavingCatalogue(true);
    try {
      const res = await fetch('/api/admin/catalogue', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setEditMsg(json.error ?? 'Failed to update catalogue item.');
        return;
      }
      setEditMsg('Catalogue item updated.');
      router.refresh();
    } catch {
      setEditMsg('Network error while updating catalogue item.');
    } finally {
      setSavingCatalogue(false);
    }
  }

  async function loadCsvFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setCsvReady(false);
    setCsvResult(null);
    setCsvError(null);
    try {
      setCsvText(await file.text());
    } catch {
      setCsvError('Could not read the selected CSV file.');
    }
  }

  function resetCsvReview() {
    setCsvText('');
    if (csvFileInputRef.current) csvFileInputRef.current.value = '';
    setCsvReady(false);
    setCsvResult(null);
    setCsvError(null);
  }

  function downloadSubjectsCsv() {
    const escapeCsv = (value: string) => `"${value.replace(/"/g, '""')}"`;
    const rows = [
      ['action', 'subject_offering_id', 'current_subject_code', 'subject_code', 'subject_name'],
      ...bulkOfferings.map((item) => [
        'update',
        item.id,
        item.subject_code,
        item.subject_code,
        item.subject_name,
      ]),
    ];
    const csv = rows.map((row) => row.map(escapeCsv).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'unipyq-subject-updates.csv';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  function downloadAddSubjectsCsvTemplate() {
    const blob = new Blob(['subject_code,subject_name\n'], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'unipyq-new-subjects.csv';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  function deleteCatalogueItem() {
    const item = deleteCandidates.find((candidate) => candidate.id === deleteRecordId);
    if (!item) return;
    setModalConfig({
      title: 'Delete Catalogue Record',
      description: `Delete "${item.label}"? This only succeeds if no resources or child records reference it.`,
      confirmLabel: 'Delete Record',
      tone: 'danger',
      onConfirm: async () => {
        setEditMsg(null);
        setDeletingCatalogue(true);
        try {
          const res = await fetch('/api/admin/catalogue', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ kind: deleteKind, id: deleteRecordId }),
          });
          const json = (await res.json()) as { error?: string };
          if (!res.ok) {
            setEditMsg(json.error ?? 'Could not delete the catalogue record.');
            return;
          }
          setEditMsg('Catalogue record deleted.');
          setDeleteRecordId('');
          router.refresh();
        } catch {
          setEditMsg('Network error while deleting the catalogue record.');
        } finally {
          setDeletingCatalogue(false);
        }
      },
    });
  }

  function deleteSubjectOffering(id: string) {
    const subject = subjectOfferings.find((item) => item.id === id);
    if (!subject) return;
    setModalConfig({
      title: 'Delete Subject Offering',
      description: `Delete "${subject.subject_code}: ${subject.subject_name}"? This only succeeds if no resources reference it.`,
      confirmLabel: 'Delete Subject',
      tone: 'danger',
      onConfirm: async () => {
        setEditMsg(null);
        setDeletingCatalogue(true);
        try {
          const res = await fetch('/api/admin/catalogue', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ kind: 'subject_offering', id }),
          });
          const json = (await res.json()) as { error?: string };
          if (!res.ok) {
            setEditMsg(json.error ?? 'Could not delete the subject.');
            return;
          }
          setEditMsg('Subject deleted.');
          setEditSubjectId('');
          router.refresh();
        } catch {
          setEditMsg('Network error while deleting the subject.');
        } finally {
          setDeletingCatalogue(false);
        }
      },
    });
  }

  async function runCsvImport(dryRun: boolean) {
    setCsvLoading(true);
    setCsvError(null);
    setCsvResult(null);
    setCsvReady(false);
    try {
      const res = await fetch('/api/admin/import-csv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          csv: csvText,
          mode: csvMode,
          dryRun,
          university_id: bulkUniversityId,
          institute_id:
            bulkInstituteId === 'university-wide' ? null : bulkInstituteId || null,
          programme_id: bulkProgrammeId,
          scheme_id: bulkSchemeId,
          semester_id: bulkSemesterId,
        }),
      });
      const json = (await res.json()) as CsvImportResult;
      if (!res.ok) {
        setCsvError(json.error ?? 'The CSV request failed.');
        return;
      }

      setCsvResult(json);
      const hasErrors = (json.errors?.length ?? 0) > 0;
      if (dryRun) {
        setCsvReady(
          json.dryRun === true &&
            !hasErrors &&
            (json.validCount ?? 0) > 0
        );
      } else {
        setCsvReady(false);
        if (json.dryRun === false) router.refresh();
      }
    } catch {
      setCsvError('Network error while processing the CSV.');
    } finally {
      setCsvLoading(false);
    }
  }

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[224px_minmax(0,1fr)]">
      <aside
        aria-label="Admin dashboard navigation"
        className="space-y-5 lg:sticky lg:top-24 lg:border-r lg:border-neutral-200 lg:pr-5"
      >
        <div>
          <p className="mb-1.5 px-2.5 text-[11px] font-medium uppercase tracking-wider text-neutral-400">
            Directory
          </p>
          <nav className="flex flex-row gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
            <button
              type="button"
              aria-current={activePanel === 'overview' ? 'page' : undefined}
              onClick={() => goToPanel('overview')}
              className={`flex shrink-0 items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] transition lg:w-full ${
                activePanel === 'overview'
                  ? 'bg-neutral-100 font-semibold text-neutral-950 dark:bg-neutral-800 dark:text-white'
                  : 'text-neutral-600 hover:bg-neutral-100/70 hover:text-neutral-900'
              }`}
            >
              <span className="flex items-center gap-2">
                <LayoutDashboard className="h-4 w-4 shrink-0" />
                <span>Overview</span>
              </span>
            </button>
            {(
              [
                {
                  id: 'institutions',
                  label: isSuperAdmin ? 'Institutions' : 'Institute profile',
                  badge: String(institutes.length),
                  icon: Building2,
                },
                {
                  id: 'catalogue',
                  label: 'Catalogue',
                  badge: String(subjectOfferings.length),
                  icon: BookOpen,
                },
                {
                  id: 'access',
                  label: isSuperAdmin ? 'Roles & access' : 'CR assignments',
                  badge: String(activeRoles.length),
                  icon: ShieldCheck,
                },
              ] as const
            ).map(({ id, label, badge, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-current={activePanel === id ? 'page' : undefined}
                onClick={() => goToPanel(id)}
                className={`flex shrink-0 items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] transition lg:w-full ${
                  activePanel === id
                    ? 'bg-neutral-100 font-semibold text-neutral-950 dark:bg-neutral-800 dark:text-white'
                    : 'text-neutral-600 hover:bg-neutral-100/70 hover:text-neutral-900'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{label}</span>
                </span>
                <span className="text-[11px] tabular-nums text-neutral-400">
                  {badge}
                </span>
              </button>
            ))}
          </nav>
        </div>

        <div>
          <p className="mb-1.5 px-2.5 text-[11px] font-medium uppercase tracking-wider text-neutral-400">
            Content
          </p>
          <nav className="flex flex-row gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
            <button
              type="button"
              aria-current={activePanel === 'moderation' ? 'page' : undefined}
              onClick={() => goToPanel('moderation')}
              className={`flex shrink-0 items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] transition lg:w-full ${
                activePanel === 'moderation'
                  ? 'bg-neutral-100 font-semibold text-neutral-950 dark:bg-neutral-800 dark:text-white'
                  : 'text-neutral-600 hover:bg-neutral-100/70 hover:text-neutral-900'
              }`}
            >
              <span className="flex items-center gap-2">
                <Shield className="h-4 w-4 shrink-0" />
                <span>Moderation queue</span>
              </span>
              {stats.pendingResources > 0 && (
                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-amber-800">
                  {stats.pendingResources}
                </span>
              )}
            </button>
            <Link
              href="/test/upload"
              className="flex shrink-0 items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] text-neutral-600 transition hover:bg-neutral-100/70 hover:text-neutral-900 lg:w-full"
            >
              <span className="flex items-center gap-2">
                <Upload className="h-4 w-4 shrink-0" />
                <span>Upload material</span>
              </span>
            </Link>
          </nav>
        </div>

        {isSuperAdmin && (
          <div>
            <p className="mb-1.5 px-2.5 text-[11px] font-medium uppercase tracking-wider text-neutral-400">
              System
            </p>
            <nav className="flex flex-row gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
              {(
                [
                  { id: 'users', label: 'Users', icon: Users, alertCount: 0 },
                  { id: 'resources', label: 'Resources', icon: FileSearch, alertCount: 0 },
                  { id: 'insights', label: 'Insights & health', icon: Activity, alertCount: 0 },
                  { id: 'security', label: 'Security & reports', icon: ShieldAlert, alertCount: stats.openReports },
                  { id: 'audit', label: 'Audit logs', icon: ScrollText, alertCount: 0 },
                  { id: 'maintenance', label: 'Cleanup & merge', icon: GitMerge, alertCount: stats.expiredSessions },
                  { id: 'settings', label: 'Settings', icon: Settings, alertCount: 0 },
                ] as const
              ).map(({ id, label, icon: Icon, alertCount }) => (
                <button
                  key={id}
                  type="button"
                  aria-current={activePanel === id ? 'page' : undefined}
                  onClick={() => goToPanel(id)}
                  className={`flex shrink-0 items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] transition lg:w-full ${
                    activePanel === id
                      ? 'bg-neutral-100 font-semibold text-neutral-950 dark:bg-neutral-800 dark:text-white'
                      : 'text-neutral-600 hover:bg-neutral-100/70 hover:text-neutral-900'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{label}</span>
                  </span>
                  {alertCount > 0 && (
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                        id === 'security'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {alertCount}
                    </span>
                  )}
                </button>
              ))}
            </nav>
          </div>
        )}
      </aside>

      <div className="min-w-0 space-y-6">

      {activePanel === 'overview' && (
        <div role="tabpanel" className="space-y-6">
          <section
            aria-label="Actionable overview"
            className={`grid gap-3 sm:grid-cols-2 ${isSuperAdmin ? 'lg:grid-cols-5' : 'lg:grid-cols-3'}`}
          >
            <div className="rounded-xl border border-neutral-200 bg-white p-4">
              <p className="text-xs font-medium text-neutral-500">Approved Materials</p>
              <p className="mt-1 text-2xl font-semibold text-neutral-900">
                {stats.approvedResources}
              </p>
            </div>
            <button
              type="button"
              onClick={() => goToPanel('moderation')}
              className="rounded-xl border border-neutral-200 bg-white p-4 text-left transition hover:border-amber-400"
            >
              <p className="text-xs font-medium text-neutral-500">Pending Review</p>
              <p className="mt-1 text-2xl font-semibold text-amber-700">
                {stats.pendingResources}
              </p>
              <p className="mt-1 text-[11px] font-medium text-amber-700">
                Open queue &rarr;
              </p>
            </button>
            <button
              type="button"
              onClick={() => goToPanel('access')}
              className="rounded-xl border border-neutral-200 bg-white p-4 text-left transition hover:border-emerald-500"
            >
              <p className="text-xs font-medium text-neutral-500">Active CRs</p>
              <p className="mt-1 text-2xl font-semibold text-neutral-900">
                {stats.activeCrs}
              </p>
              <p className="mt-1 text-[11px] font-medium text-emerald-700">
                Manage roles &rarr;
              </p>
            </button>
            {isSuperAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => goToPanel('security')}
                  className="rounded-xl border border-neutral-200 bg-white p-4 text-left transition hover:border-red-400"
                >
                  <p className="text-xs font-medium text-neutral-500">Open Reports</p>
                  <p className="mt-1 text-2xl font-semibold text-red-700">
                    {stats.openReports}
                  </p>
                  <p className="mt-1 text-[11px] font-medium text-red-700">
                    Review reports &rarr;
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => goToPanel('maintenance')}
                  className="rounded-xl border border-neutral-200 bg-white p-4 text-left transition hover:border-emerald-500"
                >
                  <p className="text-xs font-medium text-neutral-500">Expired Sessions</p>
                  <p className="mt-1 text-2xl font-semibold text-neutral-900">
                    {stats.expiredSessions}
                  </p>
                  <p className="mt-1 text-[11px] font-medium text-emerald-700">
                    Clean up &rarr;
                  </p>
                </button>
              </>
            )}
          </section>

          <section className="rounded-2xl border border-neutral-200 bg-white p-6">
            <h2 className="text-base font-semibold text-neutral-900">
              {isSuperAdmin ? 'Platform Workflows' : 'Institute Workflows'}
            </h2>
            <p className="mt-1 text-xs text-neutral-600">
              {isSuperAdmin
                ? 'Choose a workflow below to manage institutions, people, content, or security.'
                : 'Follow these steps to set up subjects, assign CRs, and review student uploads for your institute.'}
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <button
                type="button"
                onClick={() => goToPanel('institutions')}
                className="group flex flex-col justify-between rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-left transition hover:border-emerald-500 hover:bg-white"
              >
                <div>
                  <p className="text-sm font-semibold text-neutral-900">
                    {isSuperAdmin ? '1. Institutions & Logos' : '1. Institute Profile'}
                  </p>
                  <p className="mt-1 text-xs text-neutral-600">
                    {isSuperAdmin
                      ? 'Add universities, colleges, and official logo URLs.'
                      : 'Update your institute name, city, and visibility.'}
                  </p>
                </div>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  Open <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => goToPanel('catalogue')}
                className="group flex flex-col justify-between rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-left transition hover:border-emerald-500 hover:bg-white"
              >
                <div>
                  <p className="text-sm font-semibold text-neutral-900">
                    2. Academic Catalogue
                  </p>
                  <p className="mt-1 text-xs text-neutral-600">
                    Manage semesters, subjects, and bulk CSV imports.
                  </p>
                </div>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  Open <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => goToPanel('access')}
                className="group flex flex-col justify-between rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-left transition hover:border-emerald-500 hover:bg-white"
              >
                <div>
                  <p className="text-sm font-semibold text-neutral-900">
                    {isSuperAdmin ? '3. Roles & Hierarchy' : '3. Appoint CRs'}
                  </p>
                  <p className="mt-1 text-xs text-neutral-600">
                    {isSuperAdmin
                      ? 'Assign Institute Admins, Moderators, and semester CRs.'
                      : 'Assign or revoke Class Representatives for your institute.'}
                  </p>
                </div>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  Open <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => goToPanel('moderation')}
                className="group flex flex-col justify-between rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-left transition hover:border-emerald-500 hover:bg-white"
              >
                <div>
                  <p className="text-sm font-semibold text-neutral-900">
                    4. Review Submissions
                  </p>
                  <p className="mt-1 text-xs text-neutral-600">
                    Approve or reject pending PYQs, notes, and video links.
                  </p>
                </div>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  Open Moderation <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </button>

              {isSuperAdmin ? (
                <>
                  <button
                    type="button"
                    onClick={() => goToPanel('security')}
                    className="group flex flex-col justify-between rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-left transition hover:border-emerald-500 hover:bg-white"
                  >
                    <div>
                      <p className="text-sm font-semibold text-neutral-900">
                        5. Security, Reports &amp; Requests
                      </p>
                      <p className="mt-1 text-xs text-neutral-600">
                        Inspect failed logins, rate limits, reports, and college requests.
                      </p>
                    </div>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                      Open <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => goToPanel('settings')}
                    className="group flex flex-col justify-between rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-left transition hover:border-emerald-500 hover:bg-white"
                  >
                    <div>
                      <p className="text-sm font-semibold text-neutral-900">
                        6. Kill-Switches &amp; Banner
                      </p>
                      <p className="mt-1 text-xs text-neutral-600">
                        Pause uploads, enable maintenance mode, or post a site notice.
                      </p>
                    </div>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                      Open <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => goToPanel('insights')}
                    className="group flex flex-col justify-between rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-left transition hover:border-emerald-500 hover:bg-white"
                  >
                    <div>
                      <p className="text-sm font-semibold text-neutral-900">
                        7. Insights, Storage &amp; Requests
                      </p>
                      <p className="mt-1 text-xs text-neutral-600">
                        Storage health, duplicate hashes, student requests, top uploaders, and JSON backup.
                      </p>
                    </div>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                      Open <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </button>
                </>
              ) : (
                <Link
                  href="/test/upload"
                  className="group flex flex-col justify-between rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-left transition hover:border-emerald-500 hover:bg-white"
                >
                  <div>
                    <p className="text-sm font-semibold text-neutral-900">
                      5. Publish Material
                    </p>
                    <p className="mt-1 text-xs text-neutral-600">
                      Upload PYQs, class notes, or curated video links directly.
                    </p>
                  </div>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                    Go to Upload <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              )}
            </div>
          </section>

          {isSuperAdmin && auditLogs.length > 0 && (
            <section className="rounded-2xl border border-neutral-200 bg-white p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-neutral-900">
                  Recent Platform Activity
                </h2>
                <button
                  type="button"
                  onClick={() => goToPanel('audit')}
                  className="text-xs font-medium text-emerald-700 hover:underline"
                >
                  Full audit logs &rarr;
                </button>
              </div>
              <div className="mt-3 divide-y divide-neutral-100">
                {auditLogs.slice(0, 8).map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs text-neutral-600"
                  >
                    <span>
                      <strong className="font-mono text-neutral-900">{log.action}</strong>{' '}
                      <span className="text-neutral-500">({log.entity_type})</span>
                    </span>
                    <span className="text-neutral-400">
                      {new Date(log.created_at).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {activePanel === 'institutions' && (
        <InstitutionManagement
          isSuperAdmin={isSuperAdmin}
          universities={universities}
          institutes={institutes}
          institutionLogos={institutionLogos}
        />
      )}

      {activePanel === 'catalogue' && (
        <div className="space-y-5" role="tabpanel">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-neutral-200 pb-3">
            <div>
              <h2 className="text-lg font-semibold text-neutral-900">
                Academic Catalogue
              </h2>
              <p className="mt-0.5 text-xs text-neutral-500">
                Manage programmes, schemes, semesters, and subject offerings.
              </p>
            </div>
            <div
              role="group"
              aria-label="Catalogue actions"
              className="flex flex-wrap items-center gap-1 rounded-lg bg-neutral-100 p-1"
            >
              <button
                type="button"
                aria-pressed={catalogueMode === 'edit'}
                onClick={() => setCatalogueMode('edit')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  catalogueMode === 'edit'
                    ? 'bg-white text-neutral-900 shadow-xs'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Edit
              </button>
              <button
                type="button"
                aria-pressed={catalogueMode === 'create'}
                onClick={() => setCatalogueMode('create')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  catalogueMode === 'create'
                    ? 'bg-white text-neutral-900 shadow-xs'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Add new
              </button>
              <button
                type="button"
                aria-pressed={catalogueMode === 'bulk'}
                onClick={() => setCatalogueMode('bulk')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  catalogueMode === 'bulk'
                    ? 'bg-white text-neutral-900 shadow-xs'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Bulk CSV
              </button>
              {isSuperAdmin && (
                <button
                  type="button"
                  aria-pressed={catalogueMode === 'delete'}
                  onClick={() => setCatalogueMode('delete')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                    catalogueMode === 'delete'
                      ? 'bg-red-600 text-white shadow-xs'
                      : 'text-neutral-600 hover:text-red-700'
                  }`}
                >
                  Delete unused
                </button>
              )}
            </div>
          </div>

          {catalogueMode === 'create' && (
            <section className="rounded-xl border border-neutral-200 bg-white p-6 sm:p-8">
              <h2 className="text-lg font-semibold text-neutral-900">
                {isSuperAdmin
                  ? 'Add Subject, Semester, Programme, or Scheme'
                  : 'Add Subject or Semester'}
              </h2>
              <p className="mt-1 text-xs text-neutral-600">
                {isSuperAdmin
                  ? 'Pick what you want to create below. Parent options automatically filter child dropdowns.'
                  : 'Create a semester or subject offering for an institute you administer.'}
              </p>

              <form onSubmit={createCatalogueItem} className="mt-6 space-y-6">
          <div className="space-y-1.5">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              1. Record type
            </span>
            <div className="inline-flex flex-wrap gap-1 rounded-lg bg-neutral-100 p-1" role="group" aria-label="Record type">
              {(isSuperAdmin
                ? ([
                    ['subject_offering', 'Subject'],
                    ['semester', 'Semester'],
                    ['programme', 'Programme'],
                    ['scheme', 'Scheme'],
                  ] as const)
                : ([
                    ['subject_offering', 'Subject'],
                    ['semester', 'Semester'],
                  ] as const)
              ).map(([kind, label]) => (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={catKind === kind}
                  onClick={() => {
                    setCatKind(kind);
                    setCatMsg(null);
                    if (kind === 'programme' || kind === 'subject_offering') {
                      setCatSlug(slugifyCatalogueName(catName));
                    }
                  }}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                    catKind === kind
                      ? 'bg-white text-neutral-900 shadow-xs'
                      : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1 border-t border-neutral-100 pt-5">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              2. Where it belongs
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {(isSuperAdmin || universities.length > 1) && (
              <label className="space-y-1.5 text-xs font-medium text-neutral-700">
                <span>University</span>
                <select
                  value={catUnivId}
                  onChange={(e) => {
                    const nextUniv = e.target.value;
                    const nextInst = institutes.find((i) => i.university_id === nextUniv)?.id ?? '';
                    const nextProg = programmes.find((p) => p.university_id === nextUniv)?.id ?? '';
                    const nextScheme = schemes.find((s) => s.university_id === nextUniv)?.id ?? '';
                    const nextSem =
                      semesters.find(
                        (s) => s.programme_id === nextProg && s.scheme_id === nextScheme
                      )?.id ?? '';
                    setCatUnivId(nextUniv);
                    setCatInstId(isSuperAdmin ? '' : nextInst);
                    setCatProgId(nextProg);
                    setCatSchemeId(nextScheme);
                    setCatSemId(nextSem);
                  }}
                  className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                >
                  {universities.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.short_name}: {u.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {catKind === 'subject_offering' && (
              <label className="space-y-1.5 text-xs font-medium text-neutral-700">
                <span>College / institute</span>
                <select
                  value={effectiveCatInstId}
                  onChange={(e) => {
                    const instituteId = e.target.value;
                    setCatInstId(instituteId);
                    const institute = institutes.find(
                      (item) => item.id === instituteId
                    );
                    if (institute) setCatUnivId(institute.university_id);
                  }}
                  required={!isSuperAdmin}
                  className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                >
                  {isSuperAdmin && (
                    <option value="">University-wide (all institutes)</option>
                  )}
                  {createInstitutes.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.short_name}: {i.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {(catKind === 'semester' || catKind === 'subject_offering') && (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="space-y-1.5 text-xs font-medium text-neutral-700">
                  <span>Programme</span>
                  <select
                    value={effectiveCatProgId}
                    onChange={(e) => {
                      const nextProg = e.target.value;
                      const nextSem =
                        semesters.find(
                          (s) =>
                            s.programme_id === nextProg &&
                            s.scheme_id === effectiveCatSchemeId
                        )?.id ?? '';
                      setCatProgId(nextProg);
                      setCatSemId(nextSem);
                    }}
                    required
                    className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                  >
                    {createProgrammes.length === 0 ? (
                      <option value="">No programmes for this university</option>
                    ) : (
                      createProgrammes.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.short_name}: {p.name}
                        </option>
                      ))
                    )}
                  </select>
                </label>
                <label className="space-y-1.5 text-xs font-medium text-neutral-700">
                  <span>Scheme</span>
                  <select
                    value={effectiveCatSchemeId}
                    onChange={(e) => {
                      const nextScheme = e.target.value;
                      const nextSem =
                        semesters.find(
                          (s) =>
                            s.programme_id === effectiveCatProgId &&
                            s.scheme_id === nextScheme
                        )?.id ?? '';
                      setCatSchemeId(nextScheme);
                      setCatSemId(nextSem);
                    }}
                    required
                    className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                  >
                    {createSchemes.length === 0 ? (
                      <option value="">No schemes for this university</option>
                    ) : (
                      createSchemes.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.code})
                        </option>
                      ))
                    )}
                  </select>
                </label>
                {catKind === 'subject_offering' && (
                  <label className="space-y-1.5 text-xs font-medium text-neutral-700">
                    <span>Semester</span>
                    <select
                      value={effectiveCatSemId}
                      onChange={(e) => setCatSemId(e.target.value)}
                      required
                      disabled={createSemesters.length === 0}
                      className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm disabled:bg-neutral-100"
                    >
                      {createSemesters.length === 0 ? (
                        <option value="">No semesters created yet</option>
                      ) : (
                        createSemesters.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))
                      )}
                    </select>
                  </label>
                )}
              </div>

              {catKind === 'subject_offering' && createSemesters.length === 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  <span>
                    No semesters exist yet for the selected programme and scheme.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setCatKind('semester');
                      setCatMsg(null);
                    }}
                    className="rounded border border-amber-300 bg-white px-2.5 py-1 font-medium text-amber-900 hover:bg-amber-100"
                  >
                    Create semester first
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="border-t border-neutral-100 pt-5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              3. Record details
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <label className="space-y-1.5 text-xs font-medium text-neutral-700">
              <span>
                {catKind === 'semester'
                  ? 'Semester label'
                  : catKind === 'subject_offering'
                    ? 'Subject name'
                    : catKind === 'scheme'
                      ? 'Scheme name'
                      : 'Programme name'}
              </span>
              <input
                type="text"
                required={catKind !== 'semester'}
                value={catName}
                onChange={(e) => {
                  setCatName(e.target.value);
                  if (catKind === 'programme' || catKind === 'subject_offering') {
                    setCatSlug(slugifyCatalogueName(e.target.value));
                  }
                }}
                placeholder={
                  catKind === 'semester'
                    ? 'e.g. Semester 1 (Group A)'
                    : catKind === 'subject_offering'
                      ? 'e.g. Data Structures'
                      : ''
                }
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </label>
            {catKind !== 'semester' && (
              <label className="space-y-1.5 text-xs font-medium text-neutral-700">
                <span>
                  {catKind === 'subject_offering'
                    ? 'Subject code'
                    : catKind === 'scheme'
                      ? 'Scheme code'
                      : 'Short name'}
                </span>
                <input
                  type="text"
                  required
                  value={catShort}
                  onChange={(e) => setCatShort(e.target.value)}
                  placeholder={
                    catKind === 'subject_offering'
                      ? 'e.g. PCC-CS305'
                      : catKind === 'scheme'
                        ? 'e.g. 2022'
                        : 'e.g. BTECH-CSE'
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                />
              </label>
            )}
            {(catKind === 'programme' || catKind === 'subject_offering') && (
              <label className="space-y-1.5 text-xs font-medium text-neutral-700">
                <span>Public URL slug (auto-generated)</span>
                <input
                  type="text"
                  required
                  value={catSlug}
                  onChange={(e) => setCatSlug(e.target.value)}
                  placeholder="Generated from the name"
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                />
              </label>
            )}
            {(catKind === 'programme' || catKind === 'semester') && (
              <label className="space-y-1.5 text-xs font-medium text-neutral-700">
                <span>{catKind === 'programme' ? 'Programme length (semesters)' : 'Semester number'}</span>
                <input
                  type="number"
                  min={1}
                  max={16}
                  value={catSemNum}
                  onChange={(e) => setCatSemNum(e.target.value)}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                />
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-neutral-100 pt-4">
            <button
              type="submit"
              disabled={creatingCatalogue}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {creatingCatalogue
                ? 'Creating...'
                : `Add ${
                    catKind === 'subject_offering'
                      ? 'Subject'
                      : catKind.charAt(0).toUpperCase() + catKind.slice(1)
                  }`}
            </button>
          </div>
          {catMsg && (
            <p
              role="status"
              className={`rounded-lg border px-3 py-2 text-xs ${
                catIsError
                  ? 'border-red-200 bg-red-50 text-red-800'
                  : 'border-green-200 bg-green-50 text-green-800'
              }`}
            >
              {catMsg}
            </p>
          )}
        </form>
      </section>
          )}

      {/* Catalogue editing */}
      {catalogueMode === 'edit' && (
      <section className="rounded-xl border border-neutral-200 bg-white p-6 sm:p-8">
        <h2 className="text-lg font-semibold text-neutral-900">
          {isSuperAdmin ? 'Edit academic catalogue' : 'Edit subject offerings'}
        </h2>
        <p className="mt-1 text-xs text-neutral-600">
          Select an individual subject, then update its details or availability.
          Subject name and code changes also update linked uploads.
        </p>
        {editMsg && (
          <p className="mt-3 rounded-lg bg-neutral-50 px-3 py-2 text-xs text-neutral-700" role="status">
            {editMsg}
          </p>
        )}

        <div className="mt-6 space-y-5">
          <div
            role="group"
            aria-label="Choose catalogue editor"
            className="inline-flex flex-wrap gap-1 rounded-lg bg-neutral-100 p-1"
          >
            <button
              type="button"
              aria-pressed={catalogueEditor === 'subjects'}
              onClick={() => setCatalogueEditor('subjects')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                catalogueEditor === 'subjects'
                  ? 'bg-white text-neutral-900 shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Subjects <span className="ml-1 tabular-nums text-neutral-400">{subjectOfferings.length}</span>
            </button>
            <button
              type="button"
              aria-pressed={catalogueEditor === 'semesters'}
              onClick={() => setCatalogueEditor('semesters')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                catalogueEditor === 'semesters'
                  ? 'bg-white text-neutral-900 shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Semesters <span className="ml-1 tabular-nums text-neutral-400">{semesters.length}</span>
            </button>
            {isSuperAdmin && (
              <>
                <button
                  type="button"
                  aria-pressed={catalogueEditor === 'schemes'}
                  onClick={() => setCatalogueEditor('schemes')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                    catalogueEditor === 'schemes'
                      ? 'bg-white text-neutral-900 shadow-xs'
                      : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  Schemes <span className="ml-1 tabular-nums text-neutral-400">{schemes.length}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={catalogueEditor === 'programmes'}
                  onClick={() => setCatalogueEditor('programmes')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                    catalogueEditor === 'programmes'
                      ? 'bg-white text-neutral-900 shadow-xs'
                      : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  Programmes <span className="ml-1 tabular-nums text-neutral-400">{programmes.length}</span>
                </button>
              </>
            )}
          </div>
          <div className="max-w-5xl">
          {catalogueEditor === 'subjects' && (
          <form
            onSubmit={(e) =>
              updateCatalogueItem(e, {
                kind: 'subject_offering',
                id: editSubjectId,
                subject_code: subjectCode,
                subject_name: subjectName,
                slug: subjectSlug,
                is_active: subjectActive,
                scheme_id: editSubjectSchemeId,
                semester_id: editSubjectSemesterId,
              })
            }
            className="space-y-3"
          >
            <h3 className="font-medium text-neutral-900">Subject offering</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-xs font-medium text-neutral-700">
                <span>Institute filter</span>
                <select
                  value={subjectInstituteFilter}
                  onChange={(event) => {
                    const filter = event.target.value;
                    const options = subjectOfferings.filter((item) => {
                      if (filter === 'all') return item.institute_id !== null;
                      if (filter === 'university-wide') return item.institute_id === null;
                      return item.institute_id === filter;
                    });
                    setSubjectInstituteFilter(filter);
                    chooseSubject(options[0]?.id ?? '');
                  }}
                  className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="all">All institutes ({subjectOfferings.filter((item) => item.institute_id !== null).length})</option>
                  {institutes.map((institute) => (
                    <option key={institute.id} value={institute.id}>
                      {institute.short_name}: {institute.name}
                    </option>
                  ))}
                  {isSuperAdmin && (
                    <option value="university-wide">
                      University-wide ({subjectOfferings.filter((item) => item.institute_id === null).length})
                    </option>
                  )}
                </select>
              </label>
              <label className="block space-y-1 text-xs font-medium text-neutral-700">
                <span>Filter by code or name</span>
                <input
                  type="text"
                  value={subjectSearch}
                  onChange={(e) => setSubjectSearch(e.target.value)}
                  placeholder="Type code, subject name, or programme..."
                  className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                />
              </label>
            </div>
            <label className="block space-y-1 text-xs font-medium text-neutral-700">
              <span>Select subject ({visibleSubjectOfferings.length} shown)</span>
              <select
                value={editSubjectId}
                onChange={(e) => chooseSubject(e.target.value)}
                required
                disabled={visibleSubjectOfferings.length === 0}
                className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
              >
                {visibleSubjectOfferings.length === 0 ? (
                  <option value="">No matching subjects</option>
                ) : (
                  visibleSubjectOfferings.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.subject_code}: {item.subject_name} -{' '}
                      {item.programme?.short_name ?? 'Program'}
                      {item.semester?.number ? ` · Sem ${item.semester.number}` : ''}
                      {item.scheme?.code ? ` · ${item.scheme.code}` : ''}
                      {item.institute?.short_name
                        ? ` · ${item.institute.short_name}`
                        : ' · University-wide'}
                      {item.is_active ? '' : ' (inactive)'}
                    </option>
                  ))
                )}
              </select>
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-xs font-medium text-neutral-700">
                <span>Scheme</span>
                <select
                  value={editSubjectSchemeId}
                  onChange={(e) => chooseSubjectScheme(e.target.value)}
                  required
                  disabled={!subjectSchemes.length}
                  aria-label="Subject scheme"
                  className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                >
                  {subjectSchemes.map((scheme) => (
                    <option key={scheme.id} value={scheme.id}>
                      {scheme.name} ({scheme.code})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1 text-xs font-medium text-neutral-700">
                <span>Semester</span>
                <select
                  value={editSubjectSemesterId}
                  onChange={(e) => setEditSubjectSemesterId(e.target.value)}
                  required
                  disabled={!subjectSemesters.length}
                  aria-label="Subject semester"
                  className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                >
                  {subjectSemesters.map((semester) => (
                    <option key={semester.id} value={semester.id}>
                      {semester.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {!subjectSemesters.length && selectedSubject && (
              <p className="text-xs text-amber-700">
                No semesters exist for this programme and scheme. Add a semester
                for the selected scheme before changing this subject.
              </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-xs font-medium text-neutral-700">
                <span>Subject code</span>
                <input
                  value={subjectCode}
                  onChange={(e) => setSubjectCode(e.target.value)}
                  required
                  minLength={2}
                  maxLength={40}
                  placeholder="Subject code"
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block space-y-1 text-xs font-medium text-neutral-700">
                <span>Subject URL slug</span>
                <input
                  value={subjectSlug}
                  onChange={(e) => setSubjectSlug(e.target.value)}
                  required
                  pattern="[a-z0-9-]+"
                  placeholder="Subject URL slug"
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                />
              </label>
            </div>
            <label className="block space-y-1 text-xs font-medium text-neutral-700">
              <span>Subject name</span>
              <input
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                required
                minLength={2}
                maxLength={160}
                placeholder="Subject name"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="flex items-center gap-2 text-sm text-neutral-700">
              <input
                type="checkbox"
                checked={subjectActive}
                onChange={(e) => setSubjectActive(e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
              Subject is active and visible
            </label>
            <div className="flex items-center justify-between gap-3 border-t border-neutral-100 pt-4">
              <button
                type="button"
                onClick={() => deleteSubjectOffering(editSubjectId)}
                disabled={!editSubjectId || savingCatalogue || deletingCatalogue}
                className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
              >
                {deletingCatalogue ? 'Deleting...' : 'Delete subject'}
              </button>
              <button
                type="submit"
                disabled={!editSubjectId || savingCatalogue || deletingCatalogue}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {savingCatalogue ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </form>
          )}

          {isSuperAdmin && catalogueEditor === 'schemes' && (
            <form
              onSubmit={(e) =>
                updateCatalogueItem(e, {
                  kind: 'scheme',
                  id: editSchemeId,
                  name: schemeName,
                  code: schemeCode,
                  effective_from_year: schemeEffectiveYear
                    ? Number(schemeEffectiveYear)
                    : null,
                  is_active: schemeActive,
                })
              }
              className="space-y-3"
            >
              <h3 className="font-medium text-neutral-900">Scheme settings</h3>
              <select
                value={editSchemeId}
                onChange={(e) => chooseScheme(e.target.value)}
                required
                disabled={!schemes.length}
                className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
              >
                {schemes.map((scheme) => (
                  <option key={scheme.id} value={scheme.id}>
                    {scheme.name} ({scheme.code})
                    {scheme.is_active ? '' : ' (inactive)'}
                  </option>
                ))}
              </select>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={schemeName}
                  onChange={(e) => setSchemeName(e.target.value)}
                  required
                  minLength={2}
                  maxLength={120}
                  placeholder="Scheme name"
                  className="rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                />
                <input
                  value={schemeCode}
                  onChange={(e) => setSchemeCode(e.target.value)}
                  required
                  maxLength={32}
                  placeholder="Scheme code"
                  className="rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                />
              </div>
              <input
                type="number"
                value={schemeEffectiveYear}
                onChange={(e) => setSchemeEffectiveYear(e.target.value)}
                min={1990}
                max={2100}
                placeholder="Effective from year (optional)"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
              <label className="flex items-center gap-2 text-sm text-neutral-700">
                <input
                  type="checkbox"
                  checked={schemeActive}
                  onChange={(e) => setSchemeActive(e.target.checked)}
                  className="h-4 w-4 accent-emerald-600"
                />
                Scheme is active and available to students
              </label>
              <button
                type="submit"
                disabled={!editSchemeId || savingCatalogue}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {savingCatalogue ? 'Saving...' : 'Save scheme'}
              </button>
            </form>
          )}

          {catalogueEditor === 'semesters' && (
            <form
              onSubmit={(e) =>
                updateCatalogueItem(e, {
                  kind: 'semester',
                  id: editSemesterId,
                  label: semesterLabelEdit,
                  number: Number(semesterNumberEdit),
                })
              }
              className="space-y-3"
            >
              <h3 className="font-medium text-neutral-900">Semester settings</h3>
              <label className="block space-y-1 text-xs font-medium text-neutral-700">
                <span>Select semester</span>
                <select
                  value={editSemesterId}
                  onChange={(e) => chooseSemester(e.target.value)}
                  required
                  disabled={!semesters.length}
                  className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                >
                  {semesters.map((semester) => {
                    const prog = programmes.find((p) => p.id === semester.programme_id);
                    const sch = schemes.find((s) => s.id === semester.scheme_id);
                    return (
                      <option key={semester.id} value={semester.id}>
                        {semester.label} (Sem {semester.number} · {prog?.short_name ?? 'Programme'} · {sch?.code ?? 'Scheme'})
                      </option>
                    );
                  })}
                </select>
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1 text-xs font-medium text-neutral-700">
                  <span>Semester label</span>
                  <input
                    value={semesterLabelEdit}
                    onChange={(e) => setSemesterLabelEdit(e.target.value)}
                    required
                    minLength={1}
                    maxLength={40}
                    placeholder="e.g. Semester 1 (Group A)"
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="block space-y-1 text-xs font-medium text-neutral-700">
                  <span>Semester number (1 to 16)</span>
                  <input
                    type="number"
                    min={1}
                    max={16}
                    required
                    value={semesterNumberEdit}
                    onChange={(e) => setSemesterNumberEdit(e.target.value)}
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <button
                type="submit"
                disabled={!editSemesterId || savingCatalogue}
                className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                {savingCatalogue ? 'Saving...' : 'Save semester'}
              </button>
            </form>
          )}

          {isSuperAdmin && catalogueEditor === 'programmes' && (
            <form
              onSubmit={(e) =>
                updateCatalogueItem(e, {
                  kind: 'programme',
                  id: editProgrammeId,
                  name: programmeNameEdit,
                  short_name: programmeShortEdit,
                  slug: programmeSlugEdit,
                  duration_semesters: Number(programmeDurationEdit),
                  is_active: programmeActiveEdit,
                })
              }
              className="space-y-3"
            >
              <h3 className="font-medium text-neutral-900">Programme settings</h3>
              <label className="block space-y-1 text-xs font-medium text-neutral-700">
                <span>Select programme</span>
                <select
                  value={editProgrammeId}
                  onChange={(e) => chooseProgramme(e.target.value)}
                  required
                  disabled={!programmes.length}
                  className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                >
                  {programmes.map((prog) => (
                    <option key={prog.id} value={prog.id}>
                      {prog.short_name}: {prog.name}
                      {prog.is_active ? '' : ' (inactive)'}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1 text-xs font-medium text-neutral-700">
                  <span>Programme name</span>
                  <input
                    value={programmeNameEdit}
                    onChange={(e) => setProgrammeNameEdit(e.target.value)}
                    required
                    minLength={2}
                    maxLength={160}
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="block space-y-1 text-xs font-medium text-neutral-700">
                  <span>Short name</span>
                  <input
                    value={programmeShortEdit}
                    onChange={(e) => setProgrammeShortEdit(e.target.value)}
                    required
                    minLength={1}
                    maxLength={40}
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1 text-xs font-medium text-neutral-700">
                  <span>URL slug</span>
                  <input
                    value={programmeSlugEdit}
                    onChange={(e) => setProgrammeSlugEdit(e.target.value)}
                    required
                    pattern="[a-z0-9-]+"
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="block space-y-1 text-xs font-medium text-neutral-700">
                  <span>Length (semesters)</span>
                  <input
                    type="number"
                    min={1}
                    max={16}
                    required
                    value={programmeDurationEdit}
                    onChange={(e) => setProgrammeDurationEdit(e.target.value)}
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <label className="flex items-center gap-2 text-sm text-neutral-700">
                <input
                  type="checkbox"
                  checked={programmeActiveEdit}
                  onChange={(e) => setProgrammeActiveEdit(e.target.checked)}
                  className="h-4 w-4 accent-emerald-600"
                />
                Programme is active and visible
              </label>
              <button
                type="submit"
                disabled={!editProgrammeId || savingCatalogue}
                className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                {savingCatalogue ? 'Saving...' : 'Save programme'}
              </button>
            </form>
          )}

          </div>
        </div>
      </section>
      )}
      {catalogueMode === 'delete' && isSuperAdmin && (
        <section className="rounded-2xl border border-red-200 bg-white p-6 sm:p-8">
          <div className="mb-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-red-700">
              Superadmin action
            </p>
            <h2 className="mt-1 text-lg font-semibold text-neutral-900">
              Delete an unused catalogue record
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-neutral-600">
              Choose the record type, then the specific record. Records connected to
              uploads, users, or other catalogue entries cannot be deleted; deactivate
              those instead to preserve existing data.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-[minmax(12rem,0.7fr)_minmax(18rem,1.3fr)_auto]">
            <label className="space-y-1.5 text-sm font-medium text-neutral-700">
              <span>Record type</span>
              <select
                value={deleteKind}
                onChange={(event) => {
                  const kind = event.target.value as CatalogueDeleteKind;
                  setDeleteKind(kind);
                  setDeleteRecordId(getDeleteCandidates(kind)[0]?.id ?? '');
                }}
                className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5"
              >
                <option value="university">University</option>
                <option value="institute">College / institute</option>
                <option value="programme">Programme</option>
                <option value="scheme">Scheme</option>
                <option value="semester">Semester</option>
              </select>
            </label>
            <label className="space-y-1.5 text-sm font-medium text-neutral-700">
              <span>Record</span>
              <select
                value={deleteRecordId}
                onChange={(event) => setDeleteRecordId(event.target.value)}
                disabled={!deleteCandidates.length}
                className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 disabled:bg-neutral-100"
              >
                {deleteCandidates.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={deleteCatalogueItem}
              disabled={!deleteRecordId || deletingCatalogue}
              className="self-end rounded-lg border border-red-300 px-5 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              {deletingCatalogue ? 'Deleting...' : 'Delete record'}
            </button>
          </div>
        </section>
      )}
          {catalogueMode === 'bulk' && (
            <section className="space-y-6 rounded-xl border border-neutral-200 bg-white p-6 sm:p-8">
              <div>
                <h2 className="mt-1 text-lg font-semibold text-neutral-900">
                  Import or update subjects from CSV
                </h2>
                <p className="mt-1 max-w-3xl text-sm text-neutral-600">
                  Adding and updating use the same CSV workflow. If a subject code already exists in the selected context, its name is updated while keeping all existing uploaded files; if it does not exist, it is added.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                <label className="space-y-1 text-xs font-medium text-neutral-700">
                  <span>University</span>
                  <select
                    value={bulkUniversityId}
                    onChange={(event) => {
                      const universityId = event.target.value;
                      const nextInstitute = institutes.find((item) => item.university_id === universityId);
                      const nextProgramme = programmes.find((item) => item.university_id === universityId);
                      const nextScheme = schemes.find((item) => item.university_id === universityId);
                      setBulkUniversityId(universityId);
                      setBulkInstituteId(nextInstitute?.id ?? (isSuperAdmin ? 'university-wide' : ''));
                      setBulkProgrammeId(nextProgramme?.id ?? '');
                      setBulkSchemeId(nextScheme?.id ?? '');
                      setBulkSemesterId(
                        semesters.find(
                          (item) =>
                            item.programme_id === nextProgramme?.id &&
                            item.scheme_id === nextScheme?.id
                        )?.id ?? ''
                      );
                      resetCsvReview();
                    }}
                    required
                    className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                  >
                    {universities.map((item) => (
                      <option key={item.id} value={item.id}>{item.short_name}: {item.name}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs font-medium text-neutral-700">
                  <span>Institute</span>
                  <select
                    value={bulkInstituteId}
                    onChange={(event) => {
                      setBulkInstituteId(event.target.value);
                      resetCsvReview();
                    }}
                    required
                    className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                  >
                    {isSuperAdmin && <option value="university-wide">University-wide</option>}
                    {bulkInstitutes.map((item) => (
                      <option key={item.id} value={item.id}>{item.short_name}: {item.name}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs font-medium text-neutral-700">
                  <span>Programme</span>
                  <select
                    value={bulkProgrammeId}
                    onChange={(event) => {
                      const programmeId = event.target.value;
                      setBulkProgrammeId(programmeId);
                      setBulkSemesterId(
                        semesters.find(
                          (item) => item.programme_id === programmeId && item.scheme_id === bulkSchemeId
                        )?.id ?? ''
                      );
                      resetCsvReview();
                    }}
                    required
                    className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                  >
                    {bulkProgrammes.map((item) => (
                      <option key={item.id} value={item.id}>{item.short_name}: {item.name}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs font-medium text-neutral-700">
                  <span>Scheme</span>
                  <select
                    value={bulkSchemeId}
                    onChange={(event) => {
                      const schemeId = event.target.value;
                      setBulkSchemeId(schemeId);
                      setBulkSemesterId(
                        semesters.find(
                          (item) => item.programme_id === bulkProgrammeId && item.scheme_id === schemeId
                        )?.id ?? ''
                      );
                      resetCsvReview();
                    }}
                    required
                    className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                  >
                    {bulkSchemes.map((item) => (
                      <option key={item.id} value={item.id}>{item.name} ({item.code})</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs font-medium text-neutral-700">
                  <span>Semester</span>
                  <select
                    value={bulkSemesterId}
                    onChange={(event) => {
                      setBulkSemesterId(event.target.value);
                      resetCsvReview();
                    }}
                    required
                    className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                  >
                    {bulkSemesters.map((item) => (
                      <option key={item.id} value={item.id}>{item.label}</option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-3 rounded-lg bg-neutral-50 p-4">
                <p className="text-sm text-neutral-700">
                  {bulkOfferings.length} existing subject{bulkOfferings.length === 1 ? '' : 's'} in this selection.
                </p>
                <button
                  type="button"
                  onClick={downloadAddSubjectsCsvTemplate}
                  className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-100"
                >
                  Download blank template
                </button>
                <button
                  type="button"
                  onClick={downloadSubjectsCsv}
                  disabled={!bulkOfferings.length}
                  className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-100 disabled:opacity-50"
                >
                  Download existing subjects CSV
                </button>
                <p className="w-full text-xs text-neutral-600">
                  Use two columns: <code>subject_code,subject_name</code> (e.g.{' '}
                  <code>CS-401,Operating Systems</code>). Existing subject codes will have their
                  name updated with existing files preserved; new codes will be added.
                </p>
              </div>

              <div className="space-y-3">
                <label
                  htmlFor="catalogue-csv-file"
                  className="block text-sm font-medium text-neutral-900"
                >
                  Upload a CSV file
                </label>
                <input
                  id="catalogue-csv-file"
                  ref={csvFileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={loadCsvFile}
                  className="block w-full text-sm text-neutral-700 file:mr-3 file:rounded-lg file:border-0 file:bg-neutral-100 file:px-4 file:py-2 file:font-medium hover:file:bg-neutral-200"
                />
                <label
                  htmlFor="catalogue-csv-text"
                  className="block text-sm font-medium text-neutral-900"
                >
                  Or paste/edit CSV text
                </label>
                <textarea
                  id="catalogue-csv-text"
                  rows={8}
                  value={csvText}
                  onChange={(e) => {
                    setCsvText(e.target.value);
                    setCsvReady(false);
                    setCsvResult(null);
                    setCsvError(null);
                  }}
                  className="w-full rounded-lg border border-neutral-300 p-3 font-mono text-xs"
                  spellCheck={false}
                />
                <p className="text-xs text-neutral-500">
                  {csvMode === 'add'
                    ? 'A header row is optional. Add one subject per row with its code and name. Do not include an existing code or record ID.'
                    : 'Use the downloaded file so each row has an existing record ID or current subject code. Only rows you edit will be changed; unchanged rows are skipped automatically.'}{' '}
                  Subject codes must be 2–40 characters and names 2–160 characters.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 border-t border-neutral-100 pt-4">
                <button
                  type="button"
                  onClick={() => runCsvImport(true)}
                  disabled={
                    !bulkContextReady ||
                    (csvMode === 'update' && !bulkOfferings.length) ||
                    csvLoading
                  }
                  className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-50 disabled:opacity-50"
                >
                  {csvLoading ? 'Checking...' : '1. Check CSV'}
                </button>
                <button
                  type="button"
                  onClick={() => runCsvImport(false)}
                  disabled={
                    !csvReady ||
                    !bulkContextReady ||
                    csvLoading
                  }
                  className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  2. Apply CSV Changes
                </button>
                {csvReady && (
                  <span
                    className="rounded-lg border border-green-200 bg-green-50 px-3 py-1.5 text-sm font-medium text-green-800"
                    role="status"
                  >
                    CSV is valid. No changes have been made yet.
                  </span>
                )}
              </div>

              {csvError && (
                <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">
                  {csvError}
                </p>
              )}
              {csvResult && (
                <div className="space-y-3 rounded-lg bg-neutral-50 p-4" role="status">
                  <p className="text-sm font-medium text-neutral-900">
                    {csvResult.dryRun
                      ? csvResult.errors?.length
                        ? 'Please fix the listed CSV issues and check again. No changes were made.'
                        : `${csvResult.addCount ?? 0} subject(s) will be added, ${csvResult.updateCount ?? 0} updated, and ${csvResult.unchangedCount ?? 0} unchanged skipped. No changes have been made yet.`
                      : `${csvResult.createdCount ?? 0} subject(s) added, ${csvResult.updatedCount ?? 0} updated, ${csvResult.unchangedCount ?? 0} unchanged skipped.`}
                  </p>
                  {!!csvResult.errors?.length && (
                    <div className="space-y-2">
                      <ul className="list-inside list-disc space-y-1 text-sm text-red-700">
                        {csvResult.errors.map((error, index) => (
                          <li key={`${error.lineNumber}-${index}`}>
                            Row {error.lineNumber}: {error.message}
                          </li>
                        ))}
                      </ul>
                      {(csvResult.errorCount ?? csvResult.errors.length) > csvResult.errors.length && (
                        <p className="text-xs text-neutral-600">
                          Showing the first {csvResult.errors.length} of {csvResult.errorCount} issues.
                        </p>
                      )}
                    </div>
                  )}
                  {!!csvResult.preview?.length && (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[28rem] text-left text-xs">
                        <thead className="text-neutral-500">
                          <tr>
                            <th className="py-2 pr-3">Action</th>
                            <th className="py-2 pr-3">Current subject</th>
                            <th className="py-2 pr-3">New code</th>
                            <th className="py-2">New name</th>
                            <th className="py-2 pl-3">Result</th>
                          </tr>
                        </thead>
                        <tbody>
                          {csvResult.preview.map((row) => (
                            <tr key={row.lineNumber} className="border-t border-neutral-200">
                              <td className="py-2 pr-3">{row.data.action}</td>
                              <td className="py-2 pr-3">
                                {row.data.action === 'add'
                                  ? 'New subject'
                                  : row.data.current_subject_code || row.data.subject_slug || 'Record ID'}
                              </td>
                              <td className="py-2 pr-3">{row.data.subject_code}</td>
                              <td className="py-2">{row.data.subject_name}</td>
                              <td className="py-2 pl-3">
                                {row.willChange
                                  ? csvMode === 'add'
                                    ? 'Will add'
                                    : 'Will update'
                                  : 'No change - skipped'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* 2. Role Management */}
      {activePanel === 'access' && (
      <div role="tabpanel" className="space-y-5">
        <header>
          <h2 className="text-xl font-semibold text-neutral-900">Users &amp; access</h2>
          <p className="mt-1 text-sm text-neutral-600">
            {isSuperAdmin
              ? 'Assign student representatives, institute administrators, moderators, and superadmins.'
              : 'Assign and manage CR roles within your institute.'}
          </p>
        </header>
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <section className="rounded-2xl border border-neutral-200 bg-white p-6">
        <h3 className="text-lg font-semibold text-neutral-900">Assign a role</h3>
        <form onSubmit={assignRole} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            {users.length > 0 ? (
              <div className="space-y-2 sm:col-span-2">
                <div className="flex gap-2">
                  <input
                    type="search"
                    aria-label="Find a user by email or UUID"
                    value={userSearch}
                    onChange={(e) => {
                      const value = e.target.value;
                      setUserSearch(value);
                      const matchingUsers = allSelectableUsers.filter((candidate) =>
                        `${candidate.email} ${candidate.id}`
                          .toLowerCase()
                          .includes(value.toLowerCase())
                      );
                      if (!matchingUsers.some((candidate) => candidate.id === targetUserId)) {
                        setTargetUserId(matchingUsers[0]?.id ?? '');
                      }
                    }}
                    placeholder="Find user by email or UUID"
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  />
                  {isSuperAdmin && userSearch.trim().length > 1 && (
                    <button
                      type="button"
                      disabled={userSearchingServer}
                      onClick={searchServerUsersForRole}
                      className="shrink-0 rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
                    >
                      {userSearchingServer ? '...' : 'Search all'}
                    </button>
                  )}
                </div>
                {filteredUsers.length > 0 ? (
                  <select
                    value={targetUserId}
                    required
                    aria-label="User to assign"
                    onChange={(e) => setTargetUserId(e.target.value)}
                    className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                  >
                    {filteredUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.email} ({u.id.slice(0, 8)}...)
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-xs text-neutral-500">
                    No matching users in this admin scope.
                  </p>
                )}
              </div>
            ) : (
              <input
                type="text"
                required
                value={targetUserId}
                onChange={(e) => setTargetUserId(e.target.value)}
                placeholder="User UUID"
                className="rounded-lg border border-neutral-300 px-3 py-2 text-sm sm:col-span-2"
              />
            )}

            <select
              value={roleType}
              aria-label="Role to assign"
              onChange={(e) => setRoleType(e.target.value as typeof roleType)}
              className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
            >
              <option value="cr">CR</option>
              {isSuperAdmin && (
                <>
                  <option value="moderator">Global moderator</option>
                  <option value="institute_admin">Institute admin</option>
                  <option value="superadmin">Superadmin</option>
                </>
              )}
            </select>
          </div>

          {(roleType === 'cr' || roleType === 'institute_admin') && (
            <div className="grid gap-3 sm:grid-cols-3">
              <select
                value={roleInstituteId}
                aria-label="Institute scope"
                onChange={(e) => {
                  const nextInstId = e.target.value;
                  setRoleInstituteId(nextInstId);
                  const nextInst = institutes.find((i) => i.id === nextInstId);
                  if (
                    nextInst &&
                    roleProgrammeId &&
                    !programmes.some(
                      (p) =>
                        p.id === roleProgrammeId &&
                        p.university_id === nextInst.university_id
                    )
                  ) {
                    setRoleProgrammeId('');
                  }
                }}
                required={roleType === 'institute_admin' || !isSuperAdmin}
                className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
              >
                {roleType === 'cr' && isSuperAdmin && (
                  <option value="">All institutes</option>
                )}
                {institutes.map((i) => {
                  const univ = universities.find((u) => u.id === i.university_id);
                  return (
                    <option key={i.id} value={i.id}>
                      {i.short_name}
                      {univ ? ` (${univ.short_name})` : ''}
                    </option>
                  );
                })}
              </select>
              {roleType === 'cr' && (
                <>
                  <select
                    value={roleProgrammeId}
                    aria-label="Programme scope"
                    onChange={(e) => setRoleProgrammeId(e.target.value)}
                    className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">All programmes</option>
                    {filteredRoleProgrammes.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.short_name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    aria-label="Semester scope"
                    min={1}
                    max={16}
                    value={semesterNumber}
                    onChange={(e) => setSemesterNumber(e.target.value)}
                    placeholder="Semester (blank = all)"
                    className="rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  />
                </>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-neutral-600">
              <span>Expires (optional):</span>
              <input
                type="date"
                value={roleValidUntil}
                onChange={(e) => setRoleValidUntil(e.target.value)}
                className="rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs text-neutral-800"
              />
            </label>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={
                !targetUserId ||
                ((roleType === 'cr' || roleType === 'institute_admin') &&
                  (roleType === 'institute_admin' || !isSuperAdmin) &&
                  !roleInstituteId)
              }
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
            >
              Assign Role
            </button>
            {roleMsg && (
              <span className="text-xs text-neutral-700" role="status">{roleMsg}</span>
            )}
          </div>
        </form>
        </section>
        <section className="rounded-2xl border border-neutral-200 bg-white p-6">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-semibold text-neutral-900">
              Active assignments <span className="text-neutral-500">({activeRoles.length})</span>
            </h3>
            <input
              type="search"
              value={roleListFilter}
              onChange={(e) => setRoleListFilter(e.target.value)}
              placeholder="Filter by email, institute, programme..."
              className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'All'],
                ['superadmin', 'Superadmin'],
                ['institute_admin', 'Inst. Admin'],
                ['moderator', 'Moderator'],
                ['cr', 'CR'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setRoleKindFilter(id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                  roleKindFilter === id
                    ? 'bg-neutral-900 text-white dark:bg-emerald-600'
                    : 'border border-neutral-200 bg-neutral-50 text-neutral-600 hover:bg-neutral-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-4 space-y-2">
          {activeRoles
            .filter((r) => {
              if (roleKindFilter === 'superadmin' && !(r.role === 'admin' && !r.institute_id)) return false;
              if (roleKindFilter === 'institute_admin' && !(r.role === 'admin' && r.institute_id)) return false;
              if (roleKindFilter === 'moderator' && r.role !== 'moderator') return false;
              if (roleKindFilter === 'cr' && r.role !== 'cr') return false;
              if (!roleListFilter.trim()) return true;
              const matchedUser = allSelectableUsers.find((u) => u.id === r.user_id);
              const instName = institutes.find((i) => i.id === r.institute_id)?.short_name ?? '';
              const progName = programmes.find((p) => p.id === r.programme_id)?.short_name ?? '';
              const haystack = `${r.role} ${matchedUser?.email ?? ''} ${r.user_id} ${instName} ${progName} sem ${r.semester_number ?? ''}`.toLowerCase();
              return haystack.includes(roleListFilter.toLowerCase());
            })
            .map((r) => {
            const matchedUser = allSelectableUsers.find((u) => u.id === r.user_id);
            const instName = r.institute_id
              ? institutes.find((i) => i.id === r.institute_id)?.short_name ?? 'Institute'
              : null;
            const progName = r.programme_id
              ? programmes.find((p) => p.id === r.programme_id)?.short_name ?? 'Programme'
              : null;
            return (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-neutral-100 bg-neutral-50 px-3 py-2 text-xs"
              >
                <span>
                  <strong>
                    {r.role === 'admin'
                      ? r.institute_id
                        ? 'INSTITUTE ADMIN'
                        : 'SUPERADMIN'
                      : r.role.toUpperCase()}
                  </strong>
                  {instName && <> &middot; {instName}</>}
                  {progName && <> &middot; {progName}</>}
                  {r.role === 'cr' && (
                    <>
                      {' '}&middot;{' '}
                      {r.semester_number ? `Sem ${r.semester_number}` : 'All sems'}
                    </>
                  )}
                  {' '}&middot;{' '}
                  {matchedUser?.email ?? r.user_id}
                  {r.valid_until && (
                    <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-800">
                      Exp {new Date(r.valid_until).toLocaleDateString()}
                    </span>
                  )}
                </span>
                {r.role === 'admin' && !r.institute_id ? (
                  <span className="rounded bg-neutral-200 px-2 py-0.5 text-[10px] font-semibold text-neutral-600">
                    Protected
                  </span>
                ) : (
                  <div className="flex items-center gap-2.5">
                    {isSuperAdmin && (
                      <button
                        type="button"
                        onClick={() => updateRoleExpiry(r.id, r.valid_until)}
                        className="text-neutral-600 hover:underline"
                      >
                        Expiry
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => revokeRole(r.id)}
                      className="text-red-600 hover:underline"
                    >
                      Revoke
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        </section>
        </div>
      </div>
      )}

      {activePanel === 'moderation' && moderationData && (
        <section
          role="tabpanel"
          className="rounded-2xl border border-neutral-200 bg-white p-6"
        >
          <div className="mb-5 border-b border-neutral-100 pb-4">
            <h2 className="text-base font-semibold text-neutral-900">
              Moderation Queue
            </h2>
            <p className="mt-0.5 text-xs text-neutral-500">
              Review pending PYQs, notes, video links, and user reports.
            </p>
          </div>
          <ModerationQueue {...moderationData} />
        </section>
      )}
      {isSuperAdmin && activePanel === 'settings' && (
        <div role="tabpanel" className="space-y-6">
      {/* 3. CR Auto-Publish Toggle */}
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
            <span className="text-xs font-medium text-green-700">{settingMsg}</span>
          )}
        </form>
      </section>

      <section className="rounded-xl border border-neutral-200 bg-white p-5">
        <h2 className="text-lg font-semibold text-neutral-900">
          Platform Kill-Switches &amp; Site Banner
        </h2>
        <p className="mt-1 text-xs text-neutral-600">
          Emergency controls for pausing uploads or displaying a site-wide notice.
          Superadmins bypass upload pauses.
        </p>
        <form onSubmit={savePlatformControls} className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-6">
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={uploadsPaused}
                onChange={(e) => setUploadsPaused(e.target.checked)}
                className="h-4 w-4 accent-amber-600"
              />
              Pause new uploads (CRs &amp; moderators)
            </label>
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={maintenanceMode}
                onChange={(e) => setMaintenanceMode(e.target.checked)}
                className="h-4 w-4 accent-red-600"
              />
              Maintenance mode (pauses uploads + shows notice)
            </label>
          </div>

          <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-4 space-y-3">
            <label className="inline-flex items-center gap-2 text-sm font-medium text-neutral-900">
              <input
                type="checkbox"
                checked={announcementEnabled}
                onChange={(e) => setAnnouncementEnabled(e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
              Show custom site-wide announcement banner
            </label>
            <div className="grid gap-3 sm:grid-cols-4">
              <select
                value={announcementTone}
                onChange={(e) =>
                  setAnnouncementTone(
                    e.target.value as 'info' | 'warning' | 'danger'
                  )
                }
                className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs"
              >
                <option value="info">Info (Emerald)</option>
                <option value="warning">Warning (Amber)</option>
                <option value="danger">Alert (Red)</option>
              </select>
              <input
                type="text"
                maxLength={300}
                placeholder="e.g. End-sem PYQs for Dec 2026 are now live!"
                value={announcementText}
                onChange={(e) => setAnnouncementText(e.target.value)}
                className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs sm:col-span-3"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              className="rounded-lg bg-neutral-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-neutral-800"
            >
              Save Platform Controls
            </button>
            {controlsMsg && (
              <span className="text-xs font-medium text-emerald-700">
                {controlsMsg}
              </span>
            )}
          </div>
        </form>
      </section>

      </div>
      )}

      {/* 5. Recent Audit Logs */}
      {isSuperAdmin && activePanel === 'settings' && (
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
      )}
      {isSuperAdmin &&
        (activePanel === 'users' ||
          activePanel === 'resources' ||
          activePanel === 'audit' ||
          activePanel === 'maintenance' ||
          activePanel === 'security' ||
          activePanel === 'insights') && (
          <AdminOperationsPanel
            subjectOfferings={subjectOfferings}
            expiredSessionsCount={expiredSessionsCount}
            controlledTab={activePanel}
          />
        )}
      </div>
      <AdminActionModal
        config={modalConfig}
        onClose={() => setModalConfig(null)}
      />
    </div>
  );
}
