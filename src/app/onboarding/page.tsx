import { requireUser } from '@/features/auth/server';
import { createClient } from '@/lib/supabase/server';
import { ProfileForm } from '@/features/auth/components/ProfileForm';
import type {
  Institute,
  Programme,
  Scheme,
  University,
} from '@/types/database';

export default async function OnboardingPage() {
  const { profile } = await requireUser();
  const supabase = await createClient();

  const [
    { data: universities },
    { data: institutes },
    { data: programmes },
    { data: schemes },
  ] = await Promise.all([
    supabase.from('universities').select('*').eq('is_active', true).order('name'),
    supabase.from('institutes').select('*').eq('is_active', true).order('name'),
    supabase.from('programmes').select('*').eq('is_active', true).order('name'),
    supabase.from('schemes').select('*').eq('is_active', true).order('code', { ascending: false }),
  ]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-50 px-4 py-12">
      <ProfileForm
        universities={(universities as University[] | null) ?? []}
        institutes={(institutes as Institute[] | null) ?? []}
        programmes={(programmes as Programme[] | null) ?? []}
        schemes={(schemes as Scheme[] | null) ?? []}
        existingProfile={profile}
      />
    </main>
  );
}
