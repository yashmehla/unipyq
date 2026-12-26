import { revalidateTag, unstable_cache } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';

export interface PlatformControls {
  uploads_paused: boolean;
  maintenance_mode: boolean;
  announcement_enabled: boolean;
  announcement_text: string;
  announcement_tone: 'info' | 'warning' | 'danger';
}

export const DEFAULT_PLATFORM_CONTROLS: PlatformControls = {
  uploads_paused: false,
  maintenance_mode: false,
  announcement_enabled: false,
  announcement_text: '',
  announcement_tone: 'info',
};

export interface CrAutoPublishSetting {
  enabled: boolean;
  threshold: number;
}

export const DEFAULT_CR_AUTO_PUBLISH: CrAutoPublishSetting = {
  enabled: false,
  threshold: 10,
};

async function fetchPlatformControlsUncached(): Promise<PlatformControls> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    return DEFAULT_PLATFORM_CONTROLS;
  }

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from('platform_settings')
      .select('value')
      .eq('key', 'platform_controls')
      .maybeSingle();

    if (error || !data?.value || typeof data.value !== 'object') {
      return DEFAULT_PLATFORM_CONTROLS;
    }

    const v = data.value as Partial<PlatformControls>;
    return {
      uploads_paused: Boolean(v.uploads_paused),
      maintenance_mode: Boolean(v.maintenance_mode),
      announcement_enabled: Boolean(v.announcement_enabled),
      announcement_text:
        typeof v.announcement_text === 'string' ? v.announcement_text.slice(0, 300) : '',
      announcement_tone:
        v.announcement_tone === 'warning' || v.announcement_tone === 'danger'
          ? v.announcement_tone
          : 'info',
    };
  } catch {
    return DEFAULT_PLATFORM_CONTROLS;
  }
}

export const getPlatformControls = unstable_cache(
  fetchPlatformControlsUncached,
  ['platform_controls'],
  { revalidate: 60, tags: ['platform_controls'] }
);

export async function getPlatformControlsFresh(): Promise<PlatformControls> {
  return fetchPlatformControlsUncached();
}

export function sanitizeLogoUrl(raw: string | null | undefined): string | null {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed.slice(0, 500);
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    return parsed.toString().slice(0, 500);
  } catch {
    return null;
  }
}

async function fetchInstitutionLogosUncached(): Promise<Record<string, string>> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    return {};
  }
  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from('platform_settings')
      .select('value')
      .eq('key', 'institution_logos')
      .maybeSingle();

    if (error || !data?.value || typeof data.value !== 'object') {
      return {};
    }

    const result: Record<string, string> = {};
    for (const [key, val] of Object.entries(
      data.value as Record<string, unknown>
    )) {
      if (typeof val === 'string') {
        const clean = sanitizeLogoUrl(val);
        if (clean) result[key] = clean;
      }
    }
    return result;
  } catch {
    return {};
  }
}

export const getInstitutionLogos = unstable_cache(
  fetchInstitutionLogosUncached,
  ['institution_logos'],
  { revalidate: 60, tags: ['institution_logos'] }
);

export async function getInstitutionLogosFresh(): Promise<
  Record<string, string>
> {
  return fetchInstitutionLogosUncached();
}

export async function setInstitutionLogo(
  entityId: string,
  logoUrl: string | null,
  actorUserId: string
): Promise<void> {
  const current = await fetchInstitutionLogosUncached();
  if (logoUrl) {
    current[entityId] = logoUrl;
  } else {
    delete current[entityId];
  }
  const admin = createAdminClient();
  await admin.from('platform_settings').upsert({
    key: 'institution_logos',
    value: current,
    updated_by: actorUserId,
    updated_at: new Date().toISOString(),
  });
  revalidateTag('institution_logos');
}
