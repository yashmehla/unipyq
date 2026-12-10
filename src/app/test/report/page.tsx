import Link from 'next/link';
import type { Metadata } from 'next';
import { ReportForm } from '@/features/moderation/components/ReportForm';

export const metadata: Metadata = {
  title: 'Report a Resource',
  robots: { index: false, follow: false },
};

interface Props {
  searchParams: Promise<{ resourceId?: string }>;
}

export default async function ReportPage({ searchParams }: Props) {
  const { resourceId } = await searchParams;

  return (
    <main className="mx-auto max-w-xl px-4 py-12 sm:px-6">
      <h1 className="text-2xl font-semibold text-neutral-900">
        Report a Resource
      </h1>
      <p className="mt-1 text-sm text-neutral-600">
        Flag wrong papers, broken YouTube links, personal data, or copyright
        concerns.
      </p>

      <div className="mt-6">
        {resourceId ? (
          <ReportForm resourceId={resourceId} />
        ) : (
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-6 text-sm text-neutral-600">
            Open any resource page and click{' '}
            <strong>Report this resource</strong>, or{' '}
            <Link href="/test/browse" className="text-emerald-700 underline">
              browse the archive
            </Link>
            .
          </div>
        )}
      </div>
    </main>
  );
}
