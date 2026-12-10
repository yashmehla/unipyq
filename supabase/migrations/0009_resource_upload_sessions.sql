CREATE TABLE IF NOT EXISTS public.resource_upload_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_key TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_offering_id UUID NOT NULL REFERENCES public.subject_offerings(id) ON DELETE CASCADE,
  storage_provider TEXT NOT NULL CHECK (
    storage_provider IN ('r2', 'b2', 'supabase', 'google_drive')
  ),
  file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes > 0),
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  resource_id UUID REFERENCES public.resources(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_resource_upload_sessions_expiry
  ON public.resource_upload_sessions (expires_at)
  WHERE consumed_at IS NULL;

ALTER TABLE public.resource_upload_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.resource_upload_sessions FROM anon, authenticated;
GRANT ALL PRIVILEGES ON public.resource_upload_sessions TO service_role;
