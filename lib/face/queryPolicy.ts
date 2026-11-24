// AVK-FACE-V2-VP01-K: query-string allowlist for Face V2 consumer pages. Pure; node --test safe.
//
// Finding (VP01-J K-REF): Next.js serialises the request URL, including every query parameter, into the
// page's RSC payload. Values are JSON-escaped, so there is no XSS, but an identity-like value someone put
// in a link (`?email=…&token=…`) was echoed back in the HTML and stayed in the address bar and history.
//
// Policy: a Face consumer page accepts only the query keys it actually uses, with valid values, in one
// canonical form. Any other document request is redirected (307, same origin) to its canonical URL
// BEFORE any render, so foreign parameters never reach a page, a payload or a link.
//   /worlds        q, interest, tier   (bounded and re-serialised by the directory's own parser)
//   /go/<slug>     src (allowlisted), c (campaign, /^[a-z0-9-]{1,32}$/)
//   other pages    none
// Not applied to: /auth/* (the broker routes validate their own parameters), RSC or prefetch requests
// (`_rsc`, `RSC`, `Next-Router-Prefetch`; client navigations only ever use canonical Face hrefs), and
// anything outside the consumer-v2 Face pages. The institutional scope never calls this.
import { directoryHref, parseDirectoryQuery } from './registry/view.ts'
import { REFERRAL_SOURCES } from './referral.ts'

const CAMPAIGN = /^[a-z0-9-]{1,32}$/

function canonicalSearch(pathname: string, params: URLSearchParams): string {
  if (pathname === '/worlds') {
    const one = (k: string) => (params.getAll(k).length === 1 ? params.get(k)! : undefined)
    const href = directoryHref(parseDirectoryQuery({ q: one('q'), interest: one('interest'), tier: one('tier') }))
    return href.slice('/worlds'.length)
  }
  if (pathname.startsWith('/go/')) {
    const out = new URLSearchParams()
    const src = params.getAll('src')
    if (src.length === 1 && Object.prototype.hasOwnProperty.call(REFERRAL_SOURCES, src[0])) out.set('src', src[0])
    const c = params.getAll('c')
    if (c.length === 1 && CAMPAIGN.test(c[0])) out.set('c', c[0])
    const s = out.toString()
    return s ? `?${s}` : ''
  }
  return ''
}

/**
 * Returns the canonical same-origin URL (path + query) when the request's query is not canonical for a
 * Face consumer page, or null when no redirect is needed. `isFacePage` is supplied by the caller (the
 * proxy passes isConsumerCspPath) so this module stays free of the release inventory.
 */
export function canonicalConsumerUrl(
  pathname: string,
  search: string,
  isFacePage: (pathname: string) => boolean,
  headers?: { get(name: string): string | null },
): string | null {
  if (!isFacePage(pathname) || pathname.startsWith('/auth/')) return null
  if (headers && (headers.get('rsc') !== null || headers.get('next-router-prefetch') !== null)) return null
  const params = new URLSearchParams(search)
  if (params.has('_rsc')) return null
  const canonical = canonicalSearch(pathname, params)
  const current = search === '?' ? '' : search
  return current === canonical ? null : pathname + canonical
}
