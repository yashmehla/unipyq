import { NextResponse } from 'next/server';
import { createPublicClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  let db: 'ok' | 'unconfigured' | 'error' = 'unconfigured';

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    try {
      const supabase = createPublicClient();
      const { error } = await supabase
        .from('universities')
        .select('id', { count: 'exact', head: true });
      db = error ? 'error' : 'ok';
    } catch {
      db = 'error';
    }
  }

  const status = db === 'error' ? 503 : 200;
  return NextResponse.json(
    { ok: db !== 'error', service: 'unipyq', db, ts: new Date().toISOString() },
    {
      status,
      headers: { 'Cache-Control': 'no-store' },
    }
  );
}
