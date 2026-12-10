import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const [{ data: profile }, { data: bookmarks }, { data: progress }] =
    await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
      supabase.from('bookmarks').select('*').eq('user_id', user.id),
      supabase.from('study_progress').select('*').eq('user_id', user.id),
    ]);

  const exportPayload = {
    exported_at: new Date().toISOString(),
    user_id: user.id,
    email: user.email ?? null,
    profile: profile ?? null,
    bookmarks: bookmarks ?? [],
    study_progress: progress ?? [],
  };

  return new NextResponse(JSON.stringify(exportPayload, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': 'attachment; filename="unipyq-my-data.json"',
    },
  });
}
