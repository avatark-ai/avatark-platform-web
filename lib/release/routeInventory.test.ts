import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { readdirSync, statSync } from 'node:fs'
import { ALLOW_ROUTES, CONSUMER_ROUTES, EXCLUDED_ROUTE_LIST, EXCLUDE_ROUTES, FRAMEWORK_ROUTES, classifyRoute } from './routeInventory.ts'
import { INSTITUTIONAL_PAGES } from './scope.ts'
import { checkInventory, routeFromFile } from '../../scripts/check-route-inventory.ts'

// AVK-PROD-03A (C7): T2 source-level inventory -- 14 allow + 59 exclude + framework, nothing unclassified.
const appDir = join(process.cwd(), 'app')
function routes(): string[] {
  const out: string[] = []
  const walk = (d: string) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n)
      if (statSync(p).isDirectory()) walk(p)
      // AVK-FACE-V3-PRD-READY-02: + sitemap.ts (the public-discovery sitemap metadata route).
      else if (/^(page\.tsx|route\.ts|robots\.ts|sitemap\.ts|favicon\.ico)$/.test(n)) out.push(routeFromFile(appDir, p))
    }
  }
  walk(appDir)
  return [...new Set(out)].sort()
}

test('T2: class sizes are frozen at 14 allow / 59 exclude / 4 framework', () => {
  assert.equal(ALLOW_ROUTES.length, 14)
  assert.equal(EXCLUDED_ROUTE_LIST.length, 59)
  assert.equal(new Set(EXCLUDED_ROUTE_LIST).size, 59)
  // AVK-FACE-V3-PRD-READY-02: + /sitemap.xml (public-discovery only; proxy-denied in every other scope).
  assert.equal(FRAMEWORK_ROUTES.length, 5)
  assert.deepEqual(Object.fromEntries(Object.entries(EXCLUDE_ROUTES).map(([k, v]) => [k, v.length])), {
    auth: 2, account: 4, admin: 17, identity: 2, onboarding: 1, developer: 2, integration: 1, echoApplication: 23, community: 6, roadmap: 1,
  })
})

test('T2: every source route is classified and every classified route exists', () => {
  const r = routes()
  // 75 + /privacy, /terms, /contact (AVK-PROD-03C-02a, LEGAL class) + the Face V2 CONSUMER class (AVK-FACE-V2-C02)
  // + /sitemap.xml (AVK-FACE-V3-PRD-READY-02, FRAMEWORK class, public-discovery only).
  assert.equal(r.length, 79 + CONSUMER_ROUTES.length)
  assert.deepEqual(checkInventory(r), [])
  assert.deepEqual(checkInventory([...r, '/new-unreviewed-route']), ['UNCLASSIFIED route: /new-unreviewed-route'])
})

test('T2: allow class equals the 13 fixed pages plus the plate pattern', () => {
  assert.deepEqual([...ALLOW_ROUTES].filter((r) => !r.includes('[')).sort(), [...INSTITUTIONAL_PAGES].sort())
  assert.equal(classifyRoute('/roadmap'), 'EXCLUDE')
  assert.equal(classifyRoute('/robots.txt'), 'FRAMEWORK')
  // AVK-PROD-03C-02a: legal pages are their own approval-gated class, never ALLOW.
  for (const p of ['/privacy', '/terms', '/contact']) assert.equal(classifyRoute(p), 'LEGAL', p)
  assert.ok(!(ALLOW_ROUTES as readonly string[]).includes('/privacy'))
})
