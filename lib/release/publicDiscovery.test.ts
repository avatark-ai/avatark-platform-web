import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import {
  INSTITUTIONAL_URLS, PUBLIC_DISCOVERY_RESOURCE_PATHS, decideRequest, isConsumerV2Scope, isInstitutionalScope,
  isPublicDiscoveryScope, servesFaceConsumer, type ReleaseScope,
} from './scope.ts'
import { CONSUMER_URLS, PUBLIC_DISCOVERY_EXCLUDED_URLS, PUBLIC_DISCOVERY_URLS, isConsumerCspPath } from './consumerRoutes.ts'
import { EXCLUDED_ROUTE_LIST } from './routeInventory.ts'
import {
  FACE_PREVIEW_BRANCH, PUBLIC_DISCOVERY_HOSTS, PUBLIC_DISCOVERY_MUST_BE_OFF, PUBLIC_DISCOVERY_MUST_BE_UNSET,
  PUBLIC_DISCOVERY_PREVIEW_BRANCH, PUBLIC_DISCOVERY_PRODUCTION_BRANCH, consumerBuildRefusal, consumerServingRefusal,
  isAllowedPublicDiscoveryHost, isIndexablePublicDiscoveryHost, isVerifiedOwnDeploymentHost, PUBLIC_DISCOVERY_DEPLOYMENT_HOST,
  runtimeServingEnv,
} from './previewServing.ts'
import { LEGACY_NOT_REDIRECTED, LEGACY_REDIRECTS, legacyRedirectFor } from './legacyContinuity.ts'
import { PUBLIC_NOT_FOUND_HTML, legacyRedirectResponse, publicNotFoundResponse } from './denial.ts'
import { PUBLIC_CANONICAL_ORIGIN, PUBLIC_DISCOVERY_INDEXABLE_PATHS, canonicalLinkHeader, withFaceOpenGraph } from './publicDiscovery.ts'
import { SECURITY_HEADERS, INSTITUTIONAL_CSP_ENFORCED, CSP_REPORT_ONLY } from './securityHeaders.ts'
import { WORLD_SLUGS } from '../face/registry/catalogue.ts'

// AVK-FACE-V3-PRD-READY-02 (PR29-PR36, PR38-PR39, PR45-PR46): the governed public-discovery release contract.
// Acceptance criteria AC-* and negative paths NP-* refer to 02-PRODUCTION-DISCOVERY-ADMISSION-SPECIFICATION.md.
const PD: ReleaseScope = 'public-discovery'
const CV2: ReleaseScope = 'consumer-v2'
const ALLOW = { kind: 'ALLOW' }
const NF = { kind: 'DENY', status: 404 }
const NA = { kind: 'DENY', status: 405 }
const concrete = (p: string) => p.replace(/\[[^\]]+\]/g, 'sample-1')
const root = process.cwd()

test('scope predicates: public-discovery is institutional-safe, serves the Face consumer pages, and is not consumer-v2', () => {
  assert.equal(isInstitutionalScope(PD), true)
  assert.equal(servesFaceConsumer(PD), true)
  assert.equal(isPublicDiscoveryScope(PD), true)
  assert.equal(isConsumerV2Scope(PD), false, 'broker routes stay protected-preview-only')
  assert.equal(servesFaceConsumer(CV2), true)
  assert.equal(isPublicDiscoveryScope(CV2), false)
  for (const s of ['institutional', 'platform'] as const) {
    assert.equal(servesFaceConsumer(s), false, s)
    assert.equal(isPublicDiscoveryScope(s), false, s)
  }
})

test('AC-3: public-discovery serves the 25 V1-I URLs, the discovery URLs and its resources for GET/HEAD only', () => {
  assert.equal(INSTITUTIONAL_URLS.length, 25)
  for (const u of [...INSTITUTIONAL_URLS, ...PUBLIC_DISCOVERY_URLS, ...PUBLIC_DISCOVERY_RESOURCE_PATHS, '/robots.txt', '/favicon.ico']) {
    for (const m of ['GET', 'HEAD']) assert.deepEqual(decideRequest(m, u, PD), ALLOW, `${m} ${u}`)
    for (const m of ['POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH']) assert.deepEqual(decideRequest(m, u, PD), NA, `${m} ${u}`)
  }
})

