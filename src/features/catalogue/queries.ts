import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { createPublicClient } from '@/lib/supabase/server';
import {
  matchesSubjectInitials,
  normalizeSubjectCode,
  tokenizeSubjectQuery,
} from './search-tokens';
import type {
  Institute,
  Programme,
  PyqExamType,
  Resource,
  ResourceType,
  Scheme,
  Semester,
  SubjectOffering,
  University,
} from '@/types/database';

function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

const fetchUniversitiesCached = unstable_cache(
  async (): Promise<University[]> => {
    if (!isSupabaseConfigured()) return [];
    const supabase = createPublicClient();
    const { data } = await supabase
      .from('universities')
      .select('*')
      .eq('is_active', true)
      .order('name');
    return (data as University[] | null) ?? [];
  },
  ['catalogue-universities'],
  { revalidate: 120, tags: ['catalogue'] }
);

export const getUniversities = cache(fetchUniversitiesCached);

const fetchUniversityBySlugCached = unstable_cache(
  async (slug: string): Promise<University | null> => {
    if (!isSupabaseConfigured()) return null;
    const supabase = createPublicClient();
    const { data } = await supabase
      .from('universities')
      .select('*')
      .eq('slug', slug)
      .eq('is_active', true)
      .maybeSingle();
    return (data as University | null) ?? null;
  },
  ['catalogue-university-by-slug'],
  { revalidate: 120, tags: ['catalogue'] }
);

export const getUniversityBySlug = cache(fetchUniversityBySlugCached);

const fetchInstitutesByUniversityCached = unstable_cache(
  async (universityId: string): Promise<Institute[]> => {
    if (!isSupabaseConfigured()) return [];
    const supabase = createPublicClient();
    const { data } = await supabase
      .from('institutes')
      .select('*')
      .eq('university_id', universityId)
      .eq('is_active', true)
      .order('name');
    return (data as Institute[] | null) ?? [];
  },
  ['catalogue-institutes-by-univ'],
  { revalidate: 120, tags: ['catalogue'] }
);

export const getInstitutesByUniversity = cache(fetchInstitutesByUniversityCached);

const fetchInstituteBySlugCached = unstable_cache(
  async (universityId: string, slug: string): Promise<Institute | null> => {
    if (!isSupabaseConfigured()) return null;
    const supabase = createPublicClient();
    const { data } = await supabase
      .from('institutes')
      .select('*')
      .eq('university_id', universityId)
      .eq('slug', slug)
      .eq('is_active', true)
      .maybeSingle();
    return (data as Institute | null) ?? null;
  },
  ['catalogue-institute-by-slug'],
  { revalidate: 120, tags: ['catalogue'] }
);

export const getInstituteBySlug = cache(fetchInstituteBySlugCached);

const fetchProgrammesByUniversityCached = unstable_cache(
  async (universityId: string): Promise<Programme[]> => {
    if (!isSupabaseConfigured()) return [];
    const supabase = createPublicClient();
    const { data } = await supabase
      .from('programmes')
      .select('*')
      .eq('university_id', universityId)
      .eq('is_active', true)
      .order('name');
    return (data as Programme[] | null) ?? [];
  },
  ['catalogue-programmes-by-univ'],
  { revalidate: 120, tags: ['catalogue'] }
);

export const getProgrammesByUniversity = cache(fetchProgrammesByUniversityCached);

const fetchProgrammeBySlugCached = unstable_cache(
  async (universityId: string, slug: string): Promise<Programme | null> => {
    if (!isSupabaseConfigured()) return null;
    const supabase = createPublicClient();
    const { data } = await supabase
      .from('programmes')
      .select('*')
      .eq('university_id', universityId)
      .eq('slug', slug)
      .eq('is_active', true)
      .maybeSingle();
    return (data as Programme | null) ?? null;
  },
  ['catalogue-programme-by-slug'],
  { revalidate: 120, tags: ['catalogue'] }
);

export const getProgrammeBySlug = cache(fetchProgrammeBySlugCached);

const fetchSemestersByProgrammeCached = unstable_cache(
  async (programmeId: string): Promise<(Semester & { scheme?: Scheme | null })[]> => {
    if (!isSupabaseConfigured()) return [];
    const supabase = createPublicClient();
    const { data } = await supabase
      .from('semesters')
      .select('*, scheme:schemes(*)')
      .eq('programme_id', programmeId)
      .order('number', { ascending: true })
      .order('label', { ascending: true });
    return (
      (data as (Semester & { scheme?: Scheme | null })[] | null) ?? []
    );
  },
  ['catalogue-semesters-by-prog'],
  { revalidate: 120, tags: ['catalogue'] }
);

export const getSemestersByProgramme = cache(fetchSemestersByProgrammeCached);

