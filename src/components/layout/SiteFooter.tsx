import Link from 'next/link';
import { getPublicEnv } from '@/lib/env';

export function SiteFooter() {
  const { NEXT_PUBLIC_TAKEDOWN_EMAIL } = getPublicEnv();

  return (
    <footer className="border-t border-neutral-200 bg-neutral-50">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900">
          <strong>Disclaimer:</strong> UniPYQ is an independent, student-run
          academic resource platform and is <strong>not affiliated with</strong>
          , endorsed by, or officially connected to any university or institute.
          For copyright or takedown requests, contact{' '}
          <a
            href={`mailto:${NEXT_PUBLIC_TAKEDOWN_EMAIL}`}
            className="font-medium underline"
          >
            {NEXT_PUBLIC_TAKEDOWN_EMAIL}
          </a>
          .
        </div>

        <div className="mt-6 flex flex-col items-start justify-between gap-4 text-xs text-neutral-600 sm:flex-row sm:items-center">
          <p>
            UniPYQ &middot; Free student community archive (No login required to
            browse).
          </p>
          <div className="flex flex-wrap gap-4">
            <Link href="/test/legal/privacy" className="hover:text-neutral-900">
              Privacy Policy
            </Link>
            <Link href="/test/legal/terms" className="hover:text-neutral-900">
              Terms of Use
            </Link>
            <Link href="/test/legal/takedown" className="hover:text-neutral-900">
              Copyright &amp; Takedown
            </Link>
            <Link href="/test/legal/disclaimer" className="hover:text-neutral-900">
              Disclaimer
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
