import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'UniPYQ - Student Academic Archive',
    short_name: 'UniPYQ',
    description:
      'Free university previous-year papers, class notes, and curated study resources.',
    start_url: '/test',
    display: 'standalone',
    background_color: '#fafaf8',
    theme_color: '#bc363e',
    icons: [
      {
        src: '/logo.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
    ],
  };
}
