// AVK-PROD-03A (C2/C3): fixed, content-free denial responses. Never echoes request data.
import { SECURITY_HEADERS } from './securityHeaders.ts'

export function denialResponse(status: 404 | 405): Response {
  const headers = new Headers({
    'content-type': 'text/plain; charset=utf-8',
    'cache-control': 'private, no-store',
    'x-robots-tag': 'noindex, nofollow',
  })
  for (const h of SECURITY_HEADERS) headers.set(h.key, h.value)
  if (status === 405) headers.set('allow', 'GET, HEAD')
  return new Response(status === 404 ? 'Not Found' : 'Method Not Allowed', { status, headers })
}

// AVK-FACE-V3-PRD-READY-02 (PR46): the branded 404 of the public-discovery scope. A fixed static document: no
// React, no script, no request data (path, host, query or token) is ever echoed. Inline styles only (the
// enforced CSPs allow 'unsafe-inline' styles); links go to four always-served pages.
export const PUBLIC_NOT_FOUND_HTML = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>Page not found — AvatarK</title>
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0f1115;color:#ece7dc;font:16px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif}main{max-width:36rem;padding:2rem}h1{font-size:1.75rem;line-height:1.25;margin:0 0 .75rem;font-weight:600}p{margin:0 0 1.25rem;color:#c9c3b6}ul{list-style:none;padding:0;margin:0;display:flex;flex-wrap:wrap;gap:.75rem}a{color:#0f1115;background:#e8c77d;padding:.55rem 1rem;border-radius:999px;text-decoration:none;font-weight:600;display:inline-block}a:focus-visible{outline:3px solid #fff;outline-offset:2px}.brand{letter-spacing:.12em;text-transform:uppercase;font-size:.8rem;color:#a9a294;margin-bottom:1.5rem}</style>
</head><body><main><p class="brand">AvatarK</p><h1>This page is not here</h1>
<p>The address may have changed, or the page may belong to an earlier version of AvatarK. You can continue from one of these places.</p>
<nav aria-label="Continue"><ul><li><a href="/">AvatarK home</a></li><li><a href="/discover">Discover</a></li><li><a href="/worlds">Living Worlds</a></li><li><a href="/ecosystem">Ecosystem</a></li></ul></nav>
</main></body></html>`

export function publicNotFoundResponse(): Response {
  const headers = new Headers({
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'private, no-store',
    'x-robots-tag': 'noindex, nofollow',
  })
  for (const h of SECURITY_HEADERS) headers.set(h.key, h.value)
  return new Response(PUBLIC_NOT_FOUND_HTML, { status: 404, headers })
}

/**
 * PRD-READY-02 (PR38): a legacy redirect to a FIXED internal path (from lib/release/legacyContinuity.ts).
 * Next.js requires an absolute Location in proxy responses (relative values throw ERR_INVALID_URL -> 500, found in
 * R4), so the target is resolved against the request's ORIGIN only: the request's path, query, fragment and any
 * token are never carried. The proxy has already admitted the Host (consumerServingRefusal, its first statement).
 */
export function legacyRedirectResponse(target: string, status: 307 | 308, requestUrl: string | URL): Response {
  if (!target.startsWith('/') || target.startsWith('//')) throw new Error('legacy redirect target must be an internal path')
  const location = new URL(target, new URL(requestUrl).origin).href
  const headers = new Headers({ location, 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex, nofollow' })
  for (const h of SECURITY_HEADERS) headers.set(h.key, h.value)
  return new Response(null, { status, headers })
}

/** L2 for Route Handlers: an excluded API returns 404 before any of its own logic runs. */
export function excludedInScope(institutional: boolean): Response | null {
  return institutional ? denialResponse(404) : null
}
