import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseReferral, referralDestination, REFERRAL_SOURCES } from './referral.ts'
import { faceReturnPath } from './identity/returnPath.ts'
import { decideRequest } from '../release/scope.ts'

// AVK-FACE-V2-C02-8: L-1 referral & destination routing.
test('L-1: a valid referral resolves to the world, allowlisted source and bounded campaign', () => {
  const r = parseReferral('living-forest', { src: 'tiktok', c: 'evening-mandakini-01' })!
  assert.equal(r.world.code, 'W01')
  assert.equal(r.source, 'tiktok')
  assert.equal(r.sourceLabel, REFERRAL_SOURCES.tiktok)
  assert.equal(r.campaign, 'evening-mandakini-01')
  assert.equal(r.destination, '/worlds/living-forest/threshold')
  assert.equal(parseReferral('living-symphony', {})!.destination, '/worlds/living-symphony')
})

test('L-1: unknown destinations are rejected', () => {
  for (const s of ['', 'unknown', 'Living-Forest', 'living-forest/', '../admin', '__proto__', 'constructor', 'W01']) assert.equal(parseReferral(s, {}), null, s)
  for (const s of ['unknown', 'living-forest/', '%2e%2e']) assert.equal(referralDestination(s), null)
  assert.deepEqual(decideRequest('GET', '/go/unknown', 'consumer-v2'), { kind: 'DENY', status: 404 })
  assert.deepEqual(decideRequest('GET', '/go/living-forest', 'consumer-v2'), { kind: 'ALLOW' })
  assert.deepEqual(decideRequest('GET', '/go/living-forest', 'institutional'), { kind: 'DENY', status: 404 })
})

test('L-1: invalid source / campaign values are dropped, never echoed', () => {
  const r = parseReferral('living-sea', { src: '<script>', c: 'Has Spaces & <b>' })!
  assert.equal(r.source, null)
  assert.equal(r.sourceLabel, 'a shared link')
  assert.equal(r.campaign, null)
  assert.equal(parseReferral('living-sea', { src: ['tiktok', 'youtube'], c: 'x'.repeat(33) })!.source, null)
  assert.equal(parseReferral('living-sea', { src: 'hasOwnProperty' })!.source, null)
})

test('L-1: open-redirect and identity-bearing parameters are ignored entirely', () => {
  const r = parseReferral('living-forest', {
    returnTo: 'https://evil.example', next: '//evil.example', redirect: 'https://evil.example', url: 'javascript:alert(1)',
    avatarKId: 'u-1', anon: 'a', token: 't', email: 'a@b.c', src: 'share',
  })!
  assert.equal(r.destination, '/worlds/living-forest/threshold')
  assert.ok(!JSON.stringify(r).includes('evil'))
  assert.ok(!JSON.stringify(r).includes('u-1'))
  const page = readFileSync(join(process.cwd(), 'app/(consumer)/go/[slug]/page.tsx'), 'utf8').replace(/^\s*\/\/.*$/gm, '')
  assert.ok(!/\bredirect\(|permanentRedirect\(|NextResponse/.test(page), 'the referral page never redirects')
  assert.ok(!/worldk|\/enter\b/i.test(page), 'the referral page never enters WorldK')
})

test('L-1: signing in from a referral preserves the intended world (threshold for Living Forest), never /go', () => {
  assert.equal(faceReturnPath('/go/living-forest'), '/worlds/living-forest/threshold')
  assert.equal(faceReturnPath('/go/living-forest?src=tiktok&c=x'), '/worlds/living-forest/threshold')
  assert.equal(faceReturnPath('/go/living-civilization'), '/worlds/living-civilization')
  assert.equal(faceReturnPath('/go/living-forest?token=abc'), '/my-journey')
  assert.equal(faceReturnPath('/go/unknown'), '/my-journey')
})
