import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PRIMARY_NAV, aboutNavItems, currentNavId, isFaceConsumerPath } from './navigation.ts'
import { INSTITUTIONAL_PAGES } from '../release/scope.ts'

// AVK-FACE-V2-C02-3: N-1 navigation contract.
test('N-1: exactly five primary destinations, in the approved order', () => {
  assert.deepEqual(PRIMARY_NAV.map((i) => i.label), ['Worlds', 'Watch', 'Play', 'Discover', 'My Journey'])
  assert.deepEqual(PRIMARY_NAV.map((i) => i.href), ['/worlds', '/watch', '/play', '/discover', '/my-journey'])
  assert.ok(!PRIMARY_NAV.some((i) => /account|sign/i.test(i.label)), 'Account is not a primary destination')
})

test('N-1: current item matching is exact by segment', () => {
  assert.equal(currentNavId('/worlds'), 'worlds')
  assert.equal(currentNavId('/worlds/living-forest'), 'worlds')
  assert.equal(currentNavId('/worlds/living-forest/threshold'), 'worlds')
  assert.equal(currentNavId('/go/living-forest'), 'worlds')
  assert.equal(currentNavId('/my-journey'), 'journey')
  assert.equal(currentNavId('/discover'), 'discover')
  assert.equal(currentNavId('/worldsx'), null)
  assert.equal(currentNavId('/'), null)
  assert.equal(currentNavId('/founder'), null)
})

test('About AvatarK links exactly the protected V1-I pages via the V1 navigation data', () => {
  const about = aboutNavItems()
  assert.deepEqual(about.map((i) => i.href), ['/foundation', '/living-worlds', '/canon', '/ecosystem', '/founder'])
  for (const i of about) assert.ok((INSTITUTIONAL_PAGES as readonly string[]).includes(i.href), i.href)
})

test('the Echo shell steps aside for every consumer path and only those', () => {
  for (const p of ['/worlds', '/worlds/living-sea', '/watch', '/play', '/discover', '/my-journey', '/go/living-forest', '/auth/broker/start', '/auth/broker/callback']) {
    assert.equal(isFaceConsumerPath(p), true, p)
  }
  for (const p of ['/', '/founder', '/echo/create', '/journey', '/my/journey', '/auth/sign-in', '/discovery', '/echo/discover']) {
    assert.equal(isFaceConsumerPath(p), false, p)
  }
})
