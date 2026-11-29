import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  ASSET_REQUIREMENTS, IMAGE_MAX_ATTEMPTS, LOCAL_ASSET_PREFIX, PLACEHOLDER_LABEL, TRUSTED_MEDIA_ORIGINS,
  canRetryImage, isApprovedAsset, nextImageState, presentAsset, requirementFor, validateMediaUrl,
  type VerifiedAssetProjection,
} from './assets.ts'

const ORIGIN = 'https://media.example-approved.test'
const ok: VerifiedAssetProjection = {
  requirementId: 'AVK-FACE-REQ-W01',
  assetVersionId: 'av-1',
  clearanceReceiptId: 'cr-1',
  clearanceReceiptVerified: true,
  publicWebApproved: true,
  publicationVerified: true,
  revoked: false,
  mediaUrl: `${ORIGIN}/w01.avif`,
  altText: 'Living Forest',
}

test('A-1: eighteen G05 requirements (15 worlds + 3 water), unique ids', () => {
  assert.equal(ASSET_REQUIREMENTS.length, 18)
  assert.equal(new Set(ASSET_REQUIREMENTS.map((r) => r.requirementId)).size, 18)
  assert.equal(requirementFor({ slug: 'living-forest' }), 'AVK-FACE-REQ-W01')
  assert.equal(requirementFor({ slug: 'living-forge' }), 'AVK-FACE-REQ-W04', 'G05 id resolved by world, not by WorldK code (Forge is WorldK W07)')
  assert.equal(requirementFor({ atlasId: 'ATLAS-WATER-003' }), 'AVK-FACE-REQ-WATER-003')
  assert.equal(requirementFor({ slug: 'nope' }), null)
})

test('A-2: no trusted origin is authorised in this build, so every requirement is a placeholder', () => {
  assert.deepEqual(TRUSTED_MEDIA_ORIGINS, [])
  assert.equal(isApprovedAsset(ok), false)
  for (const r of ASSET_REQUIREMENTS) {
    const p = presentAsset(r.requirementId)
    assert.equal(p.kind, 'placeholder')
    assert.equal(p.kind === 'placeholder' && p.label, PLACEHOLDER_LABEL)
  }
})

test('A-3: strict approval needs every flag literally true, ids present, not revoked, known requirement', () => {
  assert.equal(isApprovedAsset(ok, [ORIGIN]), true)
  const bad: Partial<VerifiedAssetProjection>[] = [
    { clearanceReceiptVerified: false }, { publicWebApproved: false }, { publicationVerified: false }, { revoked: true },
    { assetVersionId: '' }, { assetVersionId: '  ' }, { clearanceReceiptId: undefined }, { requirementId: 'AVK-FACE-REQ-W99' },
    { clearanceReceiptVerified: 'true' as unknown as boolean }, { revoked: undefined as unknown as boolean },
  ]
  for (const b of bad) assert.equal(isApprovedAsset({ ...ok, ...b }, [ORIGIN]), false, JSON.stringify(b))
  assert.equal(isApprovedAsset(null, [ORIGIN]), false)
})

test('A-4: parsed media-origin validation rejects look-alikes and unsafe forms', () => {
  const reject = [
    `${ORIGIN}.evil.test/a.png`, 'http://media.example-approved.test/a.png', `//media.example-approved.test/a.png`,
    '/\\evil.test/a', `https://user:pw@media.example-approved.test/a.png`, `${ORIGIN}:8443/a.png`, `${ORIGIN}/a.png#x`,
    ` ${ORIGIN}/a.png`, 'javascript:alert(1)', 'data:image/png;base64,AA', '/auth/broker/start', '/face-assets/../auth',
    '/face-assets/%2e%2e/x', '/face-assets/a.png?x=1', 'https://evil.test/a.png', '', 42,
  ]
  for (const r of reject) assert.equal(validateMediaUrl(r, [ORIGIN]), null, String(r))
  assert.equal(validateMediaUrl(`${ORIGIN}/a.png`, [ORIGIN]), `${ORIGIN}/a.png`)
  assert.equal(validateMediaUrl(`${LOCAL_ASSET_PREFIX}w01.avif`), '/face-assets/w01.avif')
})

test('A-5: a projection for another requirement never renders on this surface', () => {
  assert.equal(presentAsset('AVK-FACE-REQ-W02', ok, [ORIGIN]).kind, 'placeholder')
  assert.equal(presentAsset('AVK-FACE-REQ-W01', ok, [ORIGIN]).kind, 'approved')
})

test('A-6: image failure allows exactly one bounded retry, then stays failed', () => {
  let s = { attempt: 1, status: 'loading' as const } as ReturnType<typeof nextImageState>
  s = nextImageState(s, 'error')
  assert.equal(canRetryImage(s), true)
  s = nextImageState(s, 'retry')
  assert.deepEqual(s, { attempt: 2, status: 'loading' })
  s = nextImageState(s, 'error')
  assert.equal(canRetryImage(s), false)
  assert.deepEqual(nextImageState(s, 'retry'), s, 'no retry past IMAGE_MAX_ATTEMPTS')
  assert.equal(IMAGE_MAX_ATTEMPTS, 2)
  assert.deepEqual(nextImageState({ attempt: 1, status: 'loaded' }, 'retry'), { attempt: 1, status: 'loaded' })
})
