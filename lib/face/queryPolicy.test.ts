// AVK-FACE-V2-VP01-K: consumer query allowlist (lib/face/queryPolicy.ts).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { canonicalConsumerUrl } from './queryPolicy.ts'
import { isConsumerCspPath } from '../release/consumerRoutes.ts'

const c = (path: string, search = '', headers?: Record<string, string>) =>
  canonicalConsumerUrl(path, search, isConsumerCspPath, headers ? { get: (k: string) => headers[k] ?? null } : undefined)

test('K-QUERY: pages without query keys drop every parameter (identity-like ones included)', () => {
  assert.equal(c('/'), null)
  assert.equal(c('/my-journey', '?email=a%40b.test&token=abc'), '/my-journey')
  assert.equal(c('/watch', '?sub=u1'), '/watch')
  assert.equal(c('/worlds/living-forest', '?utm_source=x'), '/worlds/living-forest')
  assert.equal(c('/', '?avatarkId=1'), '/')
  assert.equal(c('/watch', '?'), null, 'a bare ? is already canonical')
})

test('K-QUERY: /worlds keeps only a bounded q, a known interest and tier=featured, in canonical order', () => {
  assert.equal(c('/worlds', '?q=forest'), null)
  assert.equal(c('/worlds', '?q=living+forest&interest=nature&tier=featured'), null)
  assert.equal(c('/worlds', '?tier=featured&q=forest'), '/worlds?q=forest&tier=featured')
  assert.equal(c('/worlds', '?q=forest&email=a%40b.test'), '/worlds?q=forest')
  assert.equal(c('/worlds', '?interest=unknown&tier=all'), '/worlds')
  assert.equal(c('/worlds', '?q=a&q=b'), '/worlds', 'duplicated keys are dropped, not guessed')
  assert.equal(c('/worlds', '?q=living%20forest'), '/worlds?q=living+forest')
})

test('K-QUERY: /go keeps an allowlisted src and a valid campaign only', () => {
  assert.equal(c('/go/living-forest', '?src=tiktok&c=launch-1'), null)
  assert.equal(c('/go/living-forest', '?c=launch-1&src=tiktok'), '/go/living-forest?src=tiktok&c=launch-1')
  assert.equal(c('/go/living-forest', '?src=javascript:alert(1)&c=%3Csvg%3E&returnTo=https://evil.example&email=a%40b.test'), '/go/living-forest')
  assert.equal(c('/go/living-forest', '?src=tiktok&next=//evil.example'), '/go/living-forest?src=tiktok')
})

test('K-QUERY: canonical output is a fixed point (no redirect loops)', () => {
  const inputs: [string, string][] = [
    ['/worlds', '?q=%20%20Living%20%20&interest=nature&tier=featured&x=1'], ['/worlds', '?q=' + 'x'.repeat(500)],
    ['/go/living-civilization', '?src=share&c=ok&z=1'], ['/my-journey', '?a=1'], ['/worlds', '?q=%E2%9C%93'],
  ]
  for (const [p, s] of inputs) {
    const once = c(p, s) ?? p + s
    const u = new URL(once, 'http://x')
    assert.equal(c(u.pathname, u.search), null, once)
  }
})

test('K-QUERY: not applied to auth routes, RSC/prefetch requests, V1 pages or unknown paths', () => {
  assert.equal(c('/auth/broker/start', '?next=/worlds'), null)
  assert.equal(c('/auth/broker/callback', '?code=x&state=y&iss=z'), null)
  assert.equal(c('/my-journey', '?_rsc=abc&email=x'), null)
  assert.equal(c('/my-journey', '?email=x', { rsc: '1' }), null)
  assert.equal(c('/my-journey', '?email=x', { 'next-router-prefetch': '1' }), null)
  assert.equal(c('/founder', '?email=x'), null)
  assert.equal(c('/canon', '?token=x'), null)
})

// AVK-FACE-V3-PRD-READY-02: the consumer branch is now servesFaceConsumer() (consumer-v2 or public-discovery).
test('K-QUERY: the proxy applies the policy only inside the Face consumer branch, before the CSP response', () => {
  const src = readFileSync(join(process.cwd(), 'proxy.ts'), 'utf8')
  const branch = src.indexOf('if (servesFaceConsumer() && isConsumerCspPath(')
  const call = src.indexOf('canonicalConsumerUrl(')
  const csp = src.indexOf("res.headers.set('Content-Security-Policy', CONSUMER_CSP)")
  assert.ok(branch > 0 && call > branch && csp > call)
})
