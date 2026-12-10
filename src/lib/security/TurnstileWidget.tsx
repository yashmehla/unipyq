'use client';

import { useEffect, useRef, useState } from 'react';
import Script from 'next/script';

interface TurnstileWidgetProps {
  onTokenChange: (token: string | null) => void;
  resetKey?: number;
}

interface TurnstileOptions {
  sitekey: string;
  callback: (token: string) => void;
  'expired-callback': () => void;
  'error-callback': () => void;
}

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: TurnstileOptions) => string;
      remove: (widgetId: string) => void;
    };
  }
}

const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

export const turnstileIsRequired =
  process.env.NODE_ENV === 'production' || Boolean(siteKey);

export function TurnstileWidget({
  onTokenChange,
  resetKey = 0,
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenChangeRef = useRef(onTokenChange);
  const [scriptReady, setScriptReady] = useState(false);
  const [widgetError, setWidgetError] = useState<string | null>(null);

  useEffect(() => {
    onTokenChangeRef.current = onTokenChange;
  }, [onTokenChange]);

  useEffect(() => {
    if (!scriptReady || !siteKey || !containerRef.current || !window.turnstile) {
      return;
    }

    onTokenChangeRef.current(null);
    setWidgetError(null);
    widgetIdRef.current = window.turnstile.render(containerRef.current, {
      sitekey: siteKey,
      callback: (token) => {
        onTokenChangeRef.current(token);
        setWidgetError(null);
      },
      'expired-callback': () => {
        onTokenChangeRef.current(null);
        setWidgetError('Verification expired. Please complete it again.');
      },
      'error-callback': () => {
        onTokenChangeRef.current(null);
        setWidgetError(
          'Cloudflare could not complete verification. Check your connection or reload and try again.'
        );
      },
    });

    return () => {
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [resetKey, scriptReady]);

  if (!siteKey) {
    return process.env.NODE_ENV === 'production' ? (
      <p className="text-sm text-red-700" role="alert">
        Bot verification is not configured. Please contact the site
        administrator.
      </p>
    ) : null;
  }

  return (
    <div className="space-y-2">
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={() => setScriptReady(true)}
        onError={() =>
          setWidgetError(
            'Unable to load Cloudflare Turnstile. Check your connection or content blockers, then reload.'
          )
        }
      />
      <div ref={containerRef} />
      {widgetError && (
        <p className="text-sm text-red-700" role="alert">
          {widgetError}
        </p>
      )}
    </div>
  );
}
