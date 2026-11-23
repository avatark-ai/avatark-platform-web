import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join, relative } from 'node:path'
import { randomUUID } from 'node:crypto'
import {
  BROKER_INTEGRATION_ENABLED, REGISTERED_REDIRECT_URIS, brokerConfig, completeCallback, redeemCode, signInHref, startSignIn,
  type BrokerConfig, type RedeemResult, type SessionClient,
} from './broker.ts'
import { TX_COOKIE, inspectTransaction, newTransaction, sealTransaction, type FaceTransaction } from './transaction.ts'
import { faceReturnPath } from './returnPath.ts'
import { FIXTURE_IDENTITY_ENABLED, FixtureIdentityAdapter, selectIdentityAdapter, shellAccountFor } from './adapter.ts'
import { IDENTITY_ACCOUNT_ORIGIN, identityAccountLinks } from './account.ts'
import { handleCallback, handleStart, parseCookie } from './routes.ts'

// AVK-FACE-V2-C02-6: identity adapter + security tests (C01-H I-1..I-4).
const root = process.cwd()
const NOW = 1_800_000_000_000
const CFG: BrokerConfig = Object.freeze({
  faceOrigin: 'http://localhost:3002',
  identityOrigin: 'https://identity.example.test',
  tokenUrl: 'https://identity-token.example.test/broker/token',
  clientId: 'platform-local',
  clientSecret: 's'.repeat(40),
  redirectUri: 'http://localhost:3002/auth/broker/callback',
  txSecret: 't'.repeat(40),
})
const FULL_ENV = {
  FACE_ORIGIN: CFG.faceOrigin, FACE_IDENTITY_ORIGIN: CFG.identityOrigin, FACE_BROKER_TOKEN_URL: CFG.tokenUrl,
  FACE_BROKER_CLIENT_ID: CFG.clientId, FACE_BROKER_CLIENT_SECRET: CFG.clientSecret, FACE_BROKER_REDIRECT_URI: CFG.redirectUri,
  FACE_AUTH_TX_SECRET: CFG.txSecret,
}

function tx(over: Partial<FaceTransaction> = {}): { tx: FaceTransaction; cookie: string } {
  const t = { ...newTransaction('/worlds/living-forest/threshold', NOW), ...over }
  return { tx: t, cookie: sealTransaction(t, CFG.txSecret) }
}

// Deterministically different state of the same length. (Replacing the LAST base64url char of a 32-byte
// value is flaky: that char carries only 4 bits, so it equals the replacement 1 time in 16.)
function tamper(state: string): string {
  return (state[0] === 'A' ? 'B' : 'A') + state.slice(1)
}
function tamperLast(v: string): string {
  return v.slice(0, -1) + (v.endsWith('A') ? 'B' : 'A')
}

function deps(sub = 'user-1', userId = 'user-1') {
  const calls = { redeem: 0, verify: 0, signOut: 0 }
  const session: SessionClient = {
    async verifyOtp() { calls.verify++; return { data: { user: { id: userId } }, error: null } },
    async signOut() { calls.signOut++; return {} },
  }
  const redeem = async (): Promise<RedeemResult> => { calls.redeem++; return { ok: true, grant: { tokenHash: 'h'.repeat(40), type: 'magiclink', sub } } }
  return { calls, d: { redeem, session } }
}

const cb = (q: Record<string, string>) => new URL(`http://localhost:3002/auth/broker/callback?${new URLSearchParams(q)}`)

