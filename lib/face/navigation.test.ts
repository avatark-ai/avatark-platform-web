import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { CONTEXTUAL_PATHWAYS, PRIMARY_NAV, currentNavId, isFaceConsumerPath } from './navigation.ts'
import { aboutNavItems } from './aboutNav.ts'
import { CONSUMER_URLS } from '../release/consumerRoutes.ts'
import { INSTITUTIONAL_PAGES } from '../release/scope.ts'

// AVK-FACE-V2-C02-3: N-1 navigation contract.
// AVK-FACE-V31-OWNER-REVIEW-01 OR03/OR08 (owner approved 2026-12-07) supersedes the G05 five: Watch is primary.
test('N-1 (V3.1): six primary destinations in the owner-approved order; Play stays contextual', () => {
  assert.deepEqual(PRIMARY_NAV.map((i) => i.label), ['Discover', 'Living Worlds', 'Watch', 'Ideas & Research', 'Ecosystem', 'My Journey'])
  assert.deepEqual(PRIMARY_NAV.map((i) => i.href), ['/', '/worlds', '/watch', '/ideas', '/platforms', '/my-journey'])
  // FINAL-02A H07: concise mobile labels, each a word of the full label (Label in Name).
  assert.deepEqual(PRIMARY_NAV.map((i) => i.shortLabel), ['Discover', 'Worlds', 'Watch', 'Research', 'Ecosystem', 'Journey'])
  for (const i of PRIMARY_NAV) assert.ok(i.label.split(/\s+/).includes(i.shortLabel), i.id)
  assert.deepEqual(CONTEXTUAL_PATHWAYS.map((c) => c.href), ['/play'])
  for (const i of PRIMARY_NAV) assert.ok(i.href === '/' || CONSUMER_URLS.includes(i.href), i.href)
  assert.ok(!PRIMARY_NAV.some((i) => /account|sign/i.test(i.label)), 'Account is not a primary destination')
})

test('N-1: current item matching is exact by segment', () => {
  assert.equal(currentNavId('/worlds'), 'worlds')
  assert.equal(currentNavId('/worlds/living-forest'), 'worlds')
  assert.equal(currentNavId('/worlds/living-forest/threshold'), 'worlds')
  assert.equal(currentNavId('/go/living-forest'), 'worlds')
  assert.equal(currentNavId('/my-journey'), 'journey')
  assert.equal(currentNavId('/discover'), 'discover')
  assert.equal(currentNavId('/'), 'discover')
  assert.equal(currentNavId('/ideas'), 'ideas')
  assert.equal(currentNavId('/platforms'), 'ecosystem')
  assert.equal(currentNavId('/ecosystem'), null, 'the V1-I page is not the consumer destination')
  assert.equal(currentNavId('/watch'), 'watch')
  assert.equal(currentNavId('/watchx'), null)
  assert.equal(currentNavId('/worldsx'), null)
  assert.equal(currentNavId('/founder'), null)
})

// OR03/OR04/OR07: one authoritative destination per concept -- About AvatarK carries only the institutional pages
// with no consumer equivalent; Living Worlds and Ecosystem are primary destinations (/worlds, /platforms).
test('About AvatarK links Foundation, Canon and Founder via the V1 navigation data (no duplicate concepts)', () => {
  const about = aboutNavItems()
  assert.deepEqual(about.map((i) => i.href), ['/foundation', '/canon', '/founder'])
  const labels = [...PRIMARY_NAV.map((i) => i.label), ...about.map((i) => i.label)]
  assert.equal(new Set(labels).size, labels.length, 'no label names two destinations')
  for (const i of about) assert.ok((INSTITUTIONAL_PAGES as readonly string[]).includes(i.href), i.href)
})

test('the Echo shell steps aside for every consumer path and only those', () => {
  for (const p of ['/worlds', '/worlds/living-sea', '/watch', '/play', '/discover', '/ideas', '/platforms', '/my-journey', '/go/living-forest', '/auth/broker/start', '/auth/broker/callback']) {
    assert.equal(isFaceConsumerPath(p), true, p)
  }
  for (const p of ['/', '/founder', '/echo/create', '/journey', '/my/journey', '/auth/sign-in', '/discovery', '/echo/discover']) {
    assert.equal(isFaceConsumerPath(p), false, p)
  }
  // PRD-READY-02 (R4 finding): every consumer URL but '/' is a Face consumer path -- /entry was missed.
  for (const u of CONSUMER_URLS) if (u !== '/') assert.equal(isFaceConsumerPath(u), true, u)
  assert.equal(isFaceConsumerPath('/entry'), true)
  for (const p of ['/enter/abc', '/entry/x', '/entryway', '/enter']) assert.equal(isFaceConsumerPath(p), false, p)
})

// AVK-FACE-V31-OWNER-REVIEW-01 OR03/OR17: one Ecosystem destination per scope.
test('OR17: in-product Ecosystem links resolve to /platforms in consumer scopes, /ecosystem in institutional', async () => {
  const { servesFaceConsumer, RELEASE_SCOPE } = await import('../release/scope.ts')
  const { ecosystemHref } = await import('./ecosystemHref.ts')
  assert.equal(ecosystemHref(), servesFaceConsumer(RELEASE_SCOPE) ? '/platforms' : '/ecosystem')
  const src = ['app/canon/page.tsx', 'app/founder/future/page.tsx', 'components/foundation/founder/FounderContinueJourney.tsx']
  const { readFileSync } = await import('node:fs')
  for (const f of src) assert.ok(!readFileSync(f, 'utf8').includes("'/ecosystem'") && !readFileSync(f, 'utf8').includes('"/ecosystem"'), f)
})

test('OR21 F-1: the primary navigation module does not pull the V1-I institutional nav into client bundles', () => {
  const src = readFileSync(new URL('./navigation.ts', import.meta.url), 'utf8')
  assert.ok(!/from ['"][^'"]*institutionalNav/.test(src))
})
