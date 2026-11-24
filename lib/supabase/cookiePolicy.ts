// AVK-AUTH-SECURITY-CLOSURE-01 (OD-01B-I4 / U-4, OD-01B-I3 / U-3): Platform's
// Supabase auth-cookie policy, applied at every write boundary (proxy setAll,
// server-client setAll, browser-client cookie methods).
//
// @supabase/ssr (0.12.x) writes every session cookie with Max-Age 400 days and
// overwrites any `cookieOptions.maxAge`, so a lifetime cap only works at the
// write boundary itself (same finding as WorldK's lib/supabase/cookiePolicy.ts).
//
// Rules, for every non-removal write:
//   - Max-Age capped at 30 days (contract 0.3.0's first-party session cap);
//     shorter lifetimes are kept; a later `expires` is replaced by the capped Max-Age;
//   - SameSite=Lax, Path=/, host-only (a Domain attribute never leaves Platform);
//   - Secure whenever the request is https (always on Vercel).
// Removals (Max-Age <= 0 or a past Expires) stay removals.
//
// NOT HttpOnly, deliberately: Platform's browser Supabase client (sign-in,
// account, journey, invitation accept) reads the session from document.cookie.
// Making the session HttpOnly needs those flows moved server-side first; that is
// an owner decision recorded as residual risk R-P1 in AVK-AUTH-SECURITY-CLOSURE-01.
//
// Cookie NAMES and VALUES are never changed.

/** 30 days, in seconds: the maximum lifetime of any Platform auth cookie. */
export const MAX_SESSION_COOKIE_AGE_SECONDS = 30 * 24 * 60 * 60

/** Cache-Control for any response that writes an auth cookie (OD-01B-I3). */
// Same value Next.js sends on its own dynamic responses, so already-correct pages are unchanged.
export const AUTH_COOKIE_CACHE_CONTROL = 'private, no-cache, no-store, max-age=0, must-revalidate'

export interface WritableCookieOptions {
  domain?: string
  path?: string
  maxAge?: number
  expires?: Date
  httpOnly?: boolean
  secure?: boolean
  sameSite?: 'lax' | 'strict' | 'none' | boolean
  priority?: 'low' | 'medium' | 'high'
  partitioned?: boolean
}

export function isCookieRemoval(o: { maxAge?: number; expires?: Date }, nowMs: number): boolean {
  if (o.maxAge !== undefined && o.maxAge <= 0) return true
  if (o.expires !== undefined && o.expires.getTime() <= nowMs) return true
  return false
}

/** The capped lifetime in seconds for a non-removal write. */
export function cappedMaxAge(o: { maxAge?: number; expires?: Date }, nowMs: number): number {
  const requested = o.maxAge ?? (o.expires ? Math.floor((o.expires.getTime() - nowMs) / 1000) : MAX_SESSION_COOKIE_AGE_SECONDS)
  return Math.min(requested, MAX_SESSION_COOKIE_AGE_SECONDS)
}

/**
 * Whether auth cookies must carry Secure. `proto` is the request's scheme
 * ("https", "https:", or an x-forwarded-proto value); any Vercel runtime is https.
 */
export function secureCookiesFor(proto: string | null | undefined, env: Record<string, string | undefined> = process.env): boolean {
  if (env.VERCEL) return true
  const first = (proto ?? '').split(',')[0].trim().toLowerCase().replace(/:$/, '')
  return first === 'https'
}

/** The options Platform actually writes for a Supabase auth cookie. Pure. */
export function applyPlatformSessionCookiePolicy<T extends WritableCookieOptions>(options: T | undefined, secure: boolean, nowMs = Date.now()): T & WritableCookieOptions {
  const { domain: _domain, ...rest } = { ...(options ?? {}) } as T
  void _domain
  const out = { ...rest, path: '/', sameSite: 'lax', secure } as T
  if (isCookieRemoval(rest, nowMs)) return out
  out.maxAge = cappedMaxAge(rest, nowMs)
  if (out.expires !== undefined) delete out.expires
  return out
}
