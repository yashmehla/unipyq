import type { Metadata } from 'next';
import { DraftLegalBanner } from '@/components/legal/DraftLegalBanner';

export const metadata: Metadata = {
  title: 'Terms of Use & Contributor Terms (Draft)',
};

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <DraftLegalBanner />
      <h1 className="text-2xl font-semibold text-neutral-900">
        Terms of Use &amp; Contributor Terms (Draft)
      </h1>
      <div className="mt-6 space-y-4 text-sm leading-relaxed text-neutral-700">
        <p>
          By accessing UniPYQ or submitting academic resources, you agree to use
          the platform strictly for lawful educational purposes.
        </p>
        <h2 className="pt-2 text-base font-semibold text-neutral-900">
          Contributor Rules
        </h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Upload only previous-year question papers or original/permitted
            student notes.
          </li>
          <li>
            <strong>Strictly prohibited:</strong> scanned commercial textbooks,
            paid coaching/course materials, copyrighted publisher solutions, or
            files containing student roll numbers, phone numbers, or personal
            data.
          </li>
          <li>
            All submissions are subject to moderator review and immediate
            takedown upon valid complaint.
          </li>
        </ul>
      </div>
    </main>
  );
}
