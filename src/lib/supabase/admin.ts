import { createClient } from '@supabase/supabase-js';
import { getServerEnv } from '@/lib/env.server';

export function createAdminClient() {
  if (typeof window !== 'undefined') {
    throw new Error('createAdminClient() must only be called on the server');
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const { SUPABASE_SERVICE_ROLE_KEY } = getServerEnv();

  if (!url || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY'
    );
  }

  return createClient(url, SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