test('NP-5: the Identity broker routes are NOT part of public-discovery (L1 404), but stay served in consumer-v2', () => {
  assert.deepEqual([...PUBLIC_DISCOVERY_EXCLUDED_URLS].sort(), ['/auth/broker/callback', '/auth/broker/start'])
  for (const u of PUBLIC_DISCOVERY_EXCLUDED_URLS) {
    assert.ok(CONSUMER_URLS.includes(u))
    assert.ok(!PUBLIC_DISCOVERY_URLS.includes(u))
    for (const m of ['GET', 'HEAD', 'POST']) assert.deepEqual(decideRequest(m, u, PD), NF, `${m} ${u}`)
    assert.deepEqual(decideRequest('GET', u, CV2), ALLOW)
  }
  assert.equal(PUBLIC_DISCOVERY_URLS.length, CONSUMER_URLS.length - 2)
})

test('NP-5 (L2): the broker Route Handlers guard with blockNonBrokerScope (consumer-v2 only)', () => {
  const guards = readFileSync(join(root, 'lib/release/guards.ts'), 'utf8')
  assert.match(guards, /export function blockNonBrokerScope\(\): Response \| null \{\n  return isConsumerV2Scope\(\) \? null : denialResponse\(404\)\n\}/)
  for (const r of ['start', 'callback']) {
    const src = readFileSync(join(root, `app/(consumer)/auth/broker/${r}/route.ts`), 'utf8')
    assert.match(src, /const blocked = blockNonBrokerScope\(\)\n  if \(blocked\) return blocked/)
  }
})

test('AC-3: the 59 excluded routes, unknown paths and normalisation variants are 404 in public-discovery', () => {
  assert.equal(EXCLUDED_ROUTE_LIST.length, 59)
  for (const r of EXCLUDED_ROUTE_LIST) for (const m of ['GET', 'HEAD', 'POST']) assert.deepEqual(decideRequest(m, concrete(r), PD), NF, `${m} ${r}`)
  for (const p of ['/x', '/worlds/', '/WORLDS', '/worlds/unknown', '/%77orlds', '//worlds', '/go', '/go/unknown', '/entry/', '/sitemap.xml/', '/SITEMAP.XML', '/my-journey/', '/privacy', '/terms', '/contact', ''])
    assert.deepEqual(decideRequest('GET', p, PD), NF, JSON.stringify(p))
})

test('NP-6: institutional and consumer-v2 are unchanged -- /sitemap.xml and /entry are not institutional URLs; sitemap is public-discovery only', () => {
  for (const p of ['/sitemap.xml', '/entry']) assert.deepEqual(decideRequest('GET', p, 'institutional'), NF, p)
  assert.deepEqual(decideRequest('GET', '/sitemap.xml', CV2), NF)
  assert.deepEqual(decideRequest('GET', '/entry', CV2), ALLOW, '/entry is a consumer route (holding page)')
  assert.equal(isConsumerCspPath('/entry'), true)
})

// --- Runtime admission (consumerServingRefusal, the proxy's first statement) ---
const PROD = { VERCEL: '1', VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: PUBLIC_DISCOVERY_PRODUCTION_BRANCH }
const PREV = { VERCEL: '1', VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: PUBLIC_DISCOVERY_PREVIEW_BRANCH }

test('AC-5: public-discovery serves Production on the three custom domains and this project\'s hosts', () => {
  for (const h of [...PUBLIC_DISCOVERY_HOSTS, 'AVATARK.AI', 'avatark-platform-web.vercel.app', 'avatark-platform-web-avatark.vercel.app', 'avatark-platform-web-abc123xyz-avatark.vercel.app'])
    assert.equal(consumerServingRefusal(PD, PROD, [h]), null, h)
  assert.equal(consumerServingRefusal(PD, PREV, ['avatark-platform-web-git-release-avatark-face-v3-r1-avatark.vercel.app']), null)
  assert.equal(consumerServingRefusal(PD, {}, ['127.0.0.1:3650']), null, 'local certification')
  assert.equal(consumerServingRefusal(PD, PROD, ['avatark.ai', 'avatark.ai']), null, 'Host + X-Forwarded-Host')
})

