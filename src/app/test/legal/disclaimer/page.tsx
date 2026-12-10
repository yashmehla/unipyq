import type { Metadata } from 'next';
import { DraftLegalBanner } from '@/components/legal/DraftLegalBanner';
import { getPublicEnv } from '@/lib/env';

export const metadata: Metadata = {
  title: 'Platform Disclaimer (Draft)',
};

export default function DisclaimerPage() {
  const { NEXT_PUBLIC_TAKEDOWN_EMAIL } = getPublicEnv();

  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <DraftLegalBanner />
      <h1 className="text-2xl font-semibold text-neutral-900">
        Independent Platform Disclaimer (Draft)
      </h1>
      <div className="mt-6 space-y-4 text-sm leading-relaxed text-neutral-700">
        <p>
          UniPYQ is an independent, student-run community initiative. It is{' '}
          <strong>not affiliated with, endorsed by, or officially connected</strong>{' '}
          to Kurukshetra University, JMIT, or any other university, college, or
          examination body listed in the catalogue.
        </p>
        <p>
          All institution and university names are used strictly to help
          students organise and locate academic study materials. For corrections
          or takedowns, email{' '}
          <a
            href={`mailto:${NEXT_PUBLIC_TAKEDOWN_EMAIL}`}
            className="text-emerald-700 underline"
          >
            {NEXT_PUBLIC_TAKEDOWN_EMAIL}
          </a>
          .
        </p>
      </div>
    </main>
  );
}
