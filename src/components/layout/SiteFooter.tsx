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

        <div className="mt-6 flex flex-col items-start justify-between gap-4 border-t border-neutral-200/80 pt-5 text-xs text-neutral-600 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="font-medium text-neutral-800">UniPYQ</span>
            <span className="text-neutral-300">|</span>
            <span>Free student community archive</span>
            <span className="text-neutral-300">|</span>
            <a
              href="https://thecodelabs.org"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-neutral-600 transition hover:text-neutral-900"
            >
              <span>Built by</span>
              <img
                src="https://thecodelabs.org/assets/logo-barcode.png"
                alt="CodeLABS"
                className="h-3.5 w-auto object-contain opacity-90"
              />
            </a>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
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