// ---------- I-1: no second authentication implementation ----------
test('I-1: Face code never signs in directly, never creates a browser Supabase client and has no password field', () => {
  const offenders: string[] = []
  const walk = (d: string) => {
    if (!existsSync(d)) return
    for (const n of readdirSync(d)) {
      const p = join(d, n)
      if (statSync(p).isDirectory()) walk(p)
      else if (/\.(tsx?)$/.test(n) && !n.endsWith('.test.ts')) {
        const s = readFileSync(p, 'utf8')
        if (/signInWithOtp|signInWithOAuth|signInWithPassword|signUp\(|createBrowserClient|@supabase\/supabase-js|@supabase\/ssr|type=["']password["']/.test(s)) offenders.push(relative(root, p))
      }
    }
  }
  for (const d of ['app/(consumer)', 'components/face', 'lib/face']) walk(join(root, d))
  walk(join(root, 'components/face/home'))
  assert.deepEqual(offenders, [])
})

test('I-1: the Platform sign-in routes stay excluded (no Face page re-exposes /auth/sign-in or /auth/callback)', () => {
  assert.ok(!existsSync(join(root, 'app/(consumer)/auth/sign-in')))
  assert.ok(!existsSync(join(root, 'app/(consumer)/auth/callback')))
})

// ---------- disabled integration boundary ----------
test('the broker boundary is closed by a code constant: even a complete env yields no config', () => {
  assert.equal(BROKER_INTEGRATION_ENABLED, false)
  assert.equal(brokerConfig(FULL_ENV), null)
  assert.deepEqual(brokerConfig(FULL_ENV, true), CFG)
})

test('start with the boundary closed answers 503 "not connected", sets no cookie, and contacts nothing', async () => {
  const res = handleStart(new Request('http://localhost:3002/auth/broker/start?next=%2Fworlds%2Fliving-forest%2Fthreshold'), null, NOW)
  assert.equal(res.status, 503)
  assert.equal(res.headers.get('set-cookie'), null)
  assert.equal(res.headers.get('cache-control'), 'private, no-store')
  const html = await res.text()
  assert.match(html, /not connected/)
  assert.match(html, /href="\/worlds\/living-forest\/threshold"/, 'intended destination preserved')
  const evil = await handleStart(new Request('http://localhost:3002/auth/broker/start?next=%22%3E%3Cscript%3Ealert(1)%3C%2Fscript%3E'), null, NOW).text()
  assert.ok(!evil.includes('<script>alert'), 'no reflected markup')
  assert.match(evil, /href="\/my-journey"/)
})

test('callback with the boundary closed redirects home and clears the transaction cookie', async () => {
  const res = await handleCallback(new Request(cb({ code: 'c'.repeat(32), state: 'x', iss: CFG.identityOrigin })), null, NOW)
  assert.equal(res.status, 303)
  assert.equal(res.headers.get('location'), '/')
  assert.match(res.headers.get('set-cookie') ?? '', new RegExp(`^${TX_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax$`))
})

test('config refuses unregistered redirect URIs, non-https origins and weak secrets', () => {
  assert.deepEqual([...REGISTERED_REDIRECT_URIS], ['http://localhost:3002/auth/broker/callback'])
  for (const [k, v] of Object.entries({
    FACE_BROKER_REDIRECT_URI: 'http://localhost:3002/auth/broker/callback/',
    FACE_IDENTITY_ORIGIN: 'http://identity.example.test',
    FACE_ORIGIN: 'https://evil.example.test',
    FACE_BROKER_CLIENT_SECRET: 'short',
    FACE_AUTH_TX_SECRET: 'short',
    FACE_BROKER_TOKEN_URL: 'javascript:alert(1)',
  })) assert.equal(brokerConfig({ ...FULL_ENV, [k]: v }, true), null, k)
})

// ---------- start (enabled, stub config) ----------
test('start (enabled) seals state+PKCE+next in an HttpOnly Secure host-only cookie and never sends `next` to Identity', () => {
  const res = handleStart(new Request('http://localhost:3002/auth/broker/start?next=%2Fdiscover', { headers: { host: 'localhost:3002', 'x-forwarded-proto': 'http' } }), CFG, NOW)
  assert.equal(res.status, 303)
  const loc = new URL(res.headers.get('location')!)
  assert.equal(loc.origin + loc.pathname, 'https://identity.example.test/broker/authorize')
  assert.deepEqual([...loc.searchParams.keys()].sort(), ['client_id', 'code_challenge', 'code_challenge_method', 'redirect_uri', 'state'])
  assert.equal(loc.searchParams.get('redirect_uri'), CFG.redirectUri)
  assert.equal(loc.searchParams.get('code_challenge_method'), 'S256')
  const setCookie = res.headers.get('set-cookie')!
  assert.match(setCookie, /^__Host-avk_face_tx=[^;]+; Path=\/; Max-Age=600; HttpOnly; Secure; SameSite=Lax$/)
  const opened = inspectTransaction(parseCookie(setCookie.split(';')[0], TX_COOKIE), CFG.txSecret, NOW)
  assert.equal(opened.status, 'ok')
  if (opened.status === 'ok') {
    assert.equal(opened.tx.returnTo, '/discover')
    assert.equal(opened.tx.state, loc.searchParams.get('state'))
  }
})

test('start on a non-canonical host first redirects to the configured Face origin', () => {
  const d = startSignIn(new URL('https://preview-abc.example.test/auth/broker/start?next=/watch'), 'https://preview-abc.example.test', CFG, NOW)
  assert.deepEqual(d, { kind: 'CANONICALIZE', location: 'http://localhost:3002/auth/broker/start?next=%2Fwatch' })
})

// ---------- I-2: callback rejection matrix ----------
test('I-2: absent, tampered, expired and foreign-product transactions are rejected before any network call', async () => {
  const { calls, d } = deps()
  const { tx: t, cookie } = tx()
  const q = { code: 'c'.repeat(32), state: t.state, iss: CFG.identityOrigin }
  for (const bad of [undefined, tamperLast(cookie), cookie.replace('.', '.x'), 'not-a-cookie']) {
    assert.equal((await completeCallback(cb(q), bad, CFG, d, NOW)).outcome, 'NO_TRANSACTION')
  }
  assert.equal((await completeCallback(cb(q), cookie, CFG, d, NOW + 11 * 60_000)).outcome, 'NO_TRANSACTION', 'expired')
  const foreign = sealTransaction(t, 'w'.repeat(40))
  assert.equal((await completeCallback(cb(q), foreign, CFG, d, NOW)).outcome, 'NO_TRANSACTION', 'other secret')
  assert.equal(calls.redeem, 0)
})

test('I-2: wrong / missing / duplicated iss and state are rejected before redeem, and the destination is not trusted', async () => {
  const { calls, d } = deps()
  const { tx: t, cookie } = tx()
  const cases: [Record<string, string> | URL, string][] = [
    [{ code: 'c'.repeat(32), state: t.state, iss: 'https://evil.example.test' }, 'ISS_MISMATCH'],
    [{ code: 'c'.repeat(32), state: t.state }, 'ISS_MISMATCH'],
    [{ code: 'c'.repeat(32), state: tamper(t.state), iss: CFG.identityOrigin }, 'STATE_MISMATCH'],
    [{ code: 'c'.repeat(32), iss: CFG.identityOrigin }, 'STATE_MISMATCH'],
    [new URL(`${cb({ code: 'c'.repeat(32), state: t.state, iss: CFG.identityOrigin })}&state=${t.state}`), 'STATE_MISMATCH'],
  ]
  assert.notEqual(tamper(t.state), t.state)
  for (const [q, outcome] of cases) {
    const r = await completeCallback(q instanceof URL ? q : cb(q), cookie, CFG, d, NOW)
    assert.equal(r.outcome, outcome)
    assert.equal(r.location, '/', 'untrusted -> home, never the sealed destination')
  }
  assert.equal(calls.redeem, 0)
})

test('I-2: cancel, provider error and malformed codes return to the sealed destination without redeeming', async () => {
  const { calls, d } = deps()
  const { tx: t, cookie } = tx()
  const base = { state: t.state, iss: CFG.identityOrigin }
  assert.equal((await completeCallback(cb({ ...base, error: 'access_denied' }), cookie, CFG, d, NOW)).outcome, 'CANCELLED')
  assert.equal((await completeCallback(cb({ ...base, error: 'server_error' }), cookie, CFG, d, NOW)).outcome, 'PROVIDER_ERROR')
  assert.equal((await completeCallback(cb({ ...base, error: 'x', code: 'c'.repeat(32) }), cookie, CFG, d, NOW)).outcome, 'BAD_REQUEST')
  for (const code of ['short', 'c'.repeat(600), 'has space aaaaaaaaaaaaaaaa', '<script>aaaaaaaaaaaaa']) {
    const r = await completeCallback(cb({ ...base, code }), cookie, CFG, d, NOW)
    assert.equal(r.outcome, 'BAD_REQUEST', code)
    assert.equal(r.location, '/worlds/living-forest/threshold')
  }
  assert.equal(calls.redeem, 0)
})

test('I-2: subject mismatch signs the new session out locally; a matching subject signs in and returns to the destination', async () => {
  const { tx: t, cookie } = tx()
  const q = { code: 'c'.repeat(32), state: t.state, iss: CFG.identityOrigin }
  const mismatch = deps('user-1', 'someone-else')
  const r1 = await completeCallback(cb(q), cookie, CFG, mismatch.d, NOW)
  assert.equal(r1.outcome, 'SUBJECT_MISMATCH')
  assert.equal(mismatch.calls.signOut, 1)
  const ok = deps()
  const r2 = await completeCallback(cb(q), cookie, CFG, ok.d, NOW)
  assert.deepEqual(r2, { outcome: 'SIGNED_IN', location: '/worlds/living-forest/threshold' })
  assert.equal(ok.calls.redeem, 1)
  const noSession = await completeCallback(cb(q), cookie, CFG, { redeem: ok.d.redeem, session: null }, NOW)
  assert.equal(noSession.outcome, 'NOT_CONFIGURED')
})

test('I-2: after authentication the visitor is NOT sent into WorldK; a tampered stored destination still collapses to a safe path', async () => {
  const { cookie } = tx({ returnTo: 'https://worldk.example.test/worlds/living-forest/enter' })
  const opened = inspectTransaction(cookie, CFG.txSecret, NOW)
  assert.equal(opened.status, 'invalid', 'returnTo must be a path')
  const { tx: t2, cookie: c2 } = tx({ returnTo: '/admin' })
  const r = await completeCallback(cb({ code: 'c'.repeat(32), state: t2.state, iss: CFG.identityOrigin }), c2, CFG, deps().d, NOW)
  assert.equal(r.location, '/my-journey')
})

test('redeem posts client_secret_basic server-to-server, never follows redirects, and rejects a wrong iss', async () => {
  let seen: { url: string; init: RequestInit } | null = null
  const ok = async (url: string | URL | Request, init?: RequestInit) => {
    seen = { url: String(url), init: init! }
    return new Response(JSON.stringify({ token_hash: 'h'.repeat(40), type: 'magiclink', sub: 'u1', iss: CFG.identityOrigin }), { status: 200 })
  }
  const r = await redeemCode(CFG, 'c'.repeat(32), 'v'.repeat(43), ok as typeof fetch)
  assert.deepEqual(r, { ok: true, grant: { tokenHash: 'h'.repeat(40), type: 'magiclink', sub: 'u1' } })
  assert.equal(seen!.url, CFG.tokenUrl)
  assert.equal(seen!.init.redirect, 'error')
  assert.match(String((seen!.init.headers as Record<string, string>).authorization), /^Basic /)
  const wrongIss = async () => new Response(JSON.stringify({ token_hash: 'h'.repeat(40), type: 'magiclink', sub: 'u1', iss: 'https://evil' }), { status: 200 })
  assert.deepEqual(await redeemCode(CFG, 'c'.repeat(32), 'v'.repeat(43), wrongIss as typeof fetch), { ok: false })
  const boom = async () => { throw new Error('network') }
  assert.deepEqual(await redeemCode(CFG, 'c'.repeat(32), 'v'.repeat(43), boom as typeof fetch), { ok: false })
})

// ---------- I-3: return-path allowlist ----------
test('I-3: only known Face destinations survive; everything else falls back', () => {
  for (const ok of ['/', '/worlds', '/worlds/living-sea', '/worlds/living-forest/threshold', '/watch', '/play', '/discover', '/my-journey']) assert.equal(faceReturnPath(ok), ok)
  assert.equal(faceReturnPath('/worlds?q=sea&interest=music&tier=featured&x=1'), '/worlds?q=sea&interest=music&tier=featured')
  for (const bad of [
    'https://evil.example', '//evil.example', '/\\evil', '\\\\evil', '/%2F%2Fevil', 'javascript:alert(1)', '/worlds/unknown',
    '/founder', '/admin', '/auth/broker/start', '/auth/sign-in', '/worlds/living-sea#x', '/my-journey?token=abc', '/discover?code=1',
    '/watch?state=x', '/worlds?email=a@b.c', '/worlds/living-sea/', '/WORLDS', `/worlds?q=${'a'.repeat(300)}`, '/my-journey\n', '', null,
  ]) assert.equal(faceReturnPath(bad as string | null), '/my-journey', String(bad))
  assert.equal(signInHref('/worlds/living-forest/threshold'), '/auth/broker/start?next=%2Fworlds%2Fliving-forest%2Fthreshold')
  assert.equal(signInHref('https://evil.example'), '/auth/broker/start?next=%2F')
})

// ---------- I-4: account link-out ----------
test('I-4: account links go only to the AvatarK Identity origin constant (Overview, Profile, Security, Privacy)', () => {
  assert.equal(new URL(IDENTITY_ACCOUNT_ORIGIN).protocol, 'https:')
  const links = identityAccountLinks()
  assert.deepEqual(links.map((l) => l.label), ['Overview', 'Profile', 'Security', 'Privacy'])
  for (const l of links) assert.equal(new URL(l.href).origin, IDENTITY_ACCOUNT_ORIGIN)
  const src = readFileSync(join(root, 'lib/face/identity/account.ts'), 'utf8')
  assert.ok(!/process\.env/.test(src), 'no env can redirect account links')
})

// ---------- fixture adapter gating ----------
test('fixture identity is off by default; even with a persona configured the broker adapter (closed) is used', async () => {
  assert.equal(FIXTURE_IDENTITY_ENABLED, false)
  const a = selectIdentityAdapter({ FACE_FIXTURE_PERSONA: 'returning' })
  assert.equal(a.kind, 'broker')
  assert.deepEqual(await a.getPrincipal(), { state: 'anonymous' })
  assert.deepEqual(await shellAccountFor(a), { state: 'anonymous', signInBase: null })
})

test('fixture identity: only a valid server-side persona, never on a hosted Vercel environment', async () => {
  assert.equal(selectIdentityAdapter({ FACE_FIXTURE_PERSONA: 'returning' }, { fixtureEnabled: true }).kind, 'fixture')
  assert.equal(selectIdentityAdapter({ FACE_FIXTURE_PERSONA: 'admin' }, { fixtureEnabled: true }).kind, 'broker')
  assert.equal(selectIdentityAdapter({ FACE_FIXTURE_PERSONA: 'returning', VERCEL: '1' }, { fixtureEnabled: true }).kind, 'broker')
  assert.equal(selectIdentityAdapter({ FACE_FIXTURE_PERSONA: 'returning', VERCEL_ENV: 'preview' }, { fixtureEnabled: true }).kind, 'broker')
  assert.deepEqual(await new FixtureIdentityAdapter('expired').getPrincipal(), { state: 'expired' })
  const returning = await shellAccountFor(new FixtureIdentityAdapter('returning'))
  assert.equal(returning.state, 'authenticated')
  if (returning.state === 'authenticated') assert.equal(returning.accountLinks.length, 4)
  assert.deepEqual(await shellAccountFor(new FixtureIdentityAdapter('expired')), { state: 'expired', signInBase: '/auth/broker/start' })
  const src = readFileSync(join(root, 'lib/face/identity/adapter.ts'), 'utf8')
  assert.ok(!/searchParams|headers\(|cookies\(/.test(src), 'persona never comes from the request')
})

test('transaction ids are unguessable and the correlation id is a UUID', () => {
  const a = newTransaction('/', NOW)
  const b = newTransaction('/', NOW)
  assert.notEqual(a.state, b.state)
  assert.match(a.state, /^[A-Za-z0-9_-]{43}$/)
  assert.match(a.correlationId, /^[0-9a-f-]{36}$/)
  assert.ok(randomUUID())
})
