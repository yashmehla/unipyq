import { z } from 'zod';
import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { getStorageProvider } from '@/features/storage';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { verifySameOrigin } from '@/lib/security/origin';
import type { StorageProviderName } from '@/types/database';

const discardSchema = z.object({
  storage_key: z.string().regex(/^pending\/[0-9a-f-]{36}\.pdf$/i),
});

export async function POST(request: Request) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rateLimit = await checkRateLimit({
    key: `upload_discard:${user.id}`,
    maxRequests: 30,
    windowSeconds: 3600,
  });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Upload cleanup rate limit exceeded.' },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  const parsed = discardSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid upload key' }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: session, error: sessionError } = await admin
    .from('resource_upload_sessions')
    .select('id, user_id, storage_provider, consumed_at, resource_id')
    .eq('storage_key', parsed.data.storage_key)
    .maybeSingle();
  if (sessionError) {
    return NextResponse.json({ error: 'Could not verify upload cleanup request' }, { status: 500 });
  }
  if (!session || session.user_id !== user.id) {
    return NextResponse.json({ error: 'Upload session not found' }, { status: 404 });
  }
  if (session.resource_id) {
    return NextResponse.json({ ok: true, alreadySubmitted: true });
  }

  const approvedKey = parsed.data.storage_key.replace(/^pending\//, 'approved/');
  const { data: existingResource, error: resourceError } = await admin
    .from('resources')
    .select('id')
    .eq('uploaded_by', user.id)
    .eq('storage_provider', session.storage_provider)
    .in('storage_key', [parsed.data.storage_key, approvedKey])
    .maybeSingle();
  if (resourceError) {
    return NextResponse.json({ error: 'Could not verify resource references' }, { status: 500 });
  }
  if (existingResource) {
    const { error: receiptError } = await admin
      .from('resource_upload_sessions')
      .update({
        consumed_at: new Date().toISOString(),
        resource_id: existingResource.id,
      })
      .eq('id', session.id);
    if (receiptError) {
      return NextResponse.json({ error: 'Could not finalize the upload receipt' }, { status: 500 });
    }
    return NextResponse.json({ ok: true, alreadySubmitted: true });
  }

  if (!session.consumed_at) {
    try {
      const storage = getStorageProvider(
        session.storage_provider as StorageProviderName
      );
      await storage.deleteObject(parsed.data.storage_key, 'private');
      await storage.deleteObject(approvedKey, 'public');
    } catch {
      return NextResponse.json(
        { error: 'Could not remove the incomplete uploaded file' },
        { status: 502 }
      );
    }
  }

  const { error: consumeError } = await admin
    .from('resource_upload_sessions')
    .update({ consumed_at: session.consumed_at ?? new Date().toISOString() })
    .eq('id', session.id)
    .is('consumed_at', null);
  if (consumeError) {
    return NextResponse.json({ error: 'Could not finalize upload cleanup' }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