const fetchSemesterByIdCached = unstable_cache(
  async (semesterId: string): Promise<Semester | null> => {
    if (!isSupabaseConfigured()) return null;
    const supabase = createPublicClient();
    const { data } = await supabase
      .from('semesters')
      .select('*')
      .eq('id', semesterId)
      .maybeSingle();
    return (data as Semester | null) ?? null;
  },
  ['catalogue-semester-by-id'],
  { revalidate: 120, tags: ['catalogue'] }
);

export const getSemesterById = cache(fetchSemesterByIdCached);

const fetchSubjectOfferingsForSemesterCached = unstable_cache(
  async (
    programmeId: string,
    semesterNumber: number,
    instituteId?: string,
    semesterId?: string
  ): Promise<SubjectOffering[]> => {
    if (!isSupabaseConfigured()) return [];
    const supabase = createPublicClient();

    let semesterIds: string[] = [];
    if (semesterId) {
      semesterIds = [semesterId];
    } else {
      const { data: semRows } = await supabase
        .from('semesters')
        .select('id')
        .eq('programme_id', programmeId)
        .eq('number', semesterNumber);

      semesterIds = ((semRows as { id: string }[] | null) ?? []).map(
        (s) => s.id
      );
    }
    if (semesterIds.length === 0) return [];

    let query = supabase
      .from('subject_offerings')
      .select('*')
      .in('semester_id', semesterIds)
      .eq('is_active', true)
      .order('subject_code');

    if (instituteId) {
      query = query.or(`institute_id.eq.${instituteId},institute_id.is.null`);
    }

    const { data } = await query;
    return (data as SubjectOffering[] | null) ?? [];
  },
  ['catalogue-subject-offerings'],
  { revalidate: 120, tags: ['catalogue'] }
);

export const getSubjectOfferingsForSemester = cache(
  fetchSubjectOfferingsForSemesterCached
);

const fetchSubjectOfferingBySlugCached = unstable_cache(
  async (
    programmeId: string,
    semesterNumber: number,
    subjectSlug: string,
    semesterId?: string
  ): Promise<SubjectOffering | null> => {
    if (!isSupabaseConfigured()) return null;
    const supabase = createPublicClient();

    let semesterIds: string[] = [];
    if (semesterId) {
      semesterIds = [semesterId];
    } else {
      const { data: semRows } = await supabase
        .from('semesters')
        .select('id')
        .eq('programme_id', programmeId)
        .eq('number', semesterNumber);

      semesterIds = ((semRows as { id: string }[] | null) ?? []).map(
        (s) => s.id
      );
    }
    if (semesterIds.length === 0) return null;

    const { data } = await supabase
      .from('subject_offerings')
      .select('*')
      .in('semester_id', semesterIds)
      .eq('slug', subjectSlug)
      .eq('is_active', true)
      .limit(1)
      .maybeSingle();

    return (data as SubjectOffering | null) ?? null;
  },
  ['catalogue-subject-by-slug'],
  { revalidate: 120, tags: ['catalogue'] }
);

export const getSubjectOfferingBySlug = cache(fetchSubjectOfferingBySlugCached);

export interface ResourceFilterOptions {
  type?: ResourceType;
  examType?: PyqExamType;
  year?: number;
}

const fetchApprovedResourcesForSubjectCached = unstable_cache(
  async (
    offeringId: string,
    canonicalSubjectId: string | null,
    instituteId: string,
    typeKey: string,
    examTypeKey: string,
    yearKey: string
  ): Promise<Resource[]> => {
    if (!isSupabaseConfigured()) return [];
    const supabase = createPublicClient();

    let offeringIds = [offeringId];
    if (canonicalSubjectId) {
      const { data: eqOfferings } = await supabase
        .from('subject_offerings')
        .select('id')
        .eq('canonical_subject_id', canonicalSubjectId)
        .eq('is_active', true);

      const ids = ((eqOfferings as { id: string }[] | null) ?? []).map((o) => o.id);
      if (ids.length > 0) {
        offeringIds = ids;
      }
    }

    // University-wide end-sem/shared papers OR this institute's mid-sem/notes/videos
    let query = supabase
      .from('resources')
      .select('*')
      .eq('status', 'approved')
      .in('subject_offering_id', offeringIds)
      .or(
        `scope.eq.university,scope.eq.shared,and(scope.eq.institute,institute_id.eq.${instituteId})`
      )
      .order('exam_year', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false });

    if (typeKey) {
      query = query.eq('resource_type', typeKey as ResourceType);
    }
    if (examTypeKey) {
      query = query.eq('pyq_exam_type', examTypeKey as PyqExamType);
    }
    if (yearKey) {
      query = query.eq('exam_year', Number(yearKey));
    }

    const { data } = await query;
    return (data as Resource[] | null) ?? [];
  },
  ['subject-approved-resources'],
  { revalidate: 120, tags: ['resources'] }
);

