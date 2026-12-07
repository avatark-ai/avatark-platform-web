// AVK-FACE-V3-FINAL-02A H06/H22/H23: placement guidance and fail-closed rendition gating.
import test from 'node:test'
import assert from 'node:assert/strict'
import { MEDIA_PLACEMENTS, placementFor } from './mediaPlacement.ts'
import { ASSET_REQUIREMENTS, TRUSTED_MEDIA_ORIGINS, isApprovedAsset, presentAsset, validRenditions, type VerifiedAssetProjection } from './assets.ts'

const ORIGIN = 'https://media.example-approved.test'
const base: VerifiedAssetProjection = {
  requirementId: 'AVK-FACE-REQ-W01', assetVersionId: 'av-1', clearanceReceiptId: 'cr-1', clearanceReceiptVerified: true,
  publicWebApproved: true, publicationVerified: true, revoked: false, mediaUrl: `${ORIGIN}/w01-1440.avif`, altText: 'Living Forest',
}

test('MP-1: priority placements use historical G05 requirement ids, in directive order', () => {
  const ids = new Set(ASSET_REQUIREMENTS.map((r) => r.requirementId))
  for (const p of MEDIA_PLACEMENTS) assert.ok(ids.has(p.requirementId), p.placementId)
  assert.deepEqual(MEDIA_PLACEMENTS.map((p) => p.requirementId), [
    // OWNER-REVIEW-01 OR09: owner-featured cards Sea (G05 W03) and Stillness (G05 W07) replace Vrindavan / Civilization.
    'AVK-FACE-REQ-W01', 'AVK-FACE-REQ-W05', 'AVK-FACE-REQ-W03', 'AVK-FACE-REQ-W07', 'AVK-FACE-REQ-W13',
    'AVK-FACE-REQ-WATER-001', 'AVK-FACE-REQ-WATER-002', 'AVK-FACE-REQ-WATER-003',
  ])
  assert.equal(new Set(MEDIA_PLACEMENTS.map((p) => p.placementId)).size, MEDIA_PLACEMENTS.length)
})

test('MP-2: every placement has desktop/tablet/mobile crops; the hero carries text so it is flagged for scrim + contrast', () => {
  for (const p of MEDIA_PLACEMENTS) for (const bp of ['desktop', 'tablet', 'mobile'] as const) {
    assert.match(p.crops[bp].aspect, /^\d+ \/ \d+$/); assert.match(p.crops[bp].focal, /^\d+% \d+%$/); assert.ok(p.crops[bp].minRenditionWidth >= 780)
  }
  const hero = placementFor('PL-HOME-HERO-W01')!
  assert.equal(hero.textOverlay, true); assert.equal(hero.crops.desktop.minRenditionWidth, 2880) // FINAL-02B J11: 2 x 1440 CSS px (was 2560, below its own rule)
  assert.equal(placementFor('nope'), null)
})

test('MP-3: in this build every placement resolves to the labelled placeholder (no trusted origin, no projection)', () => {
  assert.equal(TRUSTED_MEDIA_ORIGINS.length, 0)
  for (const p of MEDIA_PLACEMENTS) assert.equal(presentAsset(p.requirementId).kind, 'placeholder')
  assert.equal(presentAsset('AVK-FACE-REQ-W01', base).kind, 'placeholder', 'approved-looking projection without a trusted origin')
})

test('MP-4: renditions are validated fail-closed and produce a srcset only when every one is valid', () => {
  const T = [ORIGIN]
  const good = { ...base, renditions: [{ width: 780, url: `${ORIGIN}/w01-780.avif` }, { width: 2560, url: `${ORIGIN}/w01-2560.avif` }] }
  const p = presentAsset('AVK-FACE-REQ-W01', good, T)
  assert.equal(p.kind, 'approved')
  assert.equal(p.kind === 'approved' && p.srcSet, `${ORIGIN}/w01-780.avif 780w, ${ORIGIN}/w01-2560.avif 2560w`)
  assert.equal(validRenditions(undefined, T), '')
  for (const bad of [
    [{ width: 780, url: 'https://evil.test/x.avif' }],
    [{ width: 780, url: `${ORIGIN}/a.avif` }, { width: 780, url: `${ORIGIN}/b.avif` }],
    [{ width: 12.5, url: `${ORIGIN}/a.avif` }],
    [{ width: 99, url: `${ORIGIN}/a.avif` }],
    [],
    [{ width: 780, url: 'http://media.example-approved.test/a.avif' }],
  ]) {
    assert.equal(isApprovedAsset({ ...base, renditions: bad }, T), false, JSON.stringify(bad))
    assert.equal(presentAsset('AVK-FACE-REQ-W01', { ...base, renditions: bad }, T).kind, 'placeholder')
  }
})

// AVK-FACE-V3-FINAL-02B J11: the guidance must describe the frames the build renders. Reference measurements (CSS px,
// Chromium, c58323d, evidence J11-placement-frames.json); the browser suite f02b B-M3 re-measures them live.
const MEASURED: Record<string, Record<'mobile' | 'tablet' | 'desktop', [number, number]>> = {
  'PL-HOME-HERO-W01': { mobile: [390, 867], tablet: [768, 738], desktop: [1440, 828] },
  'PL-HOME-SPOTLIGHT-W05': { mobile: [356, 223], tablet: [702, 439], desktop: [615, 560] },
  // OWNER-REVIEW-01 OR09: two cards per row from 768 (measured on the candidate; f02b B-M3 re-measures live).
  'PL-CARD-W03': { mobile: [356, 223], tablet: [343, 214], desktop: [592, 370] },
  'PL-CARD-W07': { mobile: [356, 223], tablet: [343, 214], desktop: [592, 370] },
  'PL-IDEAS-ENGINE-W13': { mobile: [358, 224], tablet: [704, 440], desktop: [490, 306] },
  'PL-ATLAS-WATER-001': { mobile: [324, 182], tablet: [312, 176], desktop: [358, 201] },
  'PL-ATLAS-WATER-002': { mobile: [324, 182], tablet: [312, 176], desktop: [358, 201] },
  'PL-ATLAS-WATER-003': { mobile: [324, 182], tablet: [312, 176], desktop: [358, 201] },
}
test('MP-J11: every crop aspect is within 6 % of the measured frame, and every minimum rendition covers 2x its CSS width', () => {
  assert.deepEqual(Object.keys(MEASURED).sort(), MEDIA_PLACEMENTS.map((p) => p.placementId).sort())
  for (const p of MEDIA_PLACEMENTS) for (const bp of ['mobile', 'tablet', 'desktop'] as const) {
    const [w, h] = MEASURED[p.placementId][bp]
    const [a, b] = p.crops[bp].aspect.split('/').map(Number)
    const dev = Math.abs((w / h) / (a / b) - 1)
    assert.ok(dev <= 0.06, `${p.placementId} ${bp}: guidance ${p.crops[bp].aspect} vs measured ${w}x${h} (${(dev * 100).toFixed(1)} %)`)
    assert.ok(p.crops[bp].minRenditionWidth >= 2 * w, `${p.placementId} ${bp}: min rendition ${p.crops[bp].minRenditionWidth} < 2 x ${w}`)
  }
})
