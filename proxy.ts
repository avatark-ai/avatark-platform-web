import { NextResponse, type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/proxy'
import { RELEASE_SCOPE, decideRequest, isInstitutionalScope, isPublicDiscoveryScope, servesFaceConsumer } from '@/lib/release/scope'
import { isConsumerCspPath } from '@/lib/release/consumerRoutes'
import { CONSUMER_CSP, INSTITUTIONAL_CSP_ENFORCED } from '@/lib/release/securityHeaders'
import { denialResponse, legacyRedirectResponse, publicNotFoundResponse } from '@/lib/release/denial'
import { legacyRedirectFor } from '@/lib/release/legacyContinuity'
import { canonicalLinkHeader } from '@/lib/release/publicDiscovery'
import { canonicalConsumerUrl } from '@/lib/face/queryPolicy'
import { consumerServingRefusal, isIndexablePublicDiscoveryHost, refusalResponse, runtimeServingEnv } from '@/lib/release/previewServing'

// AVK-FACE-V3-PRD-READY-02 (PR45): public-discovery representation headers on every served page -- noindex on every
// host except the apex (protected review, staging and next.avatark.ai stay out of indexes) and the HTTP canonical
// Link for indexable pages (keeps the V1-I HTML byte-identical).
function withPublicDiscoveryHeaders(res: NextResponse, request: NextRequest): NextResponse {
  if (!isIndexablePublicDiscoveryHost(request.headers.get('host'))) res.headers.set('X-Robots-Tag', 'noindex, nofollow')
  const link = canonicalLinkHeader(request.nextUrl.pathname)
  if (link) res.headers.set('Link', link)
  return res
}

// AVK-PROD-03A (C2/C3, L1): deny-by-default allowlist, evaluated first on every request.
// In the institutional scope an allowed request passes straight through: no Supabase session
// refresh, no auth cookie, no backend call. Excluded/unknown paths -> 404, other methods -> 405.
// The Supabase session refresh below is reachable only in a future, separately gated Scope II build.
export async function proxy(request: NextRequest) {
  // AVK-FACE-V2-C03-1B (OD-C03-1A-R): a consumer-v2 build never serves as Production -- 503 on any host outside
  // loopback / the Face Preview hosts, or in a Production runtime (promotion without rebuild, merged scope
  // commit). Always null, and so a no-op, in the institutional and platform scopes (lib/release/previewServing.ts).
  if (consumerServingRefusal(RELEASE_SCOPE, runtimeServingEnv(), [request.headers.get('host'), request.headers.get('x-forwarded-host')]) !== null) {
    return refusalResponse()
  }
  if (isInstitutionalScope()) {
    // AVK-FACE-V3-PRD-READY-02 (PR38/PR39): public-discovery only -- legacy avatark.ai paths redirect to FIXED internal
    // targets (never carrying the path, query or token) before the allowlist decision. GET/HEAD only.
    if (isPublicDiscoveryScope() && (request.method === 'GET' || request.method === 'HEAD')) {
      const legacy = legacyRedirectFor(request.nextUrl.pathname)
      if (legacy) return legacyRedirectResponse(legacy.target, legacy.status, request.nextUrl)
    }
    const decision = decideRequest(request.method, request.nextUrl.pathname)
    if (decision.kind === 'DENY') {
      // PR46: the public-discovery 404 is a branded static page; every other scope keeps the plain-text denial.
      return decision.status === 404 && isPublicDiscoveryScope() ? publicNotFoundResponse() : denialResponse(decision.status)
    }
    // AVK-FACE-V2-C02-9: Face consumer scopes only -- enforce the consumer CSP on Face pages. The institutional
    // scope (default) and every V1-I page keep exactly the existing report-only policy (outside public-discovery).
    if (servesFaceConsumer() && isConsumerCspPath(request.nextUrl.pathname)) {
      // AVK-FACE-V2-VP01-K: Face pages accept only their own query keys; anything else (identity-like
      // values included) is redirected to the canonical URL before any render (lib/face/queryPolicy.ts).
      const canonical = canonicalConsumerUrl(request.nextUrl.pathname, request.nextUrl.search, isConsumerCspPath, request.headers)
      if (canonical !== null) {
        const redirect = NextResponse.redirect(new URL(canonical, request.url), 307)
        redirect.headers.set('Cache-Control', 'no-store')
        return redirect
      }
      const res = NextResponse.next()
      res.headers.set('Content-Security-Policy', CONSUMER_CSP)
      return isPublicDiscoveryScope() ? withPublicDiscoveryHeaders(res, request) : res
    }
    if (isPublicDiscoveryScope()) {
      // PR44 (OD-PR-6): public-discovery enforces the V1-I policy on the institutional pages too.
      const res = NextResponse.next()
      res.headers.set('Content-Security-Policy', INSTITUTIONAL_CSP_ENFORCED)
      return withPublicDiscoveryHeaders(res, request)
    }
    return NextResponse.next()
  }
  return updateSession(request)
}

// Every request except built static assets (/_next/static) reaches the allowlist -- including
// /_next/image, public files and any extension, which the previous matcher skipped.
export const config = {
  matcher: ['/((?!_next/static/).*)'],
}
