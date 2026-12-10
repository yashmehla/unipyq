'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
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
}: AdminConsoleProps) {
  const router = useRouter();

  // Auto-publish setting state
  const [autoEnabled, setAutoEnabled] = useState(autoPublishSetting.enabled);
  const [threshold, setThreshold] = useState(autoPublishSetting.threshold);
  const [settingMsg, setSettingMsg] = useState<string | null>(null);

  // Role assignment state
  const [targetUserId, setTargetUserId] = useState(users[0]?.id ?? '');
  const [userSearch, setUserSearch] = useState('');
  const filteredUsers = users.filter((user) =>
    `${user.email} ${user.id}`.toLowerCase().includes(userSearch.toLowerCase())
  );
  const [roleType, setRoleType] = useState<
    'cr' | 'moderator' | 'institute_admin' | 'superadmin'
  >('cr');
  const [roleInstituteId, setRoleInstituteId] = useState(institutes[0]?.id ?? '');
  const [roleProgrammeId, setRoleProgrammeId] = useState(programmes[0]?.id ?? '');
  const [semesterNumber, setSemesterNumber] = useState('3');
  const [roleMsg, setRoleMsg] = useState<string | null>(null);

  // Catalogue creation state
  const [catKind, setCatKind] = useState<
    'university' | 'institute' | 'programme' | 'scheme' | 'semester' | 'subject_offering'
  >(isSuperAdmin ? 'institute' : 'subject_offering');
  const [catUnivId, setCatUnivId] = useState(universities[0]?.id ?? '');
  const [catInstId, setCatInstId] = useState(institutes[0]?.id ?? '');
  const [catProgId, setCatProgId] = useState(programmes[0]?.id ?? '');
  const [catSchemeId, setCatSchemeId] = useState(schemes[0]?.id ?? '');
  const [catSemId, setCatSemId] = useState(semesters[0]?.id ?? '');
  const [catName, setCatName] = useState('');
  const [catShort, setCatShort] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [catCity, setCatCity] = useState('');
  const [catSemNum, setCatSemNum] = useState('3');
  const [catMsg, setCatMsg] = useState<string | null>(null);

  const [editInstituteId, setEditInstituteId] = useState(institutes[0]?.id ?? '');
  const selectedInstitute = institutes.find((item) => item.id === editInstituteId);
  const [instituteName, setInstituteName] = useState(selectedInstitute?.name ?? '');
  const [instituteShortName, setInstituteShortName] = useState(
    selectedInstitute?.short_name ?? ''
  );
  const [instituteSlug, setInstituteSlug] = useState(selectedInstitute?.slug ?? '');
  const [instituteCity, setInstituteCity] = useState(selectedInstitute?.city ?? '');
  const [instituteActive, setInstituteActive] = useState(
    selectedInstitute?.is_active ?? true
  );
  const [editSubjectId, setEditSubjectId] = useState(subjectOfferings[0]?.id ?? '');
  const selectedSubject = subjectOfferings.find(
    (item) => item.id === editSubjectId
  );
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
  const [schemeActive, setSchemeActive] = useState(
    selectedScheme?.is_active ?? true
  );
  const [editMsg, setEditMsg] = useState<string | null>(null);
  const [savingCatalogue, setSavingCatalogue] = useState(false);

  // CSV import state
  const [csvText, setCsvText] = useState(
    'university_slug,institute_slug,programme_slug,scheme_code,semester_number,subject_code,subject_name,subject_slug\n'
  );
  const [csvReport, setCsvReport] = useState<string | null>(null);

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
          semester_number: roleType === 'cr' ? Number(semesterNumber) : null,
        }),
      });
      const json = (await res.json()) as { error?: string };
      setRoleMsg(res.ok ? 'Role assigned.' : json.error ?? 'Failed to assign role.');
      if (res.ok) router.refresh();
    } catch {
      setRoleMsg('Network error while assigning the role.');
    }
  }

  async function revokeRole(roleId: string) {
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
  }

  async function createCatalogueItem(e: React.FormEvent) {
    e.preventDefault();
    setCatMsg(null);

    let payload: Record<string, unknown>;
    if (catKind === 'university') {
      payload = {
        kind: 'university',
        name: catName,
        short_name: catShort,
        slug: catSlug,
        city: catCity,
      };
    } else if (catKind === 'institute') {
      payload = {
        kind: 'institute',
        university_id: catUnivId,
        name: catName,
        short_name: catShort,
        slug: catSlug,
        city: catCity,
      };
    } else if (catKind === 'programme') {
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
        programme_id: catProgId,
        scheme_id: catSchemeId,
        number: Number(catSemNum),
        label: catName || `Semester ${catSemNum}`,
      };
    } else {
      payload = {
        kind: 'subject_offering',
        university_id: catUnivId,
        institute_id: catInstId || null,
        programme_id: catProgId,
        scheme_id: catSchemeId,
        semester_id: catSemId,
        subject_code: catShort,
        subject_name: catName,
        slug: catSlug,
      };
    }

    const res = await fetch('/api/admin/catalogue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setCatMsg(json.error ?? 'Failed to create item.');
    } else {
      setCatMsg(`Created ${catKind} successfully.`);
      setCatName('');
      setCatShort('');
      setCatSlug('');
      setCatCity('');
      router.refresh();
    }
  }

  function chooseInstitute(id: string) {
    const item = institutes.find((institute) => institute.id === id);
    setEditInstituteId(id);
    setInstituteName(item?.name ?? '');
    setInstituteShortName(item?.short_name ?? '');
    setInstituteSlug(item?.slug ?? '');
    setInstituteCity(item?.city ?? '');
    setInstituteActive(item?.is_active ?? true);
    setEditMsg(null);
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
      {/* 1. Manage Catalogue */}
      <section className="rounded-xl border border-neutral-200 bg-white p-5">
        <h2 className="text-lg font-semibold text-neutral-900">
          {isSuperAdmin ? 'Add Catalogue Entry' : 'Add Subject to Your Institute'}
        </h2>
        <p className="mt-1 text-xs text-neutral-600">
          {isSuperAdmin
            ? 'Create universities, institutes, programmes, schemes, semesters, or subject offerings.'
            : 'Create a subject offering for an institute you administer.'}
        </p>

        <form onSubmit={createCatalogueItem} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            {isSuperAdmin ? (
              <select
                value={catKind}
                onChange={(e) =>
                  setCatKind(
                    e.target.value as
                      | 'university'
                      | 'institute'
                      | 'programme'
                      | 'scheme'
                      | 'semester'
                      | 'subject_offering'
                  )
                }
                className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
              >
                <option value="university">University</option>
                <option value="institute">Institute / College</option>
                <option value="programme">Programme / Course</option>
                <option value="scheme">Scheme</option>
                <option value="semester">Semester</option>
                <option value="subject_offering">Subject Offering</option>
              </select>
            ) : (
              <p className="rounded-lg bg-neutral-50 px-3 py-2 text-sm text-neutral-700">
                Subject offering
              </p>
            )}

            {isSuperAdmin &&
              catKind !== 'university' &&
              catKind !== 'semester' && (
              <select
                value={catUnivId}
                onChange={(e) => setCatUnivId(e.target.value)}
                className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
              >
                {universities.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.short_name}: {u.name}
                  </option>
                ))}
              </select>
            )}

            {catKind === 'subject_offering' && (
              <select
                value={catInstId}
                onChange={(e) => {
                  const instituteId = e.target.value;
                  setCatInstId(instituteId);
                  const institute = institutes.find(
                    (item) => item.id === instituteId
                  );
                  if (institute) setCatUnivId(institute.university_id);
                }}
                required={!isSuperAdmin}
                className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
              >
                {isSuperAdmin && (
                  <option value="">University-wide (all institutes)</option>
                )}
                {institutes.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.short_name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {(catKind === 'semester' || catKind === 'subject_offering') && (
            <div className="grid gap-3 sm:grid-cols-3">
              <select
                value={catProgId}
                onChange={(e) => setCatProgId(e.target.value)}
                className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
              >
                {programmes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.short_name}
                  </option>
                ))}
              </select>
              <select
                value={catSchemeId}
                onChange={(e) => setCatSchemeId(e.target.value)}
                className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
              >
                {schemes.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
              {catKind === 'subject_offering' && (
                <select
                  value={catSemId}
                  onChange={(e) => setCatSemId(e.target.value)}
                  className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                >
                  {semesters.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-4">
            <input
              type="text"
              required={catKind !== 'semester'}
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder={
                catKind === 'semester'
                  ? 'Label (e.g. Semester 4)'
                  : catKind === 'subject_offering'
                    ? 'Subject Name'
                    : 'Full Name'
              }
              className="rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
            {catKind !== 'semester' && (
              <input
                type="text"
                required
                value={catShort}
                onChange={(e) => setCatShort(e.target.value)}
                placeholder={
                  catKind === 'subject_offering'
                    ? 'Code (e.g. PCC-CS305)'
                    : catKind === 'scheme'
                      ? 'Code (e.g. 2022)'
                      : 'Short Name (e.g. JMIT)'
                }
                className="rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            )}
            {(catKind === 'university' ||
              catKind === 'institute' ||
              catKind === 'programme' ||
              catKind === 'subject_offering') && (
              <input
                type="text"
                required
                value={catSlug}
                onChange={(e) => setCatSlug(e.target.value)}
                placeholder="slug (e.g. jmit-radaur)"
                className="rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            )}
            {(catKind === 'university' || catKind === 'institute') && (
              <input
                type="text"
                value={catCity}
                onChange={(e) => setCatCity(e.target.value)}
                placeholder="City (optional)"
                className="rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            )}
            {(catKind === 'programme' || catKind === 'semester') && (
              <input
                type="number"
                min={1}
                max={16}
                value={catSemNum}
                onChange={(e) => setCatSemNum(e.target.value)}
                placeholder={
                  catKind === 'programme' ? 'Total semesters' : 'Semester #'
                }
                className="rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
            >
              Create {catKind.replace('_', ' ')}
            </button>
            {catMsg && <span className="text-xs text-emerald-700">{catMsg}</span>}
          </div>
        </form>
      </section>

      {/* Catalogue editing */}
      <section className="rounded-xl border border-neutral-200 bg-white p-5">
        <h2 className="text-lg font-semibold text-neutral-900">
          {isSuperAdmin
            ? 'Edit Institutes, Subjects, and Schemes'
            : 'Edit Institutes and Subjects'}
        </h2>
        <p className="mt-1 text-xs text-neutral-600">
          Select an individual record to update its details or availability.
          Existing resources retain the subject details they were submitted with.
        </p>
        {editMsg && (
          <p className="mt-3 rounded-lg bg-neutral-50 px-3 py-2 text-xs text-neutral-700" role="status">
            {editMsg}
          </p>
        )}

        <div className="mt-4 grid gap-8 lg:grid-cols-2">
          <form
            onSubmit={(e) =>
              updateCatalogueItem(e, {
                kind: 'institute',
                id: editInstituteId,
                name: instituteName,
                short_name: instituteShortName,
                slug: instituteSlug,
                city: instituteCity || null,
                is_active: instituteActive,
              })
            }
            className="space-y-3"
          >
            <h3 className="font-medium text-neutral-900">Institute settings</h3>
            <select
              value={editInstituteId}
              onChange={(e) => chooseInstitute(e.target.value)}
              required
              disabled={institutes.length === 0}
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
            >
              {institutes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.short_name}: {item.name}
                  {item.is_active ? '' : ' (inactive)'}
                </option>
              ))}
            </select>
            <input
              value={instituteName}
              onChange={(e) => setInstituteName(e.target.value)}
              required
              minLength={2}
              maxLength={200}
              placeholder="Institute name"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                value={instituteShortName}
                onChange={(e) => setInstituteShortName(e.target.value)}
                required
                maxLength={32}
                placeholder="Short name"
                className="rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
              <input
                value={instituteSlug}
                onChange={(e) => setInstituteSlug(e.target.value)}
                required
                pattern="[a-z0-9-]+"
                placeholder="Slug"
                className="rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <input
              value={instituteCity}
              onChange={(e) => setInstituteCity(e.target.value)}
              maxLength={80}
              placeholder="City (optional)"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
            <label className="flex items-center gap-2 text-sm text-neutral-700">
              <input
                type="checkbox"
                checked={instituteActive}
                onChange={(e) => setInstituteActive(e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
              Institute is active and visible
            </label>
            <button
              type="submit"
              disabled={!editInstituteId || savingCatalogue}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {savingCatalogue ? 'Saving...' : 'Save institute'}
            </button>
          </form>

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
            <select
              value={editSubjectId}
              onChange={(e) => chooseSubject(e.target.value)}
              required
              disabled={subjectOfferings.length === 0}
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
            >
              {subjectOfferings.map((item) => (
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
              ))}
            </select>
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={editSubjectSchemeId}
                onChange={(e) => chooseSubjectScheme(e.target.value)}
                required
                disabled={!subjectSchemes.length}
                aria-label="Subject scheme"
                className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
              >
                {subjectSchemes.map((scheme) => (
                  <option key={scheme.id} value={scheme.id}>
                    {scheme.name} ({scheme.code})
                  </option>
                ))}
              </select>
              <select
                value={editSubjectSemesterId}
                onChange={(e) => setEditSubjectSemesterId(e.target.value)}
                required
                disabled={!subjectSemesters.length}
                aria-label="Subject semester"
                className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
              >
                {subjectSemesters.map((semester) => (
                  <option key={semester.id} value={semester.id}>
                    {semester.label}
                  </option>
                ))}
              </select>
            </div>
            {!subjectSemesters.length && selectedSubject && (
              <p className="text-xs text-amber-700">
                No semesters exist for this programme and scheme. Add a semester
                for the selected scheme before changing this subject.
              </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                value={subjectCode}
                onChange={(e) => setSubjectCode(e.target.value)}
                required
                minLength={2}
                maxLength={40}
                placeholder="Subject code"
                className="rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
              <input
                value={subjectSlug}
                onChange={(e) => setSubjectSlug(e.target.value)}
                required
                pattern="[a-z0-9-]+"
                placeholder="Subject URL slug"
                className="rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <input
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              required
              minLength={2}
              maxLength={160}
              placeholder="Subject name"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
            <label className="flex items-center gap-2 text-sm text-neutral-700">
              <input
                type="checkbox"
                checked={subjectActive}
                onChange={(e) => setSubjectActive(e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
              Subject is active and visible
            </label>
            <button
              type="submit"
              disabled={!editSubjectId || savingCatalogue}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {savingCatalogue ? 'Saving...' : 'Save subject'}
            </button>
          </form>

          {isSuperAdmin && (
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
        </div>
      </section>

      {/* 2. Role Management */}
      <section className="rounded-xl border border-neutral-200 bg-white p-5">
        <h2 className="text-lg font-semibold text-neutral-900">
          {isSuperAdmin
            ? 'Manage CRs, moderators, and administrators'
            : 'Manage CRs for your institute'}
        </h2>
        <form onSubmit={assignRole} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            {users.length > 0 ? (
              <div className="space-y-2 sm:col-span-2">
                <input
                  type="search"
                  value={userSearch}
                  onChange={(e) => {
                    const value = e.target.value;
                    setUserSearch(value);
                    const matchingUsers = users.filter((candidate) =>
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
                {filteredUsers.length > 0 ? (
                  <select
                    value={targetUserId}
                    required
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
                onChange={(e) => setRoleInstituteId(e.target.value)}
                required={roleType === 'institute_admin' || !isSuperAdmin}
                className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
              >
                {roleType === 'cr' && isSuperAdmin && (
                  <option value="">All institutes</option>
                )}
                {institutes.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.short_name}
                  </option>
                ))}
              </select>
              {roleType === 'cr' && (
                <>
                  <select
                    value={roleProgrammeId}
                    onChange={(e) => setRoleProgrammeId(e.target.value)}
                    className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">All programmes</option>
                    {programmes.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.short_name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={16}
                    value={semesterNumber}
                    onChange={(e) => setSemesterNumber(e.target.value)}
                    placeholder="Semester #"
                    className="rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  />
                </>
              )}
            </div>
          )}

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

        <div className="mt-4 space-y-2">
          {activeRoles.map((r) => {
            const matchedUser = users.find((u) => u.id === r.user_id);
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
                  {r.institute_id && (
                    <>
                      {' '}&middot;{' '}
                      {institutes.find((i) => i.id === r.institute_id)?.short_name ??
                        'Institute'}
                    </>
                  )}
                  {' '}&middot;{' '}
                  {matchedUser?.email ?? r.user_id}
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
            );
          })}
        </div>
      </section>

      {isSuperAdmin && (
        <>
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
            <span className="text-xs text-emerald-700">{settingMsg}</span>
          )}
        </form>
      </section>

      {/* 4. CSV Bulk Import */}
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
        </>
      )}

      {/* 5. Recent Audit Logs */}
      {isSuperAdmin && (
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
    </div>
  );
}