test('NP-3: public-discovery runtime refuses unknown hosts, wrong branches and unsupported/malformed environments', () => {
  for (const h of ['evil.example', 'avatark.ai.evil.example', 'evil-avatark.ai', 'xavatark.ai', 'canon.avatark.ai', 'avatark-web.vercel.app', 'worldk.ai', ' ', 'a'.repeat(260)])
    assert.equal(consumerServingRefusal(PD, PROD, [h]), 'host-not-allowed', JSON.stringify(h))
  assert.equal(consumerServingRefusal(PD, PROD, []), 'host-not-allowed', 'no host at all')
  assert.equal(consumerServingRefusal(PD, PROD, ['avatark.ai', 'evil.example']), 'host-not-allowed', 'every given host must be allowed')
  assert.equal(consumerServingRefusal(PD, { ...PROD, VERCEL_GIT_COMMIT_REF: FACE_PREVIEW_BRANCH }, ['avatark.ai']), 'vercel-wrong-branch')
  assert.equal(consumerServingRefusal(PD, { ...PREV, VERCEL_GIT_COMMIT_REF: 'main' }, ['avatark.ai']), 'vercel-wrong-branch')
  assert.equal(consumerServingRefusal(PD, { VERCEL: '1', VERCEL_ENV: 'development' }, ['avatark.ai']), 'vercel-unsupported-runtime')
  assert.equal(consumerServingRefusal(PD, { VERCEL: '1' }, ['avatark.ai']), 'vercel-unsupported-runtime')
  assert.equal(consumerServingRefusal(PD, { ...PREV, VERCEL_TARGET_ENV: 'production' }, ['avatark.ai']), 'vercel-unsupported-runtime')
  assert.equal(consumerServingRefusal(PD, { VERCEL_ENV: 'production' }, ['avatark.ai']), 'malformed-runtime')
  assert.equal(consumerServingRefusal(PD, { VERCEL_TARGET_ENV: 'preview' }, ['127.0.0.1']), 'malformed-runtime')
})

test('NP-1: consumer-v2 keeps every protected-preview refusal (Production runtime, production hosts)', () => {
  assert.equal(consumerServingRefusal(CV2, PROD, ['avatark.ai']), 'production-runtime')
  assert.equal(consumerServingRefusal(CV2, {}, ['avatark.ai']), 'host-not-allowed')
  assert.equal(consumerServingRefusal(CV2, {}, ['next.avatark.ai']), 'host-not-allowed')
  assert.equal(consumerServingRefusal('institutional', PROD, ['anything']), null)
})

test('indexing: only the apex is indexable; every other admitted host is served noindex', () => {
  assert.equal(isIndexablePublicDiscoveryHost('avatark.ai'), true)
  assert.equal(isIndexablePublicDiscoveryHost('Avatark.AI'), true)
  for (const h of ['www.avatark.ai', 'next.avatark.ai', 'avatark-platform-web.vercel.app', '127.0.0.1:3650', '', null]) assert.equal(isIndexablePublicDiscoveryHost(h), false, String(h))
  for (const h of PUBLIC_DISCOVERY_HOSTS) assert.equal(isAllowedPublicDiscoveryHost(h), true, h)
})

// --- AVK-FACE-V3-HOSTED-PREVIEW-02 (HP-F1): verified own-deployment host. AC-H*/NP-H* refer to
// _claude_reports/AVK-FACE-V3-HOSTED-PREVIEW-02/01-HP01-HP04-REPRODUCTION-DESIGN-ACCEPTANCE.md (fixed before implementation).
const OWN = 'avatark-platform-p7fi69pjr-avatark.vercel.app' // the real generated hostname of dpl_Foj4YD9w (HP02)
const PREV_OWN = { ...PREV, VERCEL_URL: OWN }
const PROD_OWN = { ...PROD, VERCEL_URL: OWN }
const R1_ALIAS = 'avatark-platform-web-git-release-avatark-face-v3-r1-avatark.vercel.app'
const PREVIEW_CV2 = { VERCEL: '1', VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: FACE_PREVIEW_BRANCH }

test('AC-H1/AC-H2: the deployment answers on its own Vercel-generated (truncated-name) URL in Preview and Production', () => {
  assert.equal(consumerServingRefusal(PD, PREV_OWN, [OWN]), null)
  assert.equal(consumerServingRefusal(PD, PROD_OWN, [OWN]), null)
  assert.equal(consumerServingRefusal(PD, PREV_OWN, [OWN, OWN]), null, 'Host + identical X-Forwarded-Host')
  assert.equal(consumerServingRefusal(PD, PREV_OWN, ['AVATARK-PLATFORM-P7FI69PJR-AVATARK.VERCEL.APP']), null, 'case-insensitive like every host')
  assert.equal(isVerifiedOwnDeploymentHost(OWN, PREV_OWN), true)
})

