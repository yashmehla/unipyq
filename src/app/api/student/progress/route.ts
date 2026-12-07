import { z } from 'zod';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

const toggleSchema = z.object({
  resource_id: z.string().uuid(),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = toggleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid resource_id' }, { status: 400 });
  }

  const { data: existing } = await supabase
    .from('study_progress')
    .select('id')
    .eq('user_id', user.id)
    .eq('resource_id', parsed.data.resource_id)
    .maybeSingle();

  if (existing) {
    await supabase.from('study_progress').delete().eq('id', existing.id);
    return NextResponse.json({ solved: false });
  }

  const { error } = await supabase.from('study_progress').insert({
    user_id: user.id,
    resource_id: parsed.data.resource_id,
    is_solved: true,
  });

  if (error) {
    return NextResponse.json(
      { error: 'Could not update study progress' },
      { status: 500 }
    );
  }

  return NextResponse.json({ solved: true });
}
