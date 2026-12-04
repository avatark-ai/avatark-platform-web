// AVK-FACE-V3-FINAL-02A H23: clearance enforcement (channel, placement, AssetVersion, rendition digest, origin,
// publication, revocation, missing, wrong channel, altered, untrusted). Only a synthetic test origin is ever trusted,
// and only inside this test.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { evaluatePlacementClearance, FACE_CLEARANCE_CHANNEL, FACE_CLEARANCE_USE, presentPlacement, REVOKED_ASSET_VERSIONS, REVOKED_RECEIPT_IDS, type PlacementProjection } from './clearance.ts'
import { MEDIA_PLACEMENTS } from './mediaPlacement.ts'
import { TRUSTED_MEDIA_ORIGINS } from './assets.ts'

const O = 'https://media.example.test'
const D1 = 'a'.repeat(64); const D2 = 'b'.repeat(64); const D3 = 'c'.repeat(64)
const good = (): PlacementProjection => ({
  requirementId: 'AVK-FACE-REQ-W01', assetVersionId: 'AV-1', clearanceReceiptId: 'CR-1',
  clearanceReceiptVerified: true, publicWebApproved: true, publicationVerified: true, revoked: false,
  mediaUrl: `${O}/w01.jpg`, mediaSha256: D1, altText: 'Forest at dawn',
  renditions: [{ width: 780, url: `${O}/w01-780.jpg`, sha256: D2 }, { width: 1560, url: `${O}/w01-1560.jpg`, sha256: D3 }],
  clearance: { channel: FACE_CLEARANCE_CHANNEL, use: 'consumer', receiptId: 'CR-1', validity: { notBefore: '2026-01-01T00:00:00Z', notAfter: '2027-01-01T00:00:00Z' }, placementIds: ['PL-HOME-HERO-W01'], assetVersionId: 'AV-1',
    renditionDigests: { [`${O}/w01.jpg`]: D1, [`${O}/w01-780.jpg`]: D2, [`${O}/w01-1560.jpg`]: D3 } },
})
const AT = Date.parse('2026-12-04T00:00:00Z') // fixed evaluation time inside the synthetic window
const why = (p: PlacementProjection | null, pl = 'PL-HOME-HERO-W01', origins = [O], rev: string[] = [], opts: { at?: number; revokedReceipts?: string[] } = {}) => {
  const d = evaluatePlacementClearance(pl, p, origins, rev, { at: AT, ...opts }); return d.ok ? 'ok' : d.reason
}

test('CL-0: this build trusts no origin and has revoked nothing, so every placement is a placeholder', () => {
  assert.deepEqual([...TRUSTED_MEDIA_ORIGINS], []); assert.deepEqual([...REVOKED_ASSET_VERSIONS], [])
  for (const pl of MEDIA_PLACEMENTS) {
    assert.equal(presentPlacement(pl.placementId).kind, 'placeholder')
    assert.equal(presentPlacement(pl.placementId, good()).kind, 'placeholder') // even a fully cleared projection: no trusted origin
  }
})

test('CL-1: a complete Face clearance for the exact placement, version and digests is the only passing shape', () => {
  assert.equal(why(good()), 'ok')
  const pres = presentPlacement('PL-HOME-HERO-W01', good(), [O], AT)
  assert.equal(pres.kind, 'approved')
})

test('CL-2: missing projection, unknown placement, projection for another requirement', () => {
  assert.equal(why(null), 'missing')
  assert.equal(why(good(), 'PL-NOPE'), 'unknown-placement')
  assert.equal(why({ ...good(), requirementId: 'AVK-FACE-REQ-W05' }), 'wrong-requirement')
  assert.throws(() => presentPlacement('PL-NOPE'))
})

test('CL-3: base gate still applies: untrusted origin, publication unverified, receipt unverified, revoked flag', () => {
  assert.equal(why(good(), 'PL-HOME-HERO-W01', []), 'base-gate')
  assert.equal(why(good(), 'PL-HOME-HERO-W01', ['https://media.example.test.evil.test']), 'base-gate')
  assert.equal(why({ ...good(), publicationVerified: false }), 'base-gate')
  assert.equal(why({ ...good(), clearanceReceiptVerified: false }), 'base-gate')
  assert.equal(why({ ...good(), revoked: true }), 'base-gate')
})