test('AC-H3: branch alias, custom domains and loopback decisions are unchanged by VERCEL_URL', () => {
  for (const env of [PREV, PREV_OWN]) assert.equal(consumerServingRefusal(PD, env, [R1_ALIAS]), null)
  for (const env of [PROD, PROD_OWN]) for (const h of PUBLIC_DISCOVERY_HOSTS) assert.equal(consumerServingRefusal(PD, env, [h]), null, h)
  assert.equal(consumerServingRefusal(PD, {}, ['127.0.0.1:3650']), null)
  assert.equal(isAllowedPublicDiscoveryHost(OWN), false, 'never a free-standing allowlist entry')
})

test('NP-H1/NP-H4: without a platform VERCEL_URL (or with VERCEL != 1) the generated host is refused', () => {
  assert.equal(consumerServingRefusal(PD, PREV, [OWN]), 'host-not-allowed', 'VERCEL_URL unset')
  assert.equal(consumerServingRefusal(PD, PROD, [OWN]), 'host-not-allowed')
  assert.equal(isVerifiedOwnDeploymentHost(OWN, { VERCEL_URL: OWN }), false, 'VERCEL unset')
  assert.equal(isVerifiedOwnDeploymentHost(OWN, { VERCEL: 'true', VERCEL_URL: OWN }), false, 'VERCEL must be exactly 1')
  assert.equal(consumerServingRefusal(PD, { VERCEL_URL: OWN }, [OWN]), 'host-not-allowed', 'local run with a stray VERCEL_URL')
  assert.equal(consumerServingRefusal(PD, { VERCEL_ENV: 'preview', VERCEL_URL: OWN }, [OWN]), 'malformed-runtime')
})

test('NP-H2: another deployment of the same project is refused (identity is exact, not a pattern)', () => {
  for (const other of ['avatark-platform-9orug29iv-avatark.vercel.app', 'avatark-platform-kw8r37zqt-avatark.vercel.app', 'avatark-platform-p7fi69pjs-avatark.vercel.app'])
    assert.equal(consumerServingRefusal(PD, PREV_OWN, [other]), 'host-not-allowed', other)
})

test('NP-H3: a VERCEL_URL outside the narrow project/team form never admits anything', () => {
  for (const bad of ['evil.example', 'avatark-platform-p7fi69pjr-evil.vercel.app', 'x.avatark-platform-p7fi69pjr-avatark.vercel.app',
    'avatark-platform-p7fi69pj-avatark.vercel.app', 'avatark-platform-p7fi69pjrr-avatark.vercel.app', 'avatark-platform-p7fi_9pjr-avatark.vercel.app',
    'avatark-platform-p7fi69pjr-avatark.vercel.app.evil.example', 'avatark-platform-p7fi69pjr-avatark.vercel.app:443', 'other-project-p7fi69pjr-avatark.vercel.app', '']) {
    assert.equal(PUBLIC_DISCOVERY_DEPLOYMENT_HOST.test(bad), false, bad)
    assert.equal(consumerServingRefusal(PD, { ...PREV, VERCEL_URL: bad }, [bad]), 'host-not-allowed', `VERCEL_URL=${bad}`)
  }
})

test('NP-H5/NP-H6: every given host must pass; port, trailing-dot and padded variants are not the identity', () => {
  assert.equal(consumerServingRefusal(PD, PREV_OWN, [OWN, 'evil.example']), 'host-not-allowed')
  assert.equal(consumerServingRefusal(PD, PREV_OWN, [OWN, 'avatark-platform-9orug29iv-avatark.vercel.app']), 'host-not-allowed')
  assert.equal(consumerServingRefusal(PD, PREV_OWN, [R1_ALIAS, 'evil.example']), 'host-not-allowed')
  for (const v of [`${OWN}:443`, `${OWN}.`, `${OWN}x`, `x${OWN}`]) assert.equal(consumerServingRefusal(PD, PREV_OWN, [v]), 'host-not-allowed', v)
  assert.equal(consumerServingRefusal(PD, PREV_OWN, [`  ${OWN}  `]), null, 'whitespace trimmed by the shared normalisation, then identical')
})

