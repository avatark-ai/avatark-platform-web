// AVK-AUTH-SECURITY-CLOSURE-01: the proxy's session refresh, with Platform's
// cookie policy and the no-store rule, independent of `next/server` so it can be
// driven by a behavioural test with the real @supabase/ssr client.
//
// Follows the official @supabase/ssr pattern: refreshing the session on every
// request keeps a signed-in user signed in past token expiry.
import type { createServerClient as CreateServerClient } from '@supabase/ssr'
import { AUTH_COOKIE_CACHE_CONTROL, applyPlatformSessionCookiePolicy, secureCookiesFor } from './cookiePolicy.ts'

interface CookieJarRequest {
  cookies: { getAll(): { name: string; value: string }[]; set(name: string, value: string): unknown }
  headers: { get(name: string): string | null }
  nextUrl: { protocol: string }
}

interface CookieWritableResponse {
  cookies: { set(name: string, value: string, options?: object): unknown }
  headers: { set(name: string, value: string): void }
}

export interface SessionRefreshDeps<Req extends CookieJarRequest, Res extends CookieWritableResponse> {
  /** `() => NextResponse.next({ request })` in the app. */
  next: (request: Req) => Res
  createServerClient: typeof CreateServerClient
  supabaseUrl: string
  supabaseAnonKey: string
  /** Extra client options (tests inject `global.fetch`). */
  clientOptions?: Record<string, unknown>
}

export function requestIsSecure(request: CookieJarRequest): boolean {
  return secureCookiesFor(request.headers.get('x-forwarded-proto') ?? request.nextUrl.protocol)
}

export async function refreshSession<Req extends CookieJarRequest, Res extends CookieWritableResponse>(request: Req, deps: SessionRefreshDeps<Req, Res>): Promise<Res> {
  let response = deps.next(request)
  let wroteAuthCookie = false
  const secure = requestIsSecure(request)

  const supabase = deps.createServerClient(deps.supabaseUrl, deps.supabaseAnonKey, {
    ...(deps.clientOptions ?? {}),
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = deps.next(request)
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, applyPlatformSessionCookiePolicy(options, secure)))
        if (cookiesToSet.length > 0) wroteAuthCookie = true
      },
    },
  })

  // This call is what actually refreshes an expiring session -- do not
  // remove it even though its return value looks unused.
  await supabase.auth.getUser()

  // OD-01B-I3: a response that carries an auth Set-Cookie must never be stored
  // by a shared or private cache, including framework redirects (Next 16.3+
  // answers an RSC request with a missing/invalid `_rsc` with a 307 that keeps
  // the proxy's headers).
  if (wroteAuthCookie) response.headers.set('cache-control', AUTH_COOKIE_CACHE_CONTROL)
  return response
}