test('CL-4: host revocation list refuses a projection that still claims revoked=false', () => {
  assert.equal(why(good(), 'PL-HOME-HERO-W01', [O], ['AV-1']), 'revoked')
})

test('CL-5: channel: CinemaK, StreamK or any non-Face clearance never authorises Face use', () => {
  for (const channel of ['cinemak', 'streamk', 'cinemak-public', 'streamk-broadcast', 'studiok-internal', 'avatark-face-preview', '', 'AVATARK-FACE-PUBLIC-WEB']) {
    assert.equal(why({ ...good(), clearance: { ...good().clearance!, channel } }), 'wrong-channel', channel)
  }
  assert.equal(why({ ...good(), clearance: undefined }), 'no-clearance')
})

test('CL-6: placement: clearance for another placement (even of the same world) does not transfer', () => {
  assert.equal(why({ ...good(), clearance: { ...good().clearance!, placementIds: ['PL-CARD-W02'] } }), 'placement-not-cleared')
  assert.equal(why({ ...good(), clearance: { ...good().clearance!, placementIds: [] } }), 'placement-not-cleared')
})

test('CL-7: AssetVersion: clearance for a different version is refused', () => {
  assert.equal(why({ ...good(), assetVersionId: 'AV-2' }), 'asset-version-mismatch')
})

test('CL-8: rendition digest: missing, malformed, unrecorded or altered digests are refused', () => {
  assert.equal(why({ ...good(), mediaSha256: undefined }), 'digest-missing')
  assert.equal(why({ ...good(), mediaSha256: 'A'.repeat(64) }), 'digest-missing')
  const r = good().renditions!
  assert.equal(why({ ...good(), renditions: [{ ...r[0]!, sha256: undefined }, r[1]!] }), 'digest-missing')
  assert.equal(why({ ...good(), renditions: [r[0]!, { width: 1560, url: `${O}/w01-1560-new.jpg`, sha256: D3 }] }), 'digest-missing')
  assert.equal(why({ ...good(), mediaSha256: D2 }), 'digest-altered')
  assert.equal(why({ ...good(), renditions: [{ ...r[0]!, sha256: D3 }, r[1]!] }), 'digest-altered')
  // prototype keys never satisfy a lookup
  assert.equal(why({ ...good(), mediaUrl: `${O}/w01.jpg`, clearance: { ...good().clearance!, renditionDigests: Object.create({ [`${O}/w01.jpg`]: D1 }) } }), 'digest-missing')
})