test('NP-H7: consumer-v2 and institutional decisions are unchanged (VERCEL_URL is public-discovery only)', () => {
  assert.equal(consumerServingRefusal(CV2, { ...PREVIEW_CV2, VERCEL_URL: OWN }, [OWN]), 'host-not-allowed')
  assert.equal(consumerServingRefusal(CV2, { ...PROD, VERCEL_URL: OWN }, [OWN]), 'production-runtime')
  assert.equal(consumerServingRefusal('institutional', PROD_OWN, ['anything']), null)
  assert.equal(consumerServingRefusal('platform', PROD_OWN, ['anything']), null)
})

test('NP-H8/NP-H9: build admission ignores VERCEL_URL; the deployment host is never indexable', () => {
  assert.equal(isIndexablePublicDiscoveryHost(OWN), false)
  const src = readFileSync(join(root, 'lib/release/previewServing.ts'), 'utf8')
  const build = src.slice(src.indexOf('export function consumerBuildRefusal'))
  assert.ok(!/VERCEL_URL|isVerifiedOwnDeploymentHost/.test(build.slice(0, build.indexOf('\n}\n'))), 'build admission does not consult VERCEL_URL')
})

test('HP03: runtimeServingEnv reads VERCEL_URL from the platform environment only', () => {
  const saved = process.env.VERCEL_URL
  try {
    process.env.VERCEL_URL = OWN
    assert.equal(runtimeServingEnv().VERCEL_URL, OWN)
    delete process.env.VERCEL_URL
    assert.equal(runtimeServingEnv().VERCEL_URL, undefined)
  } finally { if (saved === undefined) delete process.env.VERCEL_URL; else process.env.VERCEL_URL = saved }
})

// --- Build-time admission (consumerBuildRefusal via scripts/assert-release-target.ts) ---
const OFF = { fixtureIdentityEnabled: false, brokerIntegrationEnabled: false }

test('AC-1/NP-2: public-discovery builds only locally, on the Production branch (production) or the R1 branch (preview)', () => {
  assert.equal(consumerBuildRefusal(PD, {}, OFF), null)
  assert.equal(consumerBuildRefusal(PD, PROD, OFF), null)
  assert.equal(consumerBuildRefusal(PD, PREV, OFF), null)
  const refused: Record<string, string | undefined>[] = [
    { ...PROD, VERCEL_GIT_COMMIT_REF: 'main' },
    { ...PROD, VERCEL_GIT_COMMIT_REF: FACE_PREVIEW_BRANCH },
    { ...PREV, VERCEL_GIT_COMMIT_REF: PUBLIC_DISCOVERY_PRODUCTION_BRANCH },
    { ...PREV, VERCEL_GIT_COMMIT_REF: 'release/avatark-institutional-01' },
    { VERCEL: '1', VERCEL_ENV: 'development', VERCEL_GIT_COMMIT_REF: PUBLIC_DISCOVERY_PRODUCTION_BRANCH },
    { VERCEL: '1', VERCEL_ENV: 'production' },
    { ...PREV, VERCEL_TARGET_ENV: 'staging' },
    { VERCEL_ENV: 'production' },
    { VERCEL_TARGET_ENV: 'production' },
  ]
  for (const env of refused) assert.notEqual(consumerBuildRefusal(PD, env, OFF), null, JSON.stringify(env))
})

test('NP-2: public-discovery refuses conflicting configuration (fixture, broker, account mount, sign-in, secrets) and missing flags', () => {
  assert.notEqual(consumerBuildRefusal(PD, {}), null, 'flags are mandatory')
  assert.notEqual(consumerBuildRefusal(PD, {}, { ...OFF, fixtureIdentityEnabled: true }), null)
  assert.notEqual(consumerBuildRefusal(PD, {}, { ...OFF, brokerIntegrationEnabled: true }), null)
  for (const k of PUBLIC_DISCOVERY_MUST_BE_UNSET) {
    assert.notEqual(consumerBuildRefusal(PD, { [k]: 'x' }, OFF), null, k)
    assert.notEqual(consumerBuildRefusal(PD, { [k]: '' }, OFF), null, `${k} empty is still set`)
  }
  for (const k of PUBLIC_DISCOVERY_MUST_BE_OFF) {
    assert.equal(consumerBuildRefusal(PD, { [k]: 'false' }, OFF), null, `${k}=false`)
    for (const v of ['true', '1', 'TRUE', 'yes', '']) assert.notEqual(consumerBuildRefusal(PD, { [k]: v }, OFF), null, `${k}=${v}`)
  }
  for (const env of [{ FACE_FIXTURE_PERSONA: 'returning' }, { NEXT_PUBLIC_ACCOUNT_MOUNT_ENABLED: 'true' }]) {
    const msg = consumerBuildRefusal(PD, env, OFF) ?? ''
    assert.doesNotMatch(msg, /returning|true/, 'never echoes a value')
  }
})

