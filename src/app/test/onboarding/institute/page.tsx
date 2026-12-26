import Link from 'next/link';
import { getUniversities } from '@/features/catalogue/queries';
import { InstituteRequestForm } from '@/components/institutes/InstituteRequestForm';

export const revalidate = 120;

export default async function InstituteOnboardingPage() {
  const universities = await getUniversities();

  return (
    <main className="animate-page-in mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <div className="mb-6">
        <Link
          href="/test/browse"
          className="text-xs font-medium text-emerald-700 hover:underline"
        >
          &larr; Back to Browse
        </Link>
        <h1 className="font-serif mt-3 text-2xl font-medium text-neutral-950 sm:text-3xl">
          Request Institute Onboarding
        </h1>
        <p className="mt-2 text-sm text-neutral-600">
          Don&apos;t see your college or institute in the catalogue yet? Submit
          your details and our superadmin team will set it up.
        </p>
      </div>

      <InstituteRequestForm universities={universities} />
    </main>
  );
}
