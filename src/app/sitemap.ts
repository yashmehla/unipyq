import type { MetadataRoute } from 'next';
import { getPublicEnv } from '@/lib/env';
import { createPublicClient } from '@/lib/supabase/server';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();
  const baseUrl = NEXT_PUBLIC_SITE_URL.replace(/\/+$/, '');
  const now = new Date();

  const entries: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, lastModified: now, changeFrequency: 'weekly', priority: 1.0 },
    { url: `${baseUrl}/test`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${baseUrl}/test/browse`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${baseUrl}/test/onboarding/institute`, lastModified: now, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${baseUrl}/test/legal/privacy`, lastModified: now, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${baseUrl}/test/legal/terms`, lastModified: now, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${baseUrl}/test/legal/takedown`, lastModified: now, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${baseUrl}/test/legal/disclaimer`, lastModified: now, changeFrequency: 'yearly', priority: 0.2 },
  ];

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return entries;
  }

  try {
    const supabase = createPublicClient();
    const [{ data: universities }, { data: institutes }, { data: programmes }, { data: offerings }] =
      await Promise.all([
        supabase.from('universities').select('id, slug').eq('is_active', true),
        supabase.from('institutes').select('id, university_id, slug').eq('is_active', true),
        supabase.from('programmes').select('id, university_id, slug').eq('is_active', true),
        supabase
          .from('subject_offerings')
          .select('university_id, institute_id, programme_id, semester_id, slug, semester:semesters(number)')
          .eq('is_active', true)
          .limit(2000),
      ]);

    const univSlugById = new Map<string, string>();
    for (const u of universities ?? []) {
      univSlugById.set(u.id as string, u.slug as string);
      entries.push({
        url: `${baseUrl}/test/browse/${u.slug}`,
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }

    const instSlugById = new Map<string, string>();
    for (const i of institutes ?? []) {
      instSlugById.set(i.id as string, i.slug as string);
      const uSlug = univSlugById.get(i.university_id as string);
      if (uSlug) {
        entries.push({
          url: `${baseUrl}/test/browse/${uSlug}/${i.slug}`,
          lastModified: now,
          changeFrequency: 'weekly',
          priority: 0.75,
        });
      }
    }

    const progSlugById = new Map<string, string>();
    for (const p of programmes ?? []) {
      progSlugById.set(p.id as string, p.slug as string);
    }

    for (const o of offerings ?? []) {
      const uSlug = univSlugById.get(o.university_id as string);
      const iSlug = o.institute_id ? instSlugById.get(o.institute_id as string) : null;
      const pSlug = progSlugById.get(o.programme_id as string);
      const semObj = o.semester as { number?: number } | { number?: number }[] | null;
      const semNum = Array.isArray(semObj) ? semObj[0]?.number : semObj?.number;
      if (uSlug && iSlug && pSlug && semNum && o.semester_id && o.slug) {
        entries.push({
          url: `${baseUrl}/test/browse/${uSlug}/${iSlug}/${pSlug}/sem-${semNum}--${o.semester_id}/${o.slug}`,
          lastModified: now,
          changeFrequency: 'weekly',
          priority: 0.7,
        });
      }
    }
  } catch {
    // Gracefully return static sitemap entries on transient DB errors
  }

  return entries;
}