test('NP-1: consumer-v2 build is still refused for Production; institutional and platform are unaffected', () => {
  assert.notEqual(consumerBuildRefusal(CV2, PROD), null)
  assert.equal(consumerBuildRefusal('institutional', PROD), null)
  assert.equal(consumerBuildRefusal('platform', PROD), null)
})

// --- Legacy continuity (PR38/PR39) ---
const PD_SERVED = new Set([...INSTITUTIONAL_URLS, ...PUBLIC_DISCOVERY_URLS])

test('AC-6: every legacy target is a fixed path that public-discovery serves; no source is itself served', () => {
  assert.ok(LEGACY_REDIRECTS.length >= 70)
  const sources = new Set<string>()
  for (const r of LEGACY_REDIRECTS) {
    assert.ok(PD_SERVED.has(r.target), `${r.source} -> ${r.target} must be served`)
    assert.deepEqual(decideRequest('GET', r.target, PD), ALLOW, r.target)
    assert.ok(!PD_SERVED.has(r.source), `${r.source} must not shadow a served URL`)
    assert.match(r.source, /^\/[a-z0-9\-/:]+$/, r.source)
    assert.ok(!r.source.endsWith('/'), r.source)
    assert.ok((r.source.match(/:/g) ?? []).length <= 1, `${r.source}: at most one dynamic segment`)
    assert.equal(r.approval, 'PROPOSED', 'no owner confirmation is recorded yet')
    assert.ok(!sources.has(r.source), `duplicate ${r.source}`)
    sources.add(r.source)
  }
  for (const p of LEGACY_NOT_REDIRECTED) assert.equal(legacyRedirectFor(p), null, p)
})

test('AC-6/RB-3: printed codes and organiser links go to /entry with 307; the token is never carried', () => {
  const token = '0123456789abcdef0123456789abcdef'
  for (const p of [`/enter/${token}`, '/enter/done', `/dashboard/${token}`]) {
    const r = legacyRedirectFor(p)
    assert.deepEqual(r, { target: '/entry', status: 307 }, p)
    assert.ok(!r!.target.includes(token))
  }
  for (const p of ['/enter', '/enter/', `/enter/${token}/x`, '/enter/a.b', `/enter/${'a'.repeat(129)}`, '/dashboard', '/ENTER/abc'])
    assert.equal(legacyRedirectFor(p), null, p)
  // R4 fix: an absolute Location on the request ORIGIN only (Next.js rejects relative Locations in the proxy);
  // the request path, query, fragment and token are never carried.
  const res = legacyRedirectResponse('/entry', 307, `https://avatark.ai/enter/${token}?token=${token}&utm_source=qr#x`)
  assert.equal(res.status, 307)
  assert.equal(res.headers.get('location'), 'https://avatark.ai/entry')
  assert.ok(!res.headers.get('location')!.includes(token))
  assert.equal(legacyRedirectResponse('/ideas', 307, new URL('http://127.0.0.1:3645/library/x?y=1')).headers.get('location'), 'http://127.0.0.1:3645/ideas')
  for (const bad of ['entry', '//evil.example/x', 'https://evil.example/'])
    assert.throws(() => legacyRedirectResponse(bad, 307, 'https://avatark.ai/'), /internal path/, bad)
  assert.match(readFileSync(join(root, 'proxy.ts'), 'utf8'), /legacyRedirectResponse\(legacy\.target, legacy\.status, request\.nextUrl\)/)
  assert.equal(res.headers.get('cache-control'), 'private, no-store')
  for (const h of SECURITY_HEADERS) assert.equal(res.headers.get(h.key), h.value)
})

