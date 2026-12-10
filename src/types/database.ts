export type ResourceScope = 'university' | 'institute' | 'shared';

export type ResourceType =
  | 'pyq'
  | 'note'
  | 'video_link'
  | 'practical'
  | 'assignment'
  | 'syllabus'
  | 'sessional';

export type PyqExamType = 'mid_sem' | 'end_sem' | 'reappear' | 'supplementary';

export type ResourceStatus = 'pending' | 'approved' | 'rejected' | 'removed';

export type AppRole = 'student' | 'cr' | 'moderator' | 'admin';

export type ReportReason =
  | 'wrong_paper'
  | 'broken_link'
  | 'copyright'
  | 'personal_info'
  | 'other';

export type ReportStatus = 'open' | 'resolved' | 'dismissed';

export type StorageProviderName = 'r2' | 'b2' | 'supabase' | 'google_drive';

export interface University {
  id: string;
  name: string;
  short_name: string;
  slug: string;
  city: string | null;
  state: string | null;
  is_active: boolean;
}

export interface Institute {
  id: string;
  university_id: string;
  name: string;
  short_name: string;
  slug: string;
  city: string | null;
  is_active: boolean;
}

export interface Programme {
  id: string;
  university_id: string;
  name: string;
  short_name: string;
  slug: string;
  duration_semesters: number;
  is_active: boolean;
}

export interface Scheme {
  id: string;
  university_id: string;
  name: string;
  code: string;
  effective_from_year: number | null;
  is_active: boolean;
}

export interface Semester {
  id: string;
  programme_id: string;
  scheme_id: string;
  number: number;
  label: string;
}

export interface SubjectOffering {
  id: string;
  university_id: string;
  institute_id: string | null;
  programme_id: string;
  scheme_id: string;
  semester_id: string;
  canonical_subject_id: string;
  subject_code: string;
  normalized_code: string;
  subject_name: string;
  slug: string;
  is_active: boolean;
}

export interface Resource {
  id: string;
  subject_offering_id: string;
  university_id: string;
  institute_id: string | null;
  programme_id: string;
  scheme_id: string;
  semester_number: number;
  subject_name: string;
  subject_code: string;
  scope: ResourceScope;
  resource_type: ResourceType;
  pyq_exam_type: PyqExamType | null;
  session_label: string | null;
  exam_year: number | null;
  title: string;
  description: string | null;
  storage_provider: StorageProviderName | null;
  storage_key: string | null;
  google_drive_file_id: string | null;
  file_size_bytes: number | null;
  sha256_hash: string | null;
  youtube_video_id: string | null;
  youtube_title: string | null;
  youtube_channel: string | null;
  contributor_name: string | null;
  class_or_teacher_source: string | null;
  original_material_confirmed: boolean;
  status: ResourceStatus;
  rejection_reason: string | null;
  removal_reason: string | null;
  uploaded_by: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserRoleRow {
  id: string;
  user_id: string;
  role: AppRole;
  university_id: string | null;
  institute_id: string | null;
  programme_id: string | null;
  semester_number: number | null;
  valid_from: string;
  valid_until: string | null;
  is_active: boolean;
}

export interface Profile {
  id: string;
  full_name: string;
  university_id: string | null;
  institute_id: string | null;
  programme_id: string | null;
  scheme_id: string | null;
  current_semester: number | null;
  admission_year: number | null;
}
