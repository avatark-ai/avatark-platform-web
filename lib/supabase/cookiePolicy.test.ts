// AVK-AUTH-SECURITY-CLOSURE-01: Platform auth-cookie policy and no-store rule.
// Unit tests for the pure policy plus BEHAVIOURAL tests: the real @supabase/ssr
// server client (proxy refresh path) and browser client, against a mock GoTrue,
// with the real NextRequest/NextResponse. No network, no credentials.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServerClient, createBrowserClient } from '@supabase/ssr'
import { NextRequest, NextResponse } from 'next/server.js'
import { applyPlatformSessionCookiePolicy, cappedMaxAge, secureCookiesFor, MAX_SESSION_COOKIE_AGE_SECONDS, AUTH_COOKIE_CACHE_CONTROL } from './cookiePolicy.ts'
import { browserCookieAssignment, cappedBrowserCookieMethods, parseDocumentCookie } from './browserCookies.ts'
import { refreshSession } from './sessionRefresh.ts'

const DAY = 24 * 60 * 60
const NOW = Date.UTC(2026, 10, 20, 12, 0, 0)

test('policy: 400-day request is capped to 30 days; attributes enforced; Domain removed; HttpOnly not forced', () => {
  const out = applyPlatformSessionCookiePolicy({ maxAge: 400 * DAY, domain: '.avatark.ai', path: '/x', sameSite: 'none', httpOnly: false }, true, NOW)
  assert.equal(out.maxAge, 30 * DAY)
  assert.equal(out.domain, undefined)
  assert.equal(out.path, '/')
  assert.equal(out.sameSite, 'lax')
  assert.equal(out.secure, true)
  assert.equal(out.httpOnly, false)
})

test('policy: shorter lifetime kept; expires replaced by capped Max-Age; removals stay removals', () => {
  assert.equal(applyPlatformSessionCookiePolicy({ maxAge: 600 }, false, NOW).maxAge, 600)
  const exp = applyPlatformSessionCookiePolicy({ expires: new Date(NOW + 365 * DAY * 1000) }, false, NOW)
  assert.equal(exp.maxAge, 30 * DAY)
  assert.equal(exp.expires, undefined)
  assert.equal(applyPlatformSessionCookiePolicy({ maxAge: 0 }, true, NOW).maxAge, 0)
  const past = applyPlatformSessionCookiePolicy({ expires: new Date(0) }, true, NOW)
  assert.equal(past.maxAge, undefined)
  assert.equal(past.expires?.getTime(), 0)
  assert.equal(cappedMaxAge({}, NOW), MAX_SESSION_COOKIE_AGE_SECONDS)
})

test('secureCookiesFor: https (any form) or any Vercel runtime', () => {
  assert.equal(secureCookiesFor('https', {}), true)
  assert.equal(secureCookiesFor('https:', {}), true)
  assert.equal(secureCookiesFor('https,http', {}), true)
  assert.equal(secureCookiesFor('http:', {}), false)
  assert.equal(secureCookiesFor(null, {}), false)
  assert.equal(secureCookiesFor('http', { VERCEL: '1' }), true)
})

test('browser: assignment capped, Lax, Path=/, no Domain, Secure only on https; removal is Max-Age=0', () => {
  const a = browserCookieAssignment({ name: 'sb-x-auth-token', value: 'v;1', options: { maxAge: 400 * DAY, domain: '.evil.example' } }, true, NOW)
  assert.equal(a, `sb-x-auth-token=${encodeURIComponent('v;1')}; Path=/; Max-Age=${30 * DAY}; SameSite=Lax; Secure`)
  assert.equal(browserCookieAssignment({ name: 'n', value: 'v', options: { maxAge: 0 } }, false, NOW), 'n=v; Path=/; Max-Age=0; SameSite=Lax')
  assert.equal(browserCookieAssignment({ name: 'bad name', value: 'v' }, true, NOW), null)
  assert.deepEqual(parseDocumentCookie('a=1; b=%3B'), [{ name: 'a', value: '1' }, { name: 'b', value: ';' }])
})

