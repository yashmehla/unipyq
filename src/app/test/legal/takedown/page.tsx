import Link from 'next/link';
import type { Metadata } from 'next';
import { DraftLegalBanner } from '@/components/legal/DraftLegalBanner';
import { getPublicEnv } from '@/lib/env';

export const metadata: Metadata = {
  title: 'Copyright & Takedown Policy (Draft)',
};

export default function TakedownPage() {
  const { NEXT_PUBLIC_TAKEDOWN_EMAIL } = getPublicEnv();

  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <DraftLegalBanner />
      <h1 className="text-2xl font-semibold text-neutral-900">
        Copyright &amp; Takedown Policy (Draft)
      </h1>
      <div className="mt-6 space-y-4 text-sm leading-relaxed text-neutral-700">
        <p>
          UniPYQ respects intellectual property and personal privacy. If you
          believe a file or link on UniPYQ infringes copyright or exposes
          personal information, please report it immediately.
        </p>
        <p>
          <strong>Takedown Contact:</strong>{' '}
          <a
            href={`mailto:${NEXT_PUBLIC_TAKEDOWN_EMAIL}`}
            className="text-emerald-700 underline"
          >
            {NEXT_PUBLIC_TAKEDOWN_EMAIL}
          </a>
        </p>
        <p>
          You can also use the{' '}
          <Link href="/test/report" className="text-emerald-700 underline">
            Report Resource
          </Link>{' '}
          form on any resource page, and our moderation team will review and
          remove infringing content promptly.
        </p>
      </div>
    </main>
  );
}
