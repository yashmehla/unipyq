import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { signedIn: false, bookmarkedIds: [], solvedIds: [] },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  }

  const { searchParams } = new URL(request.url);
  const rawIds = (searchParams.get('ids') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^[0-9a-f-]{36}$/i.test(s))
    .slice(0, 100);

  let bookmarksQuery = supabase
    .from('bookmarks')
    .select('resource_id')
    .eq('user_id', user.id);
  let progressQuery = supabase
    .from('study_progress')
    .select('resource_id')
    .eq('user_id', user.id)
    .eq('is_solved', true);

  if (rawIds.length > 0) {
    bookmarksQuery = bookmarksQuery.in('resource_id', rawIds);
    progressQuery = progressQuery.in('resource_id', rawIds);
  }

  const [{ data: bms }, { data: progs }] = await Promise.all([
    bookmarksQuery,
    progressQuery,
  ]);

  return NextResponse.json(
    {
      signedIn: true,
      bookmarkedIds: (bms ?? []).map((b) => b.resource_id as string),
      solvedIds: (progs ?? []).map((p) => p.resource_id as string),
    },
    { headers: { 'Cache-Control': 'private, no-store' } }
  );
}
