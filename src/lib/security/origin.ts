import { NextResponse } from 'next/server';

/**
 * Blocks cross-origin state-changing browser requests when an Origin header is
 * present and does not match the request Host or configured NEXT_PUBLIC_SITE_URL.
 * Non-browser callers that omit Origin remain unaffected (still auth-protected).
 */
export function verifySameOrigin(request: Request): NextResponse | null {
  const originHeader = request.headers.get('origin');
  if (!originHeader) return null;

  let originHost: string;
  try {
    originHost = new URL(originHeader).host.toLowerCase();
  } catch {
    return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
  }

  const allowedHosts = new Set<string>();
  const requestHost = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (requestHost) {
    allowedHosts.add(requestHost.split(',')[0]?.trim().toLowerCase() ?? '');
  }
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (siteUrl) {
    try {
      allowedHosts.add(new URL(siteUrl).host.toLowerCase());
    } catch {
      // Ignore malformed env URL
    }
  }
  allowedHosts.delete('');

  if (allowedHosts.size > 0 && !allowedHosts.has(originHost)) {
    return NextResponse.json(
      { error: 'Cross-origin request rejected' },
      { status: 403 }
    );
  }

  return null;
}
