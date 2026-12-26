import Link from 'next/link';
import { getPublicEnv } from '@/lib/env';
import { ThemeToggle } from '@/components/theme/ThemeToggle';

export function SiteFooter() {
  const { NEXT_PUBLIC_TAKEDOWN_EMAIL } = getPublicEnv();

  return (
    <footer className="border-t border-neutral-200 bg-neutral-50">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <p className="text-xs leading-relaxed text-neutral-500">
          UniPYQ is an independent student archive, not affiliated with any
          university. Takedown contact:{' '}
          <a
            href={`mailto:${NEXT_PUBLIC_TAKEDOWN_EMAIL}`}
            className="text-neutral-700 underline underline-offset-2 hover:text-neutral-900"
          >
            {NEXT_PUBLIC_TAKEDOWN_EMAIL}
          </a>
          {' · '}
          <Link
            href="/test/legal/disclaimer"
            className="text-neutral-700 underline underline-offset-2 hover:text-neutral-900"
          >
            Read more
          </Link>
        </p>

        <div className="mt-4 flex flex-col gap-5 border-t border-neutral-200/80 pt-5 text-xs text-neutral-600 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-neutral-800">UniPYQ</span>
              <span className="text-neutral-300">&middot;</span>
              <span>Free student community archive</span>
            </div>
            <span className="hidden text-neutral-300 sm:inline">|</span>
            <div className="inline-flex w-fit items-center gap-1.5 text-neutral-600">
              <span>Built by</span>
              <a
                href="https://mxhl.in"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-neutral-800 underline decoration-neutral-300 underline-offset-2 transition hover:text-neutral-950"
              >
                Yash Mehla
              </a>
              <span className="text-neutral-300">&middot;</span>
              <a
                href="https://thecodelabs.org"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center transition hover:opacity-80"
              >
                <img
                  src="https://thecodelabs.org/assets/logo-barcode.png"
                  alt="CodeLABS"
                  className="h-3.5 w-auto object-contain opacity-90"
                />
              </a>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 sm:flex sm:flex-wrap sm:gap-x-4">
              <Link href="/test/legal/privacy" className="hover:text-neutral-900">
                Privacy Policy
              </Link>
              <Link
                href="/test/legal/terms"
                className="text-right hover:text-neutral-900 sm:text-left"
              >
                Terms of Use
              </Link>
              <Link href="/test/legal/takedown" className="hover:text-neutral-900">
                Copyright &amp; Takedown
              </Link>
              <Link
                href="/test/legal/disclaimer"
                className="text-right hover:text-neutral-900 sm:text-left"
              >
                Disclaimer
              </Link>
            </div>
            <div className="flex justify-start sm:justify-end">
              <ThemeToggle />
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
