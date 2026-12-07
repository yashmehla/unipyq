import type { Metadata } from 'next';
import { DraftLegalBanner } from '@/components/legal/DraftLegalBanner';
import { getPublicEnv } from '@/lib/env';

export const metadata: Metadata = {
  title: 'Privacy Policy (Draft)',
};

export default function PrivacyPage() {
  const { NEXT_PUBLIC_TAKEDOWN_EMAIL } = getPublicEnv();

  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <DraftLegalBanner />
      <h1 className="text-2xl font-semibold text-neutral-900">
        Privacy Policy (Draft — DPDP Act 2023)
      </h1>
      <div className="mt-6 space-y-4 text-sm leading-relaxed text-neutral-700">
        <p>
          UniPYQ collects the minimum personal data needed to provide optional
          student personalisation, Class Representative (CR) uploads, and
          moderation.
        </p>
        <h2 className="pt-2 text-base font-semibold text-neutral-900">
          1. Data We Collect
        </h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Anonymous visitors:</strong> No account or personal data is
            required to browse, preview, or download approved resources.
          </li>
          <li>
            <strong>Optional student accounts:</strong> Email address, name,
            university, institute, programme, scheme, current semester, and
            admission year.
          </li>
          <li>
            <strong>Bookmarks &amp; solved checklist:</strong> Stored privately
            for your account and never shown on public leaderboards.
          </li>
        </ul>
        <h2 className="pt-2 text-base font-semibold text-neutral-900">
          2. Analytics &amp; No Data Sharing
        </h2>
        <p>
          Privacy-respecting analytics events never include emails, names, or
          personal identifiers. Individual student data is never sold or shared
          with third parties.
        </p>
        <h2 className="pt-2 text-base font-semibold text-neutral-900">
          3. Your Rights (Access, Export &amp; Erasure)
        </h2>
        <p>
          Signed-in users can export their profile, bookmarks, and progress as
          JSON or permanently delete their account and personal data from their
          Account Dashboard. For grievance redressal, contact{' '}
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
