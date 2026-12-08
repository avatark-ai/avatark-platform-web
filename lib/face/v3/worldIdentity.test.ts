import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, existsSync } from 'node:fs'
import { WORLDS } from '../registry/catalogue.ts'
import { WORLDK_WORLD_SLUG_DIGEST } from './worldNarratives.ts'
import { RATIFIED_CROSSWALK, RATIFIED_GATEWAYS, crossPlatformJoinKey, gatewayPresentable } from './worldIdentity.ts'
import { MEDIA_PLACEMENTS } from './mediaPlacement.ts'

test('WI-1: the Face catalogue snapshot already carries the four ratified gateway identities', () => {
  for (const [slug, g] of Object.entries(RATIFIED_GATEWAYS)) assert.equal(WORLDS.find((w) => w.slug === slug)?.gatewayName, g.gateway, slug)
  assert.equal(RATIFIED_CROSSWALK.worldRegistrySha256, WORLDK_WORLD_SLUG_DIGEST)
})

test('WI-2: Mauna Mandala is retained but not presentable as final (pending Stillness Canon review)', () => {
  assert.equal(gatewayPresentable('living-stillness'), false)
  for (const s of ['living-forest', 'living-sea', 'living-symphony']) assert.equal(gatewayPresentable(s), true)
  assert.equal(gatewayPresentable('living-vrindavan'), false, 'unresolved gateways (OD-WR-01) are not presentable')
})

test('WI-3: join on slug only; bare and namespaced codes are refused (J-1)', () => {
  assert.equal(crossPlatformJoinKey({ slug: 'living-stillness', code: 'W04' }), 'living-stillness')
  for (const r of [{ code: 'W04' }, { slug: 'W07' }, { slug: 'worldk:W04' }, { slug: 'g05:W07' }, { slug: 'Living-Forest' }, {}]) assert.equal(crossPlatformJoinKey(r), null)
})

test('WI-4: media placement ids keep the historical G05 requirement codes (Stillness = g05:W07)', () => {
  assert.ok(MEDIA_PLACEMENTS.some((p) => p.placementId === 'PL-CARD-W07' && p.requirementId === 'AVK-FACE-REQ-W07'))
})

// WI-R: against the actual ratified crosswalk + Face gateway manifest (env-gated: WorldK lane report directory).
const DIR = process.env.WORLDK_RATIFICATION_DIR
test('WI-R: ratified crosswalk and Face gateway manifest agree with Face, slug for slug', { skip: !DIR || !existsSync(String(DIR)) }, () => {
  const read = (p: string, sha: string) => { const b = readFileSync(`${DIR}/${p}`); assert.equal(createHash('sha256').update(b).digest('hex'), sha, p); return JSON.parse(b.toString('utf8')) }
  const cw = read('registry/world-identity-crosswalk.ratified.1.0.0.json', RATIFIED_CROSSWALK.sha256)
  const gm = read('manifests/worldk-to-face-identity-gateway-manifest.1.0.0.json', RATIFIED_CROSSWALK.faceGatewayManifestSha256)
  assert.equal(cw.joinKey, 'slug'); assert.equal(cw.worldRegistrySha256, WORLDK_WORLD_SLUG_DIGEST)
  assert.deepEqual(cw.worlds.map((w: { slug: string }) => w.slug).sort(), WORLDS.map((w) => w.slug).sort())
  for (const w of cw.worlds) assert.equal(WORLDS.find((x) => x.slug === w.slug)?.gatewayName, w.gatewayName, w.slug)
  for (const [slug, g] of Object.entries(RATIFIED_GATEWAYS)) {
    const m = gm.worlds.find((x: { slug: string }) => x.slug === slug)
    assert.equal(m.gatewayIdentity, g.gateway); assert.equal(m.gatewayDisposition, g.disposition, slug)
  }
})
