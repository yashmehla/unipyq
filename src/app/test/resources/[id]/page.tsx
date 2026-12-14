import { cache } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { Download, ExternalLink, FileText, Flag, Youtube } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getAuthSession } from '@/features/auth/server';
import { getPublicEnv } from '@/lib/env';
import { getStorageProvider } from '@/features/storage';
import {
  getGoogleDrivePreviewUrl,
  getGoogleDriveViewUrl,
} from '@/features/resources/google-drive';
import { getYouTubeNoCookieEmbedUrl } from '@/features/resources/youtube';
import { PdfViewer } from '@/features/resources/components/PdfViewer';
import { ResourceActions } from '@/features/student/components/ResourceActions';
import { maybeSignPdfProxyUrl } from '@/lib/security/pdf-proxy';
import type { Resource } from '@/types/database';

interface Props {
  params: Promise<{ id: string }>;
}

const getResource = cache(async (id: string): Promise<Resource | null> => {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return null;
  }
  const supabase = await createClient();
  const { data } = await supabase
    .from('resources')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  return (data as Resource | null) ?? null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const resource = await getResource(id);
  const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();

  if (!resource || resource.status !== 'approved') {
    return {
      title: 'Resource Unavailable',
      robots: { index: false, follow: false },
    };
  }

  return {
    title: `${resource.title} (${resource.subject_code})`,
    description: `${resource.subject_name} (${resource.resource_type.toUpperCase()}) on UniPYQ.`,
    alternates: {
      canonical: `${NEXT_PUBLIC_SITE_URL}/resources/${resource.id}`,
    },
  };
}

export default async function ResourceDetailPage({ params }: Props) {
  const { id } = await params;
  const resource = await getResource(id);
  if (!resource) notFound();

  let isSignedIn = false;
  let initialBookmarked = false;
  let initialSolved = false;

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    const { user } = await getAuthSession();
    if (user) {
      isSignedIn = true;
      const supabase = await createClient();
      const [{ data: bm }, { data: prog }] = await Promise.all([
        supabase
          .from('bookmarks')
          .select('id')
          .eq('user_id', user.id)
          .eq('resource_id', resource.id)
          .maybeSingle(),
        supabase
          .from('study_progress')
          .select('id')
          .eq('user_id', user.id)
          .eq('resource_id', resource.id)
          .eq('is_solved', true)
          .maybeSingle(),
      ]);
      initialBookmarked = Boolean(bm);
      initialSolved = Boolean(prog);
    }
  }

  const isManagedDriveFile =
    resource.storage_provider === 'google_drive' && Boolean(resource.storage_key);
  const drivePreviewUrl = resource.google_drive_file_id && !isManagedDriveFile
    ? getGoogleDrivePreviewUrl(resource.google_drive_file_id)
    : null;
  const driveViewUrl = resource.google_drive_file_id
    ? getGoogleDriveViewUrl(resource.google_drive_file_id)
    : null;

  let fileReadUrl: string | null = null;
  if (
    resource.status === 'approved' &&
    resource.resource_type !== 'video_link' &&
    !drivePreviewUrl &&
    resource.storage_key
  ) {
    try {
      const storage = getStorageProvider(resource.storage_provider ?? undefined);
      const rawReadUrl = await storage.getReadUrl({
        key: resource.storage_key,
        isPublicApproved: true,
        expiresInSeconds: 300,
        resourceId: resource.id,
      });
      fileReadUrl = rawReadUrl
        ? maybeSignPdfProxyUrl(resource.id, rawReadUrl)
        : null;
    } catch {
      fileReadUrl = null;
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-neutral-200 pb-6 sm:flex-row sm:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-emerald-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-emerald-800">
              {resource.subject_code}
            </span>
            <span className="rounded bg-neutral-100 px-2.5 py-0.5 text-xs font-medium uppercase text-neutral-700">
              {resource.resource_type.replace('_', ' ')}
            </span>
            {resource.status !== 'approved' && (
              <span className="rounded bg-amber-100 px-2.5 py-0.5 text-xs font-medium capitalize text-amber-900">
                {resource.status} (not public)
              </span>
            )}
          </div>

          <h1 className="mt-2 text-2xl font-semibold text-neutral-900">
            {resource.title}
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            {resource.subject_name} &middot; Semester {resource.semester_number}
            {resource.exam_year ? ` · ${resource.exam_year}` : ''}
            {resource.session_label ? ` (${resource.session_label})` : ''}
          </p>
          {resource.contributor_name && (
            <p className="mt-1 text-xs text-neutral-500">
              Contributed by {resource.contributor_name}
              {resource.class_or_teacher_source
                ? ` · ${resource.class_or_teacher_source}`
                : ''}
            </p>
          )}
          <ResourceActions
            resourceId={resource.id}
            isSignedIn={isSignedIn}
            initialBookmarked={initialBookmarked}
            initialSolved={initialSolved}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {driveViewUrl ? (
            <a
              href={driveViewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700"
            >
              <ExternalLink className="h-4 w-4" />
              Open in Google Drive
            </a>
          ) : (
            fileReadUrl && (
              <a
                href={fileReadUrl}
                target="_blank"
                rel="noopener noreferrer"
                download
                className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700"
              >
                <Download className="h-4 w-4" />
                Download PDF
              </a>
            )
          )}
        </div>
      </div>

      {resource.description && (
        <p className="mt-4 text-sm text-neutral-700">{resource.description}</p>
      )}

      <div className="mt-6">
        {resource.resource_type === 'video_link' && resource.youtube_video_id ? (
          <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-black">
            <div className="aspect-video w-full">
              <iframe
                src={getYouTubeNoCookieEmbedUrl(resource.youtube_video_id)}
                title={resource.youtube_title ?? resource.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full"
              />
            </div>
            <div className="flex items-center justify-between bg-neutral-900 px-4 py-3 text-xs text-neutral-300">
              <span className="inline-flex items-center gap-1.5">
                <Youtube className="h-4 w-4 text-red-400" />
                {resource.youtube_channel ?? 'YouTube (privacy-enhanced embed)'}
              </span>
              <a
                href={`https://www.youtube.com/watch?v=${resource.youtube_video_id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-white"
              >
                Watch on YouTube
              </a>
            </div>
          </div>
        ) : fileReadUrl ? (
          <PdfViewer
            fileUrl={fileReadUrl}
            title={resource.title}
            resourceId={resource.id}
            subjectCode={resource.subject_code}
          />
        ) : drivePreviewUrl ? (
          <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-100">
            <iframe
              src={drivePreviewUrl}
              title={resource.title}
              allow="autoplay"
              className="h-[78vh] w-full"
            />
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-300 p-12 text-center text-sm text-neutral-500">
            <FileText className="mb-2 h-6 w-6 text-neutral-400" />
            Preview unavailable (storage provider not configured or file
            missing).
          </div>
        )}
      </div>

      <section
        id="report"
        className="mt-10 rounded-xl border border-neutral-200 bg-neutral-50 p-5"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm font-medium text-neutral-800">
            <Flag className="h-4 w-4 text-amber-600" />
            Spot a wrong paper, broken link, or copyright issue?
          </div>
          <Link
            href={`/test/report?resourceId=${resource.id}`}
            className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 hover:bg-neutral-100"
          >
            Report this resource
          </Link>
        </div>
      </section>
    </main>
  );
}