test('AC-6: machine, admin and legal legacy paths are never redirected', () => {
  for (const p of ['/api/qr/abc', '/api/entry/abc', '/api/echo/create', '/admin', '/admin/bits', '/privacy', '/terms', '/contact'])
    assert.equal(legacyRedirectFor(p), null, p)
  assert.equal(legacyRedirectFor('/canon'), null, 'served directly')
  assert.equal(legacyRedirectFor('/foundation'), null, 'served directly')
})

test('AC-6: representative legacy navigation paths resolve', () => {
  const expect: [string, string][] = [
    ['/start', '/'], ['/architecture', '/ecosystem'], ['/products/studiok', '/ecosystem'], ['/founder-letter', '/founder'],
    ['/canon/krishna', '/canon'], ['/foundation/living-spiral', '/foundation'], ['/echo/borrow', '/discover'],
    ['/echo/some-echo', '/discover'], ['/my/echo', '/my-journey'], ['/library/a-book', '/ideas'], ['/episodes/42', '/watch'],
    ['/journey', '/my-journey'], ['/roadmap', '/ecosystem'], ['/patterns/map', '/canon'],
  ]
  for (const [s, t] of expect) assert.equal(legacyRedirectFor(s)?.target, t, s)
})

// --- Representation (PR45/PR46) ---
test('AC-7: the indexable set is the V1-I URLs plus discovery pages; never /my-journey, /go/*, /entry', () => {
  const set = new Set(PUBLIC_DISCOVERY_INDEXABLE_PATHS)
  for (const u of INSTITUTIONAL_URLS) assert.ok(set.has(u), u)
  for (const s of WORLD_SLUGS) assert.ok(set.has(`/worlds/${s}`), s)
  for (const u of ['/my-journey', '/entry', '/auth/broker/start', ...WORLD_SLUGS.map((s) => `/go/${s}`)]) assert.ok(!set.has(u), u)
  for (const u of set) assert.deepEqual(decideRequest('GET', u, PD), ALLOW, u)
  assert.equal(PUBLIC_CANONICAL_ORIGIN, 'https://avatark.ai')
  assert.equal(canonicalLinkHeader('/ecosystem'), '<https://avatark.ai/ecosystem>; rel="canonical"')
  assert.equal(canonicalLinkHeader('/'), '<https://avatark.ai/>; rel="canonical"')
  assert.equal(canonicalLinkHeader('/my-journey'), null)
})

test('AC-8: OpenGraph only in public-discovery and only for indexable pages; other scopes get metadata back unchanged', () => {
  const meta = { title: 'Discover — AvatarK', description: 'd' }
  assert.equal(withFaceOpenGraph('/discover', meta, CV2), meta)
  assert.equal(withFaceOpenGraph('/discover', meta, 'institutional'), meta)
  assert.equal(withFaceOpenGraph('/my-journey', meta, PD), meta)
  const og = withFaceOpenGraph('/discover', meta, PD) as unknown as {
    metadataBase: URL; openGraph: { url: string; title: string }; alternates: { canonical: string }; twitter: { card: string }
  }
  assert.equal(og.metadataBase.href, 'https://avatark.ai/')
  assert.equal(og.openGraph.url, '/discover')
  assert.equal(og.openGraph.title, meta.title)
  assert.equal(og.alternates.canonical, '/discover')
  assert.equal(og.twitter.card, 'summary')
})