export const getApprovedResourcesForSubject = cache(
  async (
    offering: SubjectOffering,
    instituteId: string,
    filters: ResourceFilterOptions = {}
  ): Promise<Resource[]> => {
    return fetchApprovedResourcesForSubjectCached(
      offering.id,
      offering.canonical_subject_id ?? null,
      instituteId,
      filters.type ?? '',
      filters.examType ?? '',
      filters.year ? String(filters.year) : ''
    );
  }
);

type ExpandedSubject = SubjectOffering & {
  university?: University | null;
  institute?: Institute | null;
  programme?: Programme | null;
  semester?: Semester | null;
};

const fetchSearchSubjectPoolCached = unstable_cache(
  async (universityId: string): Promise<ExpandedSubject[]> => {
    if (!isSupabaseConfigured()) return [];
    const supabase = createPublicClient();
    let subjQuery = supabase
      .from('subject_offerings')
      .select(
        '*, university:universities(*), institute:institutes(*), programme:programmes(*), semester:semesters(*)'
      )
      .eq('is_active', true)
      .limit(1000);
    if (universityId) {
      subjQuery = subjQuery.eq('university_id', universityId);
    }
    const { data } = await subjQuery;
    return (data as ExpandedSubject[] | null) ?? [];
  },
  ['search-subject-pool'],
  { revalidate: 120, tags: ['catalogue'] }
);

export interface SearchParamsInput {
  q?: string;
  universityId?: string;
  resourceType?: ResourceType;
  examType?: PyqExamType;
}

export async function searchCatalogueAndResources(params: SearchParamsInput): Promise<{
  subjects: ExpandedSubject[];
  resources: Resource[];
}> {
  if (!isSupabaseConfigured()) {
    return { subjects: [], resources: [] };
  }

  const supabase = createPublicClient();
  const { normalizedCode } = tokenizeSubjectQuery(params.q ?? '');
  const rawQuery = (params.q ?? '').trim();

  let resQuery = supabase
    .from('resources')
    .select('*')
    .eq('status', 'approved')
    .order('created_at', { ascending: false })
    .limit(30);

  if (params.universityId) {
    resQuery = resQuery.eq('university_id', params.universityId);
  }
  if (params.resourceType) {
    resQuery = resQuery.eq('resource_type', params.resourceType);
  }
  if (params.examType) {
    resQuery = resQuery.eq('pyq_exam_type', params.examType);
  }
  if (rawQuery) {
    const safeLike = rawQuery.replace(/[%_,().\\]/g, '').trim();
    const safeNorm = normalizedCode.replace(/[%_,().\\]/g, '').trim();
    const clauses: string[] = [];
    if (safeLike) {
      clauses.push(
        `title.ilike.%${safeLike}%`,
        `subject_name.ilike.%${safeLike}%`,
        `subject_code.ilike.%${safeLike}%`
      );
    }
    if (safeNorm && safeNorm !== safeLike) {
      clauses.push(`subject_code.ilike.%${safeNorm}%`);
    }
    if (clauses.length > 0) {
      resQuery = resQuery.or(clauses.join(','));
    }
  }

  const [subjectPool, { data: directResources }] = await Promise.all([
    fetchSearchSubjectPoolCached(params.universityId ?? ''),
    resQuery,
  ]);
  const lowerQ = rawQuery.toLowerCase();
  const normQ = normalizeSubjectCode(rawQuery);

  const matchedSubjects = rawQuery
    ? subjectPool
        .filter(
          (sub) =>
            sub.subject_name.toLowerCase().includes(lowerQ) ||
            sub.subject_code.toLowerCase().includes(lowerQ) ||
            (normQ.length > 0 && sub.normalized_code.includes(normQ)) ||
            matchesSubjectInitials(sub.subject_name, rawQuery)
        )
        .slice(0, 20)
    : subjectPool.slice(0, 20);

  let finalResources = (directResources as Resource[] | null) ?? [];
  if (rawQuery && matchedSubjects.length > 0) {
    const matchedIds = matchedSubjects.map((s) => s.id);
    let extraResQuery = supabase
      .from('resources')
      .select('*')
      .eq('status', 'approved')
      .in('subject_offering_id', matchedIds)
      .order('created_at', { ascending: false })
      .limit(30);
    if (params.resourceType) {
      extraResQuery = extraResQuery.eq('resource_type', params.resourceType);
    }
    if (params.examType) {
      extraResQuery = extraResQuery.eq('pyq_exam_type', params.examType);
    }
    const { data: extraRes } = await extraResQuery;
    const seen = new Set(finalResources.map((r) => r.id));
    for (const r of (extraRes as Resource[] | null) ?? []) {
      if (!seen.has(r.id)) {
        seen.add(r.id);
        finalResources.push(r);
      }
    }
    finalResources = finalResources.slice(0, 30);
  }

  return {
    subjects: matchedSubjects,
    resources: finalResources,
  };
}
