import { NextResponse } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';

const ALLOWED_TYPES = new Set<EmailOtpType>([
  'signup',
  'recovery',
  'invite',
  'email',
  'email_change',
]);

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get('token_hash');
  const typeParam = searchParams.get('type') as EmailOtpType | null;
  const nextParam = searchParams.get('next') ?? '/test';
  const safeNext =
    nextParam.startsWith('/') && !nextParam.startsWith('//')
      ? nextParam
      : '/test';

  let errorMessage = 'Confirmation link is invalid or expired. Please request a new one.';

  if (tokenHash && typeParam && ALLOWED_TYPES.has(typeParam)) {
    const supabase = await createClient();
    let { error } = await supabase.auth.verifyOtp({
      type: typeParam,
      token_hash: tokenHash,
    });

    // Some GoTrue configurations issue email-type OTP hashes for signup confirmations
    if (error && typeParam === 'signup') {
      const retry = await supabase.auth.verifyOtp({
        type: 'email',
        token_hash: tokenHash,
      });
      error = retry.error;
    }

    if (!error) {
      if (typeParam === 'signup' || typeParam === 'email') {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('id')
            .eq('id', user.id)
            .maybeSingle();
          if (!profile) {
            return NextResponse.redirect(`${origin}/test/onboarding`);
          }
        }
      }
      return NextResponse.redirect(`${origin}${safeNext}`);
    }

    if (error?.message) {
      errorMessage = error.message;
    }
  }

  return NextResponse.redirect(
    `${origin}/test/login?error=${encodeURIComponent(errorMessage)}`
  );
}
