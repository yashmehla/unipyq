-- 0005_google_drive_links.sql
-- Allow view-only Google Drive file IDs as a zero-cost storage option alongside R2/B2/Supabase

ALTER TABLE public.resources
  ADD COLUMN IF NOT EXISTS google_drive_file_id TEXT;

ALTER TABLE public.resources
  DROP CONSTRAINT IF EXISTS resources_storage_provider_check;

ALTER TABLE public.resources
  ADD CONSTRAINT resources_storage_provider_check
  CHECK (storage_provider IS NULL OR storage_provider IN ('r2', 'b2', 'supabase', 'google_drive'));

ALTER TABLE public.resources
  DROP CONSTRAINT IF EXISTS chk_youtube_vs_file;

ALTER TABLE public.resources
  ADD CONSTRAINT chk_youtube_vs_file CHECK (
    (resource_type = 'video_link' AND youtube_video_id IS NOT NULL AND storage_key IS NULL AND google_drive_file_id IS NULL)
    OR (
      resource_type <> 'video_link'
      AND youtube_video_id IS NULL
      AND (storage_key IS NOT NULL OR google_drive_file_id IS NOT NULL)
    )
  );
