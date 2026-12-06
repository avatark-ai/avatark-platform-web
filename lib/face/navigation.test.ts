import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CONTEXTUAL_PATHWAYS, PRIMARY_NAV, aboutNavItems, currentNavId, isFaceConsumerPath } from './navigation.ts'
import { CONSUMER_URLS } from '../release/consumerRoutes.ts'
import { INSTITUTIONAL_PAGES } from '../release/scope.ts'

// AVK-FACE-V2-C02-3: N-1 navigation contract.
test('N-1 (V3): exactly five primary destinations, in the G05 frozen order; Watch and Play are contextual', () => {
  assert.deepEqual(PRIMARY_NAV.map((i) => i.label), ['Discover', 'Living Worlds', 'Ideas & Research', 'Ecosystem', 'My Journey'])
  assert.deepEqual(PRIMARY_NAV.map((i) => i.href), ['/', '/worlds', '/ideas', '/platforms', '/my-journey'])
  // FINAL-02A H07: concise mobile labels, each a word of the full label (Label in Name).
  assert.deepEqual(PRIMARY_NAV.map((i) => i.shortLabel), ['Discover', 'Worlds', 'Research', 'Ecosystem', 'Journey'])
  for (const i of PRIMARY_NAV) assert.ok(i.label.split(/\s+/).includes(i.shortLabel), i.id)
  assert.deepEqual(CONTEXTUAL_PATHWAYS.map((c) => c.href), ['/watch', '/play'])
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
  assert.equal(currentNavId('/watch'), null)
  assert.equal(currentNavId('/worldsx'), null)
  assert.equal(currentNavId('/founder'), null)
})

test('About AvatarK links exactly the protected V1-I pages via the V1 navigation data', () => {
  const about = aboutNavItems()
  assert.deepEqual(about.map((i) => i.href), ['/foundation', '/living-worlds', '/canon', '/ecosystem', '/founder'])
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