test('CL-9: every rendered placement goes through presentPlacement (no surface bypasses the placement gate)', () => {
  const root = process.cwd()
  const home = readFileSync(join(root, 'components/face/home/ConsumerHomePage.tsx'), 'utf8')
  const ideas = readFileSync(join(root, 'app/(consumer)/ideas/page.tsx'), 'utf8')
  for (const s of [home, ideas]) assert.doesNotMatch(s, /presentAsset\(/)
  assert.match(home, /presentPlacement\(heroPlacement\.placementId\)/)
  assert.match(home, /presentPlacement\('PL-HOME-SPOTLIGHT-W05'\)/)
  assert.match(ideas, /presentPlacement\(`PL-ATLAS-WATER-\$\{d\.atlasId\.slice\(-3\)\}`\)/)
})

// AVK-FACE-V3-FINAL-02B J10: convergence with studiok.clearance-receipt.v1 (use, receipt binding, receipt revocation, validity).
test('CL-J10-1: only the StudioK `consumer` use authorises Face; internal_review, preview or anything else is refused', () => {
  assert.equal(FACE_CLEARANCE_USE, 'consumer')
  for (const use of ['internal_review', 'preview', 'Consumer', '', 'consumer ']) assert.equal(why({ ...good(), clearance: { ...good().clearance!, use } }), 'wrong-use', use)
})

test('CL-J10-2: the clearance must name the exact verified receipt; a missing, empty or different receipt id is refused', () => {
  assert.equal(why({ ...good(), clearance: { ...good().clearance!, receiptId: 'CR-2' } }), 'receipt-mismatch')
  assert.equal(why({ ...good(), clearance: { ...good().clearance!, receiptId: '' }, clearanceReceiptId: '' }), 'base-gate') // empty ids already fail the base gate
  assert.equal(why({ ...good(), clearance: { ...good().clearance!, receiptId: undefined as unknown as string } }), 'receipt-mismatch')
})

test('CL-J10-3: a revoked receipt is refused even when the version is not revoked; this build revokes nothing', () => {
  assert.deepEqual([...REVOKED_RECEIPT_IDS], [])
  assert.equal(why(good(), 'PL-HOME-HERO-W01', [O], [], { revokedReceipts: ['CR-1'] }), 'revoked')
  assert.equal(why(good(), 'PL-HOME-HERO-W01', [O], [], { revokedReceipts: ['CR-9'] }), 'ok')
})

test('CL-J10-4: validity window: not yet valid, expired (boundary exclusive), malformed or inverted windows are refused', () => {
  const w = (notBefore: string, notAfter: string) => ({ ...good(), clearance: { ...good().clearance!, validity: { notBefore, notAfter } } })
  assert.equal(why(w('2026-12-05T00:00:00Z', '2027-01-01T00:00:00Z')), 'not-yet-valid')
  assert.equal(why(w('2026-01-01T00:00:00Z', '2026-12-03T23:59:59Z')), 'expired')
  assert.equal(why(w('2026-01-01T00:00:00Z', '2026-12-04T00:00:00Z')), 'expired')
  assert.equal(why(w('2026-12-04T00:00:00Z', '2027-01-01T00:00:00Z')), 'ok')
  assert.equal(why(w('not a date', '2027-01-01T00:00:00Z')), 'validity-invalid')
  assert.equal(why(w('2027-01-01T00:00:00Z', '2026-01-01T00:00:00Z')), 'validity-invalid')
  assert.equal(why({ ...good(), clearance: { ...good().clearance!, validity: undefined as unknown as { notBefore: string; notAfter: string } } }), 'validity-invalid')
  assert.equal(why(good(), 'PL-HOME-HERO-W01', [O], [], { at: NaN }), 'validity-invalid')
  // presentPlacement honours the same window: an expired clearance degrades to the labelled placeholder
  assert.equal(presentPlacement('PL-HOME-HERO-W01', good(), [O], Date.parse('2027-06-01T00:00:00Z')).kind, 'placeholder')
})

test('CL-J11: every defined priority placement is wired through presentPlacement on its surface (none defined but unrendered)', () => {
  const root = process.cwd()
  const home = readFileSync(join(root, 'components/face/home/ConsumerHomePage.tsx'), 'utf8')
  const ideas = readFileSync(join(root, 'app/(consumer)/ideas/page.tsx'), 'utf8')
  const card = readFileSync(join(root, 'components/face/worlds/WorldCard.tsx'), 'utf8')
  assert.match(home, /placementId=\{placementFor\(`PL-CARD-\$\{w\.code\}`\) \? `PL-CARD-\$\{w\.code\}` : undefined\}/)
  assert.match(card, /presentPlacement\(placementId\)/)
  assert.doesNotMatch(card, /presentAsset\(/)
  assert.match(ideas, /presentPlacement\('PL-IDEAS-ENGINE-W13'\)/)
  const kinds = new Set(MEDIA_PLACEMENTS.map((p) => p.placementId.replace(/-W\d+$|-\d+$/, '')))
  assert.deepEqual([...kinds].sort(), ['PL-ATLAS-WATER', 'PL-CARD', 'PL-HOME-HERO', 'PL-HOME-SPOTLIGHT', 'PL-IDEAS-ENGINE'])
})