test('browser: cookie methods are inert without a document (server render)', () => {
  const m = cappedBrowserCookieMethods()
  assert.deepEqual(m.getAll(), [])
  assert.doesNotThrow(() => m.setAll([{ name: 'a', value: 'b' }]))
})

// ---- behavioural: real @supabase/ssr against a mock GoTrue --------------------
const SUPABASE_URL = 'http://127.0.0.1:59998'
const AUTH_COOKIE = 'sb-127-auth-token'
const b64u = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url')
const fakeJwt = (claims: Record<string, unknown>) => `${b64u({ alg: 'HS256', typ: 'JWT' })}.${b64u(claims)}.${Buffer.from('test-unsigned').toString('base64url')}`
const USER = { id: '00000000-0000-4000-8000-0000000000c1', aud: 'authenticated', role: 'authenticated', email: 'closure@example.invalid', app_metadata: { provider: 'email' }, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' }
const nowS = () => Math.floor(Date.now() / 1000)

function expiredSessionCookie(): string {
  const old = { access_token: fakeJwt({ sub: USER.id, exp: nowS() - 600, role: 'authenticated', aud: 'authenticated', session_id: 'old' }), token_type: 'bearer', expires_in: 3600, expires_at: nowS() - 600, refresh_token: 'rt-old-test', user: USER }
  return `base64-${b64u(old)}`
}

function mockGoTrue() {
  const calls: string[] = []
  const fetchImpl = async (input: string | URL | Request) => {
    const u = new URL(typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url)
    calls.push(`${u.pathname}?${u.searchParams.get('grant_type') ?? ''}`)
    if (u.pathname === '/auth/v1/token') {
      const access = fakeJwt({ sub: USER.id, exp: nowS() + 3600, role: 'authenticated', aud: 'authenticated', session_id: 'new' })
      return new Response(JSON.stringify({ access_token: access, token_type: 'bearer', expires_in: 3600, expires_at: nowS() + 3600, refresh_token: 'rt-new-test', user: USER }), { status: 200, headers: { 'content-type': 'application/json' } })
    }
    if (u.pathname === '/auth/v1/user') return new Response(JSON.stringify(USER), { status: 200, headers: { 'content-type': 'application/json' } })
    return new Response('{}', { status: 404 })
  }
  return { calls, fetchImpl }
}

function parseSetCookie(sc: string) {
  return {
    name: sc.split('=', 1)[0],
    maxAge: Number((/max-age=(\d+)/i.exec(sc) ?? [])[1]),
    httpOnly: /;\s*httponly/i.test(sc),
    secure: /;\s*secure/i.test(sc),
    sameSite: ((/samesite=(\w+)/i.exec(sc) ?? [])[1] ?? '').toLowerCase(),
    path: (/;\s*path=([^;]+)/i.exec(sc) ?? [])[1],
    domain: /;\s*domain=/i.test(sc),
  }
}

async function runProxyRefresh(url: string, headers: Record<string, string>) {
  const gotrue = mockGoTrue()
  const request = new NextRequest(url, { headers })
  const response = await refreshSession(request, {
    next: (req) => NextResponse.next({ request: req }),
    createServerClient,
    supabaseUrl: SUPABASE_URL,
    supabaseAnonKey: 'test-anon-key-not-a-secret',
    clientOptions: { global: { fetch: gotrue.fetchImpl } },
  })
  return { response, calls: gotrue.calls }
}

test('BEHAVIOURAL proxy refresh (https): @supabase/ssr requests 400 d; Platform writes 30 d, Secure, Lax, Path=/, host-only, and the response is private, no-store', async () => {
  const { response, calls } = await runProxyRefresh('https://platform.example.test/account', { cookie: `${AUTH_COOKIE}=${expiredSessionCookie()}` })
  assert.ok(calls.includes('/auth/v1/token?refresh_token'), `refresh grant expected, got ${calls.join(',')}`)
  const writes = response.headers.getSetCookie().filter((s) => s.startsWith('sb-127-auth-token')).map(parseSetCookie)
  assert.ok(writes.length > 0, 'session cookie written')
  for (const w of writes) {
    assert.equal(w.maxAge, 30 * DAY)
    assert.equal(w.secure, true)
    assert.equal(w.sameSite, 'lax')
    assert.equal(w.path, '/')
    assert.equal(w.domain, false)
    assert.equal(w.httpOnly, false, 'deliberately not HttpOnly (browser client reads it; residual R-P1)')
  }
  assert.equal(response.headers.get('cache-control'), AUTH_COOKIE_CACHE_CONTROL)
})

test('BEHAVIOURAL proxy refresh (http loopback): same cap, not Secure; x-forwarded-proto https makes it Secure', async () => {
  const plain = await runProxyRefresh('http://127.0.0.1:3000/', { cookie: `${AUTH_COOKIE}=${expiredSessionCookie()}` })
  const w1 = plain.response.headers.getSetCookie().filter((s) => s.startsWith('sb-127-auth-token')).map(parseSetCookie)
  assert.ok(w1.length > 0 && w1.every((w) => w.maxAge === 30 * DAY && !w.secure))
  const fwd = await runProxyRefresh('http://127.0.0.1:3000/', { cookie: `${AUTH_COOKIE}=${expiredSessionCookie()}`, 'x-forwarded-proto': 'https' })
  assert.ok(fwd.response.headers.getSetCookie().filter((s) => s.startsWith('sb-127-auth-token')).every((s) => parseSetCookie(s).secure))
})

test('BEHAVIOURAL proxy: no session -> no auth cookie written and Cache-Control left to the route', async () => {
  const { response, calls } = await runProxyRefresh('https://platform.example.test/', {})
  assert.equal(calls.filter((c) => c.startsWith('/auth/v1/token')).length, 0)
  assert.equal(response.headers.getSetCookie().filter((s) => s.startsWith('sb-')).length, 0)
  assert.equal(response.headers.get('cache-control'), null)
})

test('BEHAVIOURAL browser client: real createBrowserClient setSession writes <= 30 d, Lax, Secure on https, no Domain', async () => {
  const gotrue = mockGoTrue()
  const jar = new Map<string, string>()
  const assignments: string[] = []
  const doc = {
    get cookie() {
      return [...jar].map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('; ')
    },
    set cookie(assignment: string) {
      assignments.push(assignment)
      const [pair] = assignment.split(';')
      const i = pair.indexOf('=')
      const name = pair.slice(0, i)
      if (/max-age=0\b/i.test(assignment)) jar.delete(name)
      else jar.set(name, decodeURIComponent(pair.slice(i + 1)))
    },
  }
  const client = createBrowserClient(SUPABASE_URL, 'test-anon-key-not-a-secret', {
    cookies: cappedBrowserCookieMethods(doc, 'https:'),
    isSingleton: false,
    global: { fetch: gotrue.fetchImpl },
    auth: { autoRefreshToken: false, detectSessionInUrl: false },
  })
  const access = fakeJwt({ sub: USER.id, exp: nowS() + 3600, role: 'authenticated', aud: 'authenticated', session_id: 'b' })
  const { error } = await client.auth.setSession({ access_token: access, refresh_token: 'rt-browser-test' })
  assert.equal(error, null)
  const writes = assignments.filter((a) => a.startsWith('sb-127-auth-token') && !/max-age=0\b/i.test(a))
  assert.ok(writes.length > 0, 'browser client wrote the session')
  for (const a of writes) {
    assert.match(a, new RegExp(`Max-Age=${30 * DAY}(;|$)`))
    assert.match(a, /SameSite=Lax/)
    assert.match(a, /; Secure$/)
    assert.doesNotMatch(a, /domain=/i)
  }
})
