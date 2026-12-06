import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { INSTITUTIONAL_URLS, RELEASE_SCOPE, decideRequest, isConsumerV2Scope, isInstitutionalScope } from './scope.ts'
import { CONSUMER_ROUTES, CONSUMER_URLS } from './consumerRoutes.ts'
import { EXCLUDED_ROUTE_LIST, classifyRoute } from './routeInventory.ts'
import { guardTargets } from './guardAst.ts'

// AVK-FACE-V2-C02-1: consumer-v2 release scope decision matrix + L2 guard coverage.
const ALLOW = { kind: 'ALLOW' }
const NF = { kind: 'DENY', status: 404 }
const NA = { kind: 'DENY', status: 405 }
const concrete = (pattern: string) => pattern.replace(/\[[^\]]+\]/g, 'sample-1')
const CV2 = 'consumer-v2' as const

// AVK-FACE-V3-PRD-READY-02 (PR54): the code constant is 'public-discovery' -- never consumer-v2 (the protected
// preview configuration is not promoted, OD-PR-1).
test('the default scope is public-discovery (not consumer-v2); consumer-v2 is a deny-by-default public-face scope', () => {
  assert.equal(RELEASE_SCOPE, 'public-discovery')
  assert.equal(isConsumerV2Scope(), false)
  assert.equal(isInstitutionalScope(CV2), true, 'V1-I behaviour (no session, institutional variants) applies in consumer-v2')
  assert.equal(isConsumerV2Scope(CV2), true)
  assert.equal(isConsumerV2Scope('platform'), false)
  assert.equal(isInstitutionalScope('platform'), false)
})

test('consumer inventory: patterns and exact URLs are unique, absolute, and never collide with V1-I/excluded routes', () => {
  assert.equal(new Set(CONSUMER_ROUTES).size, CONSUMER_ROUTES.length)
  assert.equal(new Set(CONSUMER_URLS).size, CONSUMER_URLS.length)
  for (const u of CONSUMER_URLS) {
    assert.match(u, /^\/[a-z0-9\-/]*$/, u)
    assert.ok(!u.endsWith('/'), u)
    assert.ok(!INSTITUTIONAL_URLS.includes(u), `${u} must not shadow a V1-I URL`)
    assert.ok(!EXCLUDED_ROUTE_LIST.includes(u), `${u} must not be an excluded route`)
  }
  for (const r of CONSUMER_ROUTES) assert.equal(classifyRoute(r), 'CONSUMER', r)
})

test('institutional scope: every consumer URL is denied 404 for every method (V1 build unchanged)', () => {
  for (const u of CONSUMER_URLS) for (const m of ['GET', 'HEAD', 'POST']) assert.deepEqual(decideRequest(m, u, 'institutional'), NF, `${m} ${u}`)
})

test('consumer-v2: all 25 V1-I URLs and all consumer URLs are allowed for GET/HEAD only', () => {
  for (const u of [...INSTITUTIONAL_URLS, ...CONSUMER_URLS]) {
    for (const m of ['GET', 'HEAD']) assert.deepEqual(decideRequest(m, u, CV2), ALLOW, `${m} ${u}`)
    for (const m of ['POST', 'PUT', 'DELETE', 'OPTIONS']) assert.deepEqual(decideRequest(m, u, CV2), NA, `${m} ${u}`)
  }
})

test('consumer-v2: all 59 excluded routes (auth, account, admin, Echo, ...) still fail closed with 404', () => {
  assert.equal(EXCLUDED_ROUTE_LIST.length, 59)
  for (const r of EXCLUDED_ROUTE_LIST) {
    for (const m of ['GET', 'HEAD', 'POST', 'DELETE']) assert.deepEqual(decideRequest(m, concrete(r), CV2), NF, `${m} ${r}`)
  }
})

test('consumer-v2: unknown paths and normalisation tricks are denied with 404', () => {
  const unknown = [
    '/x', '/admin', '/account', '/auth/sign-in', '/auth/callback', '/api/identity/me', '/worlds/', '/WORLDS',
    '/worlds/unknown-world', '/worlds/living-forest/', '/worlds/Living-Forest', '/worlds/living-forest/../admin',
    '/%77orlds', '//worlds', '/go', '/go/', '/go/unknown', '/my-journey/', '/discover/', '/watch.json', '',
  ]
  for (const p of unknown) assert.deepEqual(decideRequest('GET', p, CV2), NF, JSON.stringify(p))
})

