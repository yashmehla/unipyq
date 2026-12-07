import type { MetadataRoute } from 'next';
import { getPublicEnv } from '@/lib/env';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();
  const baseUrl = NEXT_PUBLIC_SITE_URL.replace(/\/+$/, '');

  const entries: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, changeFrequency: 'daily', priority: 1.0 },
    { url: `${baseUrl}/browse`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${baseUrl}/search`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/legal/privacy`, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${baseUrl}/legal/terms`, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${baseUrl}/legal/takedown`, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${baseUrl}/legal/disclaimer`, changeFrequency: 'monthly', priority: 0.3 },
  ];

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return entries;
  }

  try {
    const supabase = await createClient();
    const [{ data: universities }, { data: approvedResources }] =
      await Promise.all([
        supabase
          .from('universities')
          .select('slug, updated_at')
          .eq('is_active', true),
        supabase
          .from('resources')
          .select('id, updated_at')
          .eq('status', 'approved')
          .order('approved_at', { ascending: false })
          .limit(500),
      ]);

    for (const u of universities ?? []) {
      entries.push({
        url: `${baseUrl}/browse/${u.slug}`,
        lastModified: u.updated_at ? new Date(u.updated_at as string) : undefined,
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }

    for (const r of approvedResources ?? []) {
      entries.push({
        url: `${baseUrl}/resources/${r.id}`,
        lastModified: r.updated_at ? new Date(r.updated_at as string) : undefined,
        changeFrequency: 'monthly',
        priority: 0.7,
      });
    }
  } catch {
    // Return static entries if DB is unreachable during build
  }

  return entries;
}
