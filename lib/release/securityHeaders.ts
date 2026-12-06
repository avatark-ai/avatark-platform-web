// AVK-PROD-03A (C6): security headers for every response of the institutional release.
// Pure module: imported by next.config.ts (page/asset responses) and lib/release/denial.ts
// (proxy-generated 404/405 responses), so both paths carry the same set.
//
// CSP ships as REPORT-ONLY first (AVK-PROD-03 section 7). 'unsafe-inline' for scripts is the
// approved default for App Router inline bootstraps without nonces; connect-src is 'self' only:
// the institutional scope never talks to Supabase. HSTS is left to Vercel's default (no preload).

export const CSP_REPORT_ONLY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https://canon.avatark.ai",
  "font-src 'self'",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ')

export const SECURITY_HEADERS: readonly { key: string; value: string }[] = [
  { key: 'Content-Security-Policy-Report-Only', value: CSP_REPORT_ONLY },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
]

// I-1: the interim host stays out of search indexes until the apex cut-over.
export const NOINDEX_HOSTS = ['next.avatark.ai'] as const
export const NOINDEX_HEADER = { key: 'X-Robots-Tag', value: 'noindex' } as const

// AVK-FACE-V2-C02-9: ENFORCED CSP for the Face V2 consumer pages (consumer-v2 scope only; set by proxy.ts).
// Same directives as the V1-I report-only policy minus the canon.avatark.ai image host (no consumer page
// loads a remote image): no third-party script, style, font, image or connection origin is permitted.
// 'unsafe-inline' scripts remain the approved App Router default without nonces (see above); moving to
// nonces is a C03 hardening item (C02-J).
export const CONSUMER_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ')

// AVK-FACE-V3-PRD-READY-02 (PR44, OD-PR-6): in the public-discovery scope ONLY, the V1-I report-only policy is
// also ENFORCED on the institutional pages (proxy.ts), after a local Chromium evaluation found no violation on
// any served page (evidence PR44). The institutional and consumer-v2 scopes are unchanged (report-only there).
export const INSTITUTIONAL_CSP_ENFORCED = CSP_REPORT_ONLY