// L2: each consumer page/handler guards itself, independent of the proxy.
const app = join(process.cwd(), 'app')
const consumerFile = (r: string, file: string) => join(app, '(consumer)', r === '/' ? '' : r.slice(1), file)

test('every consumer page guards its component and generateMetadata as the first statement', () => {
  for (const r of CONSUMER_ROUTES) {
    const page = consumerFile(r, 'page.tsx')
    const handler = consumerFile(r, 'route.ts')
    assert.ok(existsSync(page) || existsSync(handler), `${r}: page.tsx or route.ts under app/(consumer)`)
    if (existsSync(page)) {
      const t = guardTargets(readFileSync(page, 'utf8'), page).filter((x) => x.name.startsWith('default') || x.name === 'generateMetadata')
      assert.ok(t.some((x) => x.name.startsWith('default')), `${r}: default export`)
      for (const x of t) assert.equal(x.firstStatement, 'guardConsumerSegment()', `${r} ${x.name}`)
    }
    if (existsSync(handler)) {
      const handlers = guardTargets(readFileSync(handler, 'utf8'), handler).filter((x) => !x.name.startsWith('default'))
      // guardAst sees only `export function GET()` declarations; an arrow-function handler would escape the check.
      assert.ok(handlers.length > 0, `${r}: route.ts must export function-declared method handlers`)
      for (const x of handlers) {
        if (x.name.startsWith('default')) continue
        // AVK-FACE-V3-PRD-READY-02: the Identity broker handlers are protected-preview-only (blockNonBrokerScope).
        const guard = r.startsWith('/auth/broker/') ? 'blockNonBrokerScope' : 'blockNonConsumerRoute'
        assert.equal(x.firstStatement, `const blocked = ${guard}()`, `${r} ${x.name}`)
        assert.equal(x.secondStatement, 'if (blocked) return blocked', `${r} ${x.name}`)
      }
    }
  }
})

test('the consumer route group layout is a guarded server component', () => {
  if (CONSUMER_ROUTES.length === 0) return
  const layout = join(app, '(consumer)', 'layout.tsx')
  assert.ok(existsSync(layout))
  const src = readFileSync(layout, 'utf8')
  assert.ok(!/^['"]use client['"]/m.test(src))
  assert.equal(guardTargets(src, layout).find((x) => x.name.startsWith('default'))?.firstStatement, 'guardConsumerSegment()')
})

// AVK-FACE-V2-C02-9: X-1 enforced consumer CSP, scoped to consumer pages in consumer-v2 only.
import { isConsumerCspPath } from './consumerRoutes.ts'
import { CONSUMER_CSP, CSP_REPORT_ONLY } from './securityHeaders.ts'

test('X-1: the consumer CSP allows no third-party origin and blocks framing, plugins and foreign forms', () => {
  assert.ok(!/https?:\/\//.test(CONSUMER_CSP), 'no remote host in any directive')
  for (const d of ["default-src 'self'", "frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "connect-src 'self'", "font-src 'self'"]) {
    assert.ok(CONSUMER_CSP.includes(d), d)
  }
  assert.ok(CSP_REPORT_ONLY.includes('https://canon.avatark.ai'), 'V1-I report-only policy unchanged')
})

test('X-1: only `/` and exact consumer URLs get the enforced CSP; V1-I pages never do', () => {
  assert.equal(isConsumerCspPath('/'), true)
  for (const u of CONSUMER_URLS) assert.equal(isConsumerCspPath(u), true, u)
  for (const u of INSTITUTIONAL_URLS.filter((x) => x !== '/')) assert.equal(isConsumerCspPath(u), false, u)
  const proxy = readFileSync(join(process.cwd(), 'proxy.ts'), 'utf8')
  assert.match(proxy, /if \(servesFaceConsumer\(\) && isConsumerCspPath\(request\.nextUrl\.pathname\)\)/)
})