test('sitemap and robots: public-discovery only, canonical origin, no invented lastModified', () => {
  const sm = readFileSync(join(root, 'app/sitemap.ts'), 'utf8')
  assert.match(sm, /if \(!isPublicDiscoveryScope\(\)\) return \[\]/)
  assert.doesNotMatch(sm, /lastModified: /)
  const rb = readFileSync(join(root, 'app/robots.ts'), 'utf8')
  assert.match(rb, /if \(isPublicDiscoveryScope\(\)\) \{\n    return \{ rules: \{ userAgent: '\*', allow: '\/' \}, sitemap: `\$\{PUBLIC_CANONICAL_ORIGIN\}\/sitemap\.xml` \}/)
})

test('NP-4/AC: the branded 404 is static, noindex, carries the security headers and echoes nothing', async () => {
  const res = publicNotFoundResponse()
  assert.equal(res.status, 404)
  assert.equal(res.headers.get('x-robots-tag'), 'noindex, nofollow')
  for (const h of SECURITY_HEADERS) assert.equal(res.headers.get(h.key), h.value)
  const body = await res.text()
  assert.equal(body, PUBLIC_NOT_FOUND_HTML)
  assert.doesNotMatch(body, /<script|\$\{|https?:\/\//i)
  for (const href of ['/', '/discover', '/worlds', '/ecosystem']) assert.ok(body.includes(`href="${href}"`), href)
})

test('PR44: the enforced institutional CSP is exactly the V1-I report-only policy (no new origin)', () => {
  assert.equal(INSTITUTIONAL_CSP_ENFORCED, CSP_REPORT_ONLY)
})

test('proxy wiring: legacy redirects precede the allowlist; branded 404, enforced CSP and representation headers are public-discovery only', () => {
  const src = readFileSync(join(root, 'proxy.ts'), 'utf8')
  const legacy = src.indexOf('if (isPublicDiscoveryScope() && (request.method === \'GET\' || request.method === \'HEAD\')) {')
  const decide = src.indexOf('const decision = decideRequest(request.method, request.nextUrl.pathname)')
  assert.ok(legacy > 0 && decide > legacy)
  assert.match(src, /return decision\.status === 404 && isPublicDiscoveryScope\(\) \? publicNotFoundResponse\(\) : denialResponse\(decision\.status\)/)
  assert.match(src, /if \(isPublicDiscoveryScope\(\)\) \{\n      \/\/ PR44[^\n]*\n      const res = NextResponse\.next\(\)\n      res\.headers\.set\('Content-Security-Policy', INSTITUTIONAL_CSP_ENFORCED\)/)
  assert.match(src, /if \(!isIndexablePublicDiscoveryHost\(request\.headers\.get\('host'\)\)\) res\.headers\.set\('X-Robots-Tag', 'noindex, nofollow'\)/)
})

test('PR48: next.config does not advertise X-Powered-By', () => {
  assert.match(readFileSync(join(root, 'next.config.ts'), 'utf8'), /poweredByHeader: false,/)
})

// --- Repository-local Vercel admission scripts (PR33). Executed with synthetic environments; no hosted change. ---
const sh = (script: string, env: Record<string, string>) =>
  spawnSync('sh', [join(root, 'scripts', script)], {
    env: { PATH: process.env.PATH ?? '/usr/bin:/bin', ...env } as unknown as NodeJS.ProcessEnv,
    encoding: 'utf8',
  })

test('PR33: vercel-ignore-build admits the R1 Preview branch; Production still always builds; other branches skipped', () => {
  assert.equal(sh('vercel-ignore-build.sh', { VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: PUBLIC_DISCOVERY_PREVIEW_BRANCH }).status, 1, 'build')
  assert.equal(sh('vercel-ignore-build.sh', { VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: PUBLIC_DISCOVERY_PRODUCTION_BRANCH }).status, 1, 'build')
  assert.equal(sh('vercel-ignore-build.sh', { VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'feature/other' }).status, 0, 'skip')
  assert.equal(sh('vercel-ignore-build.sh', { VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: FACE_PREVIEW_BRANCH }).status, 0, 'consumer-v2 preview branch unchanged (skipped by this file)')
})

test('PR33: assert-preview-isolation admits the R1 Preview branch only with the placeholder contract', () => {
  const ok = {
    VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: PUBLIC_DISCOVERY_PREVIEW_BRANCH,
    NEXT_PUBLIC_SUPABASE_URL: 'https://preview-placeholder.invalid', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'preview-placeholder-not-a-key',
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'preview-placeholder-not-a-key', NEXT_PUBLIC_ACCOUNT_MOUNT_ENABLED: 'false',
  }
  assert.equal(sh('assert-preview-isolation.sh', ok).status, 0)
  assert.equal(sh('assert-preview-isolation.sh', { ...ok, SUPABASE_SERVICE_ROLE_KEY: 'x' }).status, 1)
  assert.equal(sh('assert-preview-isolation.sh', { ...ok, NEXT_PUBLIC_SUPABASE_URL: 'https://real.example' }).status, 1)
  assert.equal(sh('assert-preview-isolation.sh', { ...ok, VERCEL_GIT_COMMIT_REF: 'feature/other' }).status, 1)
  const out = sh('assert-preview-isolation.sh', { ...ok, NEXT_PUBLIC_SUPABASE_URL: 'https://real.example' })
  assert.doesNotMatch(out.stdout + out.stderr, /real\.example|placeholder/, 'never prints values')
})
