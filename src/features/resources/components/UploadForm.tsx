'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileUp, Link2, Loader2, Youtube } from 'lucide-react';
import { MAX_PDF_BYTES } from '@/lib/security/pdf';
import type { Institute, SubjectOffering } from '@/types/database';

type EnrichedOffering = SubjectOffering & {
  institute?: { short_name: string } | null;
  programme?: { short_name: string } | null;
  semester?: { number: number } | null;
};

interface UploadFormProps {
  offerings: EnrichedOffering[];
  institutes?: Institute[];
  canSelectInstitute?: boolean;
}

export function UploadForm({
  offerings,
  institutes = [],
  canSelectInstitute = false,
}: UploadFormProps) {
  const router = useRouter();
  const [resourceType, setResourceType] = useState<'pyq' | 'note' | 'video_link'>('pyq');
  const [fileSource, setFileSource] = useState<'drive' | 'upload'>('drive');
  const [offeringId, setOfferingId] = useState(offerings[0]?.id ?? '');
  const [scope, setScope] = useState<'university' | 'institute'>('university');
  const [instituteId, setInstituteId] = useState(
    offerings[0]?.institute_id ?? institutes[0]?.id ?? ''
  );
  const [examType, setExamType] = useState<'end_sem' | 'mid_sem' | 'reappear' | 'supplementary'>('end_sem');
  const [sessionLabel, setSessionLabel] = useState('');
  const [examYear, setExamYear] = useState(String(new Date().getFullYear()));
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [googleDriveUrl, setGoogleDriveUrl] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [contributorName, setContributorName] = useState('');
  const [classSource, setClassSource] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const uploadRequest = useRef<XMLHttpRequest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function discardUpload(storageKey: string): Promise<boolean> {
    try {
      const response = await fetch('/api/uploads/discard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storage_key: storageKey }),
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  function uploadFile(
    url: string,
    headers: Record<string, string>,
    selectedFile: File
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = new XMLHttpRequest();
      uploadRequest.current = request;
      request.open('PUT', url);
      Object.entries(headers).forEach(([name, value]) => {
        request.setRequestHeader(name, value);
      });
      request.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          setUploadProgress(Math.round((event.loaded / event.total) * 100));
        }
      };
      request.onload = () => {
        uploadRequest.current = null;
        if (request.status >= 200 && request.status < 300) {
          resolve();
        } else {
          reject(
            new Error(
              `Direct file upload to storage failed (HTTP ${request.status}).`
            )
          );
        }
      };
      request.onerror = () => {
        uploadRequest.current = null;
        reject(
          new Error(
            'Direct file upload to storage failed (network or CORS blocked).'
          )
        );
      };
      request.onabort = () => {
        uploadRequest.current = null;
        reject(new Error('Upload canceled.'));
      };
      request.send(selectedFile);
    });
  }

  async function uploadGoogleDriveChunked(
    uploadUrl: string,
    selectedFile: File
  ): Promise<void> {
    // Must be a multiple of 256 KB for Google Drive resumable uploads and < 4.5 MB for Vercel
    const chunkSize = 2 * 1024 * 1024; // 2 MB
    const total = selectedFile.size;
    let offset = 0;

    while (offset < total) {
      const end = Math.min(offset + chunkSize, total);
      const slice = selectedFile.slice(offset, end);
      const res = await fetch('/api/uploads/google-drive-chunk', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/octet-stream',
          'x-drive-upload-url': uploadUrl,
          'x-drive-content-range': `bytes ${offset}-${end - 1}/${total}`,
        },
        body: slice,
      });

      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(
          json?.error ?? `Google Drive chunk upload failed (HTTP ${res.status}).`
        );
      }

      offset = end;
      setUploadProgress(Math.round((offset / total) * 100));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    let uploadStorageKey: string | null = null;

    try {
      let storageKey: string | undefined;
      let fileSizeBytes: number | undefined;

      if (resourceType !== 'video_link' && fileSource === 'upload') {
        if (!file) {
          setError('Please select a PDF file to upload.');
          setSubmitting(false);
          return;
        }
        if (file.type !== 'application/pdf') {
          setError('Only PDF files are accepted.');
          setSubmitting(false);
          return;
        }
        if (file.size > MAX_PDF_BYTES) {
          setError('PDF must be 15 MB or smaller.');
          setSubmitting(false);
          return;
        }

        const presignRes = await fetch('/api/uploads/presign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subject_offering_id: offeringId,
            resource_type: resourceType,
            file_name: file.name,
            content_type: 'application/pdf',
            file_size_bytes: file.size,
          }),
        });

        const presignJson = (await presignRes.json()) as {
          uploadUrl?: string;
          storageKey?: string;
          provider?: string;
          headers?: Record<string, string>;
          error?: string;
        };

        if (!presignRes.ok || !presignJson.uploadUrl || !presignJson.storageKey) {
          setError(presignJson.error ?? 'Could not initialize upload.');
          setSubmitting(false);
          return;
        }
        uploadStorageKey = presignJson.storageKey;

        setUploadProgress(0);
        try {
          if (presignJson.provider === 'google_drive') {
            await uploadGoogleDriveChunked(presignJson.uploadUrl, file);
          } else {
            await uploadFile(
              presignJson.uploadUrl,
              presignJson.headers ?? { 'Content-Type': 'application/pdf' },
              file
            );
          }
        } catch (uploadError) {
          const cleaned = await discardUpload(uploadStorageKey);
          const detail =
            uploadError instanceof Error
              ? uploadError.message
              : 'Direct file upload to storage failed.';
          setError(
            uploadError instanceof Error && uploadError.message === 'Upload canceled.'
              ? cleaned
                ? 'Upload canceled.'
                : 'Upload canceled, but the temporary file could not be cleaned up.'
              : cleaned
                ? `${detail}${presignJson.provider ? ` [${presignJson.provider}]` : ''}`
                : `${detail} (and cleanup failed)`
          );
          setUploadProgress(null);
          return;
        }
        setUploadProgress(null);

        storageKey = presignJson.storageKey;
        fileSizeBytes = file.size;
      }

      const createRes = await fetch('/api/resources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject_offering_id: offeringId,
          institute_id:
            canSelectInstitute && scope === 'institute' && instituteId
              ? instituteId
              : undefined,
          resource_type: resourceType,
          scope,
          pyq_exam_type: resourceType === 'pyq' ? examType : undefined,
          session_label: sessionLabel || undefined,
          exam_year: examYear ? Number(examYear) : undefined,
          title,
          description: description || undefined,
          storage_key: storageKey,
          file_size_bytes: fileSizeBytes,
          google_drive_url:
            resourceType !== 'video_link' && fileSource === 'drive'
              ? googleDriveUrl
              : undefined,
          youtube_url: resourceType === 'video_link' ? youtubeUrl : undefined,
          contributor_name: contributorName || undefined,
          class_or_teacher_source: classSource || undefined,
          original_material_confirmed: confirmed,
        }),
      });

      const createJson = (await createRes.json()) as {
        id?: string;
        status?: string;
        error?: string;
      };

      if (!createRes.ok) {
        const cleaned = uploadStorageKey
          ? await discardUpload(uploadStorageKey)
          : true;
        const createError =
          createJson.error ?? 'Failed to submit resource.';
        setError(
          cleaned
            ? createError
            : `${createError} The temporary file could not be cleaned up.`
        );
        setSubmitting(false);
        return;
      }

      setSuccessMsg(
        createJson.status === 'approved'
          ? 'Submitted and auto-published!'
          : 'Submitted for moderator review.'
      );
      uploadStorageKey = null;
      setUploadProgress(null);
      setTitle('');
      setDescription('');
      setGoogleDriveUrl('');
      setYoutubeUrl('');
      setFile(null);
      setConfirmed(false);
      router.refresh();
    } catch {
      const cleaned = uploadStorageKey
        ? await discardUpload(uploadStorageKey)
        : true;
      setError(
        cleaned
          ? 'Unexpected error during upload.'
          : 'Unexpected error during upload and the temporary file could not be cleaned up.'
      );
      setUploadProgress(null);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium text-neutral-700">
            Resource Type
          </label>
          <select
            value={resourceType}
            onChange={(e) =>
              setResourceType(e.target.value as 'pyq' | 'note' | 'video_link')
            }
            className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
          >
            <option value="pyq">PYQ (Question Paper)</option>
            <option value="note">Class Notes</option>
            <option value="video_link">YouTube Video Link</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-neutral-700">
            Subject
          </label>
          <select
            value={offeringId}
            onChange={(e) => {
              const nextId = e.target.value;
              setOfferingId(nextId);
              const nextOffering = offerings.find((o) => o.id === nextId);
              if (nextOffering) {
                const matchingInst = institutes.find(
                  (i) => i.university_id === nextOffering.university_id
                );
                setInstituteId(
                  nextOffering.institute_id ?? matchingInst?.id ?? ''
                );
              }
            }}
            required
            className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
          >
            {offerings.map((o) => (
              <option key={o.id} value={o.id}>
                {o.subject_code}: {o.subject_name}
                {o.programme?.short_name ? ` (${o.programme.short_name}` : ''}
                {o.semester?.number ? ` · Sem ${o.semester.number}` : ''}
                {o.institute?.short_name ? ` · ${o.institute.short_name}` : ''}
                {o.programme?.short_name ? ')' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium text-neutral-700">
            Visibility Scope
          </label>
          <select
            value={scope}
            onChange={(e) =>
              setScope(e.target.value as 'university' | 'institute')
            }
            className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
          >
            <option value="university">University-wide (e.g. End-Sem)</option>
            <option value="institute">Institute-only (e.g. Mid-Sem / Notes)</option>
          </select>
        </div>

        {resourceType === 'pyq' && (
          <div>
            <label className="block text-sm font-medium text-neutral-700">
              Exam Type
            </label>
            <select
              value={examType}
              onChange={(e) =>
                setExamType(
                  e.target.value as
                    | 'end_sem'
                    | 'mid_sem'
                    | 'reappear'
                    | 'supplementary'
                )
              }
              className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
            >
              <option value="end_sem">End-Sem</option>
              <option value="mid_sem">Mid-Sem</option>
              <option value="reappear">Reappear</option>
              <option value="supplementary">Supplementary</option>
            </select>
          </div>
        )}
      </div>

      {canSelectInstitute && scope === 'institute' && (
        <div>
          <label className="block text-sm font-medium text-neutral-700">
            Institute (for institute-only resource)
          </label>
          <select
            required
            value={instituteId}
            onChange={(e) => setInstituteId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Select institute</option>
            {institutes
              .filter((inst) => {
                const selectedOffering = offerings.find(
                  (o) => o.id === offeringId
                );
                return (
                  !selectedOffering ||
                  inst.university_id === selectedOffering.university_id
                );
              })
              .map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.short_name}: {inst.name}
                </option>
              ))}
          </select>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-neutral-700">
            Title
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. DSA End-Sem Dec 2024"
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-neutral-700">
            Exam Year
          </label>
          <input
            type="number"
            value={examYear}
            onChange={(e) => setExamYear(e.target.value)}
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
      </div>

      {resourceType === 'pyq' && (
        <div>
          <label className="block text-sm font-medium text-neutral-700">
            Session (optional)
          </label>
          <input
            type="text"
            value={sessionLabel}
            onChange={(e) => setSessionLabel(e.target.value)}
            placeholder="e.g. Nov/Dec 2024"
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
      )}

      {resourceType === 'video_link' ? (
        <div>
          <label className="block text-sm font-medium text-neutral-700">
            YouTube Video URL
          </label>
          <input
            type="url"
            required
            value={youtubeUrl}
            onChange={(e) => setYoutubeUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=..."
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
      ) : (
        <>
          <div>
            <label className="block text-sm font-medium text-neutral-700">
              File Source
            </label>
            <div className="mt-1.5 flex gap-2">
              <button
                type="button"
                onClick={() => setFileSource('drive')}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition ${
                  fileSource === 'drive'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                    : 'border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50'
                }`}
              >
                <Link2 className="h-3.5 w-3.5" />
                Google Drive Link (View-Only)
              </button>
              <button
                type="button"
                onClick={() => setFileSource('upload')}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition ${
                  fileSource === 'upload'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                    : 'border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50'
                }`}
              >
                <FileUp className="h-3.5 w-3.5" />
                Direct PDF Upload
              </button>
            </div>
          </div>

          {fileSource === 'drive' ? (
            <div>
              <label className="block text-sm font-medium text-neutral-700">
                Google Drive View-Only Link
              </label>
              <input
                type="url"
                required
                value={googleDriveUrl}
                onChange={(e) => setGoogleDriveUrl(e.target.value)}
                placeholder="https://drive.google.com/file/d/.../view?usp=sharing"
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
              <p className="mt-1 text-xs text-neutral-500">
                Set sharing in Google Drive to &ldquo;Anyone with the link can
                view&rdquo;. Prefer the shared CodeLABS Drive so links never
                expire.
              </p>
            </div>
          ) : (
            <div>
              <label className="block text-sm font-medium text-neutral-700">
                PDF File (max 15 MB)
              </label>
              <input
                type="file"
                accept="application/pdf"
                required
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="mt-1 block w-full text-sm text-neutral-600 file:mr-4 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-4 file:py-2 file:text-sm file:font-medium file:text-emerald-800 hover:file:bg-emerald-100"
              />
              <p className="mt-1 text-xs text-neutral-500">
                When Google Drive storage is configured, new uploads are saved
                in the UniPYQ folder. The existing Drive-link option remains available.
              </p>
              {uploadProgress !== null && (
                <div className="mt-3 flex items-center gap-3 text-xs text-neutral-600">
                  <progress
                    className="h-2 flex-1 accent-emerald-600"
                    max={100}
                    value={uploadProgress}
                    aria-label="PDF upload progress"
                  />
                  <span>{uploadProgress}%</span>
                  <button
                    type="button"
                    onClick={() => uploadRequest.current?.abort()}
                    className="font-medium text-red-700 underline"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-neutral-700">
                Contributor Name
              </label>
              <input
                type="text"
                value={contributorName}
                onChange={(e) => setContributorName(e.target.value)}
                placeholder="Author / CR name"
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-neutral-700">
                Class / Teacher Source
              </label>
              <input
                type="text"
                value={classSource}
                onChange={(e) => setClassSource(e.target.value)}
                placeholder="e.g. CSE-A Lecture Notes"
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-xs text-neutral-700">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-emerald-600"
            />
            <span>
              I confirm this file is an original question paper or
              original/permitted student notes (<strong>not</strong> a
              copyrighted textbook scan or paid course material) and contains no
              private personal information.
            </span>
          </label>
        </>
      )}

      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}
      {successMsg && (
        <p className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-xs font-medium text-green-800">
          {successMsg}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting || offerings.length === 0}
        className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:opacity-60"
      >
        {submitting ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : resourceType === 'video_link' ? (
          <Youtube className="h-4 w-4" />
        ) : (
          <FileUp className="h-4 w-4" />
        )}
        Submit for Review
      </button>
    </form>
  );
}
