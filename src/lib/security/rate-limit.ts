import { createAdminClient } from '@/lib/supabase/admin';

export async function checkRateLimit(params: {
  key: string;
  maxRequests: number;
  windowSeconds: number;
}): Promise<{ allowed: boolean; remaining: number }> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    return { allowed: true, remaining: params.maxRequests };
  }

  const supabase = createAdminClient();
  const now = new Date();

  const { data: existing } = await supabase
    .from('rate_limits')
    .select('key, window_start, count')
    .eq('key', params.key)
    .maybeSingle();

  if (!existing) {
    await supabase.from('rate_limits').insert({
      key: params.key,
      window_start: now.toISOString(),
      count: 1,
    });
    return { allowed: true, remaining: params.maxRequests - 1 };
  }

  const windowStart = new Date(existing.window_start as string);
  const elapsedSeconds = (now.getTime() - windowStart.getTime()) / 1000;

  if (elapsedSeconds >= params.windowSeconds) {
    await supabase
      .from('rate_limits')
      .update({
        window_start: now.toISOString(),
        count: 1,
      })
      .eq('key', params.key);
    return { allowed: true, remaining: params.maxRequests - 1 };
  }

  const nextCount = (existing.count as number) + 1;
  if (nextCount > params.maxRequests) {
    return { allowed: false, remaining: 0 };
  }

  await supabase
    .from('rate_limits')
    .update({ count: nextCount })
    .eq('key', params.key);

  return {
    allowed: true,
    remaining: Math.max(0, params.maxRequests - nextCount),
  };
}
