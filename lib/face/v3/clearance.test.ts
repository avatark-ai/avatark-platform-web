// AVK-FACE-V3-FINAL-02A H23: clearance enforcement (channel, placement, AssetVersion, rendition digest, origin,
// publication, revocation, missing, wrong channel, altered, untrusted). Only a synthetic test origin is ever trusted,
// and only inside this test.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { evaluatePlacementClearance, FACE_CLEARANCE_CHANNEL, FACE_CLEARANCE_USE, presentPlacement, requiredRenditionWidth, REVOKED_ASSET_VERSIONS, REVOKED_RECEIPT_IDS, type PlacementProjection } from './clearance.ts'
import { MEDIA_PLACEMENTS, placementFor } from './mediaPlacement.ts'
import { TRUSTED_MEDIA_ORIGINS } from './assets.ts'

const O = 'https://media.example.test'
const D1 = 'a'.repeat(64); const D2 = 'b'.repeat(64); const D3 = 'c'.repeat(64); const D4 = 'd'.repeat(64)
const good = (): PlacementProjection => ({
  requirementId: 'AVK-FACE-REQ-W01', assetVersionId: 'AV-1', clearanceReceiptId: 'CR-1',
  clearanceReceiptVerified: true, publicWebApproved: true, publicationVerified: true, revoked: false,
  mediaUrl: `${O}/w01.jpg`, mediaSha256: D1, altText: 'Forest at dawn',
  // FINAL-03 K14: a 2880 rendition added so the synthetic hero meets the placement minimum (ED-K14-1).
  renditions: [{ width: 780, url: `${O}/w01-780.jpg`, sha256: D2 }, { width: 1560, url: `${O}/w01-1560.jpg`, sha256: D3 }, { width: 2880, url: `${O}/w01-2880.jpg`, sha256: D4 }],
  clearance: { channel: FACE_CLEARANCE_CHANNEL, use: 'consumer', receiptId: 'CR-1', validity: { notBefore: '2026-01-01T00:00:00Z', notAfter: '2027-01-01T00:00:00Z' }, placementIds: ['PL-HOME-HERO-W01'], assetVersionId: 'AV-1',
    renditionDigests: { [`${O}/w01.jpg`]: D1, [`${O}/w01-780.jpg`]: D2, [`${O}/w01-1560.jpg`]: D3, [`${O}/w01-2880.jpg`]: D4 } },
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
  assert.equal(why({ ...good(), clearance: { ...good().clearance!, placementIds: ['PL-CARD-W03'] } }), 'placement-not-cleared')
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
  assert.match(home, /const cardPlacement = `PL-CARD-\$\{g05DesignFor\(w\.slug\)\?\.g05Code \?\? w\.code\}`/)
  assert.match(home, /<AssetFrame presentation=\{presentPlacement\(cardPlacement\)\}/)
  // WorldCard stays server-only markup: no gate bypass and no client import
  assert.doesNotMatch(card, /presentAsset\(|^import[^\n]*(AssetFrame|clearance)|^'use client'/m)
  assert.match(ideas, /presentPlacement\('PL-IDEAS-ENGINE-W13'\)/)
  const kinds = new Set(MEDIA_PLACEMENTS.map((p) => p.placementId.replace(/-W\d+$|-\d+$/, '')))
  assert.deepEqual([...kinds].sort(), ['PL-ATLAS-WATER', 'PL-CARD', 'PL-HOME-HERO', 'PL-HOME-SPOTLIGHT', 'PL-IDEAS-ENGINE'])
})

// AVK-FACE-V3-FINAL-02B J12: the directive's media-security matrix, one row per case, each mapped to the exact
// refusal (or, for the synthetic receipt, to the single passing shape). Each row is also a presentPlacement check:
// every refusal degrades to the labelled placeholder. No actual Face receipt exists on the host (J09), so the
// "actual receipt" row cannot be executed and is recorded as BLOCKED in 07-MEDIA-INTEGRATION-REGISTER.
test('CL-J12: media security matrix (missing approval, wrong channel/placement/version, altered digest, revoked, untrusted origin, no publication authority, valid synthetic receipt)', () => {
  const g = good(); const c = g.clearance!
  const rows: [string, PlacementProjection | null, string, string[], { revokedReceipts?: string[] }, string][] = [
    ['missing approval (no projection)', null, 'PL-HOME-HERO-W01', [O], {}, 'missing'],
    ['missing approval (no clearance)', { ...g, clearance: undefined }, 'PL-HOME-HERO-W01', [O], {}, 'no-clearance'],
    ['missing approval (receipt unverified)', { ...g, clearanceReceiptVerified: false }, 'PL-HOME-HERO-W01', [O], {}, 'base-gate'],
    ['wrong channel (CinemaK)', { ...g, clearance: { ...c, channel: 'CinemaK' } }, 'PL-HOME-HERO-W01', [O], {}, 'wrong-channel'],
    ['wrong channel (StreamK)', { ...g, clearance: { ...c, channel: 'StreamK' } }, 'PL-HOME-HERO-W01', [O], {}, 'wrong-channel'],
    ['wrong placement', g, 'PL-CARD-W03', [O], {}, 'wrong-requirement'],
    ['wrong placement (same requirement, placement not granted)', { ...g, clearance: { ...c, placementIds: ['PL-HOME-SPOTLIGHT-W05'] } }, 'PL-HOME-HERO-W01', [O], {}, 'placement-not-cleared'],
    ['wrong AssetVersion', { ...g, clearance: { ...c, assetVersionId: 'AV-2' } }, 'PL-HOME-HERO-W01', [O], {}, 'asset-version-mismatch'],
    ['altered digest', { ...g, mediaSha256: 'f'.repeat(64) }, 'PL-HOME-HERO-W01', [O], {}, 'digest-altered'],
    ['revoked (projection flag)', { ...g, revoked: true }, 'PL-HOME-HERO-W01', [O], {}, 'base-gate'],
    ['revoked (host receipt list)', g, 'PL-HOME-HERO-W01', [O], { revokedReceipts: ['CR-1'] }, 'revoked'],
    ['untrusted origin', g, 'PL-HOME-HERO-W01', ['https://cdn.example.test'], {}, 'base-gate'],
    ['missing publication authority', { ...g, publicationVerified: false }, 'PL-HOME-HERO-W01', [O], {}, 'base-gate'],
    ['missing public-web approval', { ...g, publicWebApproved: false }, 'PL-HOME-HERO-W01', [O], {}, 'base-gate'],
    ['valid synthetic receipt (test-only origin)', g, 'PL-HOME-HERO-W01', [O], {}, 'ok'],
  ]
  for (const [name, p, pl, origins, opts, expected] of rows) {
    assert.equal(why(p, pl, origins, [], opts), expected, name)
    // presentPlacement consults the build's own (empty) revocation lists, so rows that inject a host list are
    // evaluator-only; every other refusal must also degrade to the placeholder at the presentation layer.
    if (expected !== 'ok' && placementFor(pl) && !opts.revokedReceipts) assert.equal(presentPlacement(pl, p, origins, AT).kind, 'placeholder', name)
  }
  // The synthetic receipt passes only with the synthetic test origin; with this build's real allowlist it never renders.
  assert.equal(presentPlacement('PL-HOME-HERO-W01', g, TRUSTED_MEDIA_ORIGINS, AT).kind, 'placeholder')
})

test('CL-K14: the widest cleared rendition must reach the placement minimum (hero 2880, cards/Water/spotlight-desktop 1280, Engine/spotlight-tablet 1536)', () => {
  assert.equal(requiredRenditionWidth('PL-HOME-HERO-W01'), 2880)
  assert.equal(requiredRenditionWidth('PL-CARD-W03'), 1280)
  assert.equal(requiredRenditionWidth('PL-IDEAS-ENGINE-W13'), 1536)
  assert.equal(requiredRenditionWidth('PL-HOME-SPOTLIGHT-W05'), 1536)
  assert.equal(requiredRenditionWidth('PL-ATLAS-WATER-003'), 1280)
  const g = good(); const r = g.renditions!
  assert.equal(why({ ...g, renditions: [r[0]!, r[1]!] }), 'below-minimum-width') // 1560 < 2880, everything else valid
  assert.equal(why({ ...g, renditions: undefined }), 'below-minimum-width') // width unknown: refused
  assert.equal(why({ ...g, renditions: [{ ...r[2]!, width: 2879 }] }), 'below-minimum-width')
  assert.equal(why({ ...g, renditions: [r[2]!] }), 'ok')
})

test('CL-K16: the actual StudioK FACE-FINAL-ASSET-01 records (0 eligible) are refused for every placement, with the reason that blocks them', () => {
  const h = JSON.parse(readFileSync(join(process.cwd(), 'lib/face/v3/fixtures/studiok-face-final-asset-01.json'), 'utf8'))
  assert.equal(h.livingForestCandidates.length, 6)
  assert.deepEqual(h.livingForestCandidates.map((c: { dispositionFace: string }) => c.dispositionFace), ['RESTRICTED', 'RESTRICTED', 'RESTRICTED', 'RESTRICTED', 'REJECTED', 'REJECTED'])
  for (const c of h.livingForestCandidates) {
    // As handed off: a registered AssetVersion with no receipt, no publication, no Face rendition, no trusted origin.
    const asIs: PlacementProjection = { requirementId: 'AVK-FACE-REQ-W01', assetVersionId: c.assetVersionId, clearanceReceiptVerified: false, publicWebApproved: false, publicationVerified: false, revoked: false, altText: c.candidateId }
    for (const pl of MEDIA_PLACEMENTS) {
      assert.notEqual(why(asIs, pl.placementId, [...TRUSTED_MEDIA_ORIGINS]), 'ok')
      assert.equal(presentPlacement(pl.placementId, asIs, TRUSTED_MEDIA_ORIGINS, AT).kind, 'placeholder')
    }
    assert.equal(why(asIs, 'PL-HOME-HERO-W01'), 'base-gate')
    // Even granting every authority that does not exist (trusted signer, receipt, publication, origin), the receipt-v1
    // channels cannot name Face, and the masters (1672 / 1671 / 1918 wide) are below the hero minimum.
    const granted = (channel: string): PlacementProjection => ({ ...good(), assetVersionId: c.assetVersionId, mediaSha256: c.binarySha256,
      renditions: [{ width: c.width, url: `${O}/m.png`, sha256: c.binarySha256 }],
      clearance: { ...good().clearance!, channel, assetVersionId: c.assetVersionId, renditionDigests: { [`${O}/w01.jpg`]: c.binarySha256, [`${O}/m.png`]: c.binarySha256 } } })
    for (const ch of ['WorldK', 'CinemaK', 'StreamK']) assert.equal(why(granted(ch)), 'wrong-channel', `${c.candidateId} ${ch}`)
    assert.equal(why(granted(FACE_CLEARANCE_CHANNEL)), 'below-minimum-width', c.candidateId)
    // the 480 px Asset Library thumbnail is not a Face rendition either
    assert.ok(c.renditions.every((r: { width: number }) => r.width < 780))
  }
  // other worlds: no AssetVersion exists except the W03 reference (registered under W01, not a W03 asset)
  assert.deepEqual(h.otherWorlds.filter((o: { assetVersions: number }) => o.assetVersions > 0).map((o: { requirementId: string }) => o.requirementId), ['AVK-FACE-REQ-W03'])
})
