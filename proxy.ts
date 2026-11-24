import { NextResponse, type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/proxy'
import { RELEASE_SCOPE, decideRequest, isConsumerV2Scope, isInstitutionalScope } from '@/lib/release/scope'
import { isConsumerCspPath } from '@/lib/release/consumerRoutes'
import { CONSUMER_CSP } from '@/lib/release/securityHeaders'
import { denialResponse } from '@/lib/release/denial'
import { canonicalConsumerUrl } from '@/lib/face/queryPolicy'
import { consumerServingRefusal, refusalResponse, runtimeServingEnv } from '@/lib/release/previewServing'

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
    const decision = decideRequest(request.method, request.nextUrl.pathname)
    if (decision.kind === 'DENY') return denialResponse(decision.status)
    // AVK-FACE-V2-C02-9: consumer-v2 only -- enforce the consumer CSP on Face V2 pages. The institutional
    // scope (default) and every V1-I page keep exactly the existing report-only policy.
    if (isConsumerV2Scope() && isConsumerCspPath(request.nextUrl.pathname)) {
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
      return res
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
