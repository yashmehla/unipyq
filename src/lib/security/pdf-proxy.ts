import { createHmac } from 'crypto';

/**
 * Wraps the PDF read URL in an HMAC-SHA256 signed, expiring Cloudflare Worker URL
 * when NEXT_PUBLIC_PDF_PROXY_URL and PDF_PROXY_SECRET are configured.
 * Falls back to the default origin URL if not configured.
 */
export function maybeSignPdfProxyUrl(
  resourceId: string,
  fallbackUrl: string
): string {
  const proxyBase = process.env.NEXT_PUBLIC_PDF_PROXY_URL?.trim();
  const secret = process.env.PDF_PROXY_SECRET?.trim();
  if (!proxyBase || !secret) {
    return fallbackUrl;
  }

  const exp = Math.floor(Date.now() / 1000) + 7200; // 2 hours
  const sig = createHmac('sha256', secret)
    .update(`${resourceId}:${exp}`)
    .digest('hex');

  const withProtocol = /^https?:\/\//i.test(proxyBase)
    ? proxyBase
    : `https://${proxyBase}`;
  const cleanBase = withProtocol.replace(/\/+$/, '');
  return `${cleanBase}/?id=${encodeURIComponent(resourceId)}&exp=${exp}&sig=${sig}`;
}
