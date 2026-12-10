import { getServerEnv } from '@/lib/env.server';

export async function verifyTurnstileToken(
  token: string | undefined | null,
  remoteIp?: string | null
): Promise<boolean> {
  const { TURNSTILE_SECRET_KEY } = getServerEnv();

  // In local development without a Turnstile key configured, allow testing
  if (!TURNSTILE_SECRET_KEY) {
    return process.env.NODE_ENV !== 'production';
  }

  if (!token) {
    return false;
  }

  try {
    const formData = new URLSearchParams();
    formData.set('secret', TURNSTILE_SECRET_KEY);
    formData.set('response', token);
    if (remoteIp) {
      formData.set('remoteip', remoteIp);
    }

    const res = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        body: formData,
      }
    );

    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}
