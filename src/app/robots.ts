import type { MetadataRoute } from 'next';
import { getPublicEnv } from '@/lib/env';

export default function robots(): MetadataRoute.Robots {
  const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();
  const baseUrl = NEXT_PUBLIC_SITE_URL.replace(/\/+$/, '');

  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/browse', '/search', '/resources/', '/legal/'],
        disallow: [
          '/api/',
          '/admin',
          '/moderation',
          '/upload',
          '/dashboard',
          '/onboarding',
          '/login',
          '/signup',
          '/report',
          '/auth/',
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
