'use client';

export interface SessionNavState {
  signedIn: boolean;
  isSuperAdmin: boolean;
  isAdmin: boolean;
  isMod: boolean;
  isCr: boolean;
  manageHref: string | null;
}

export const DEFAULT_NAV_STATE: SessionNavState = {
  signedIn: false,
  isSuperAdmin: false,
  isAdmin: false,
  isMod: false,
  isCr: false,
  manageHref: null,
};

const NAV_CACHE_KEY = 'unipyq_nav_auth';
const SB_AUTH_COOKIE_RE = /(?:^|;\s*)sb-[^=;]+-auth-token(?:\.\d+)?=/;

export function hasSupabaseAuthCookie(): boolean {
  if (typeof document === 'undefined') return false;
  return SB_AUTH_COOKIE_RE.test(document.cookie);
}

export function readCachedNavState(): SessionNavState {
  if (typeof window === 'undefined' || !hasSupabaseAuthCookie()) {
    return DEFAULT_NAV_STATE;
  }
  try {
    const cached = window.sessionStorage.getItem(NAV_CACHE_KEY);
    if (cached) return JSON.parse(cached) as SessionNavState;
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_NAV_STATE;
}

let inflightNavPromise: Promise<SessionNavState> | null = null;

export function fetchNavAuthShared(): Promise<SessionNavState> {
  if (!hasSupabaseAuthCookie()) {
    try {
      window.sessionStorage.removeItem(NAV_CACHE_KEY);
    } catch {
      // Ignore storage errors
    }
    return Promise.resolve(DEFAULT_NAV_STATE);
  }

  if (inflightNavPromise) {
    return inflightNavPromise;
  }

  inflightNavPromise = fetch('/api/auth/me', { credentials: 'same-origin' })
    .then((res) =>
      res.ok ? (res.json() as Promise<SessionNavState>) : DEFAULT_NAV_STATE
    )
    .then((data) => {
      try {
        window.sessionStorage.setItem(NAV_CACHE_KEY, JSON.stringify(data));
      } catch {
        // Ignore storage errors
      }
      return data;
    })
    .catch(() => DEFAULT_NAV_STATE)
    .finally(() => {
      inflightNavPromise = null;
    });

  return inflightNavPromise;
}
