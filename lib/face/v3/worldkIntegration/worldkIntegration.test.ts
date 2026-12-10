/* eslint-disable @typescript-eslint/no-explicit-any -- free-form JSON fixtures are deep-cloned and mutated in tests */
// AVK-FACE-WORLDK-INTEGRATION-01: FI02 governance crosswalk, FI03/FI04 projection intake, FI05 F-WI-01 independent
// tests, FI06 Traditional/Contemporary separation. AVK-FACE-WORLDK-INTEGRATION-02 (FI12) updated the pin assertions: 0.5.0 is
// pinned (OD-PQ-02) and 0.4.0 is the rollback; the FI09–FI16 tests are in worldkIntegration02.test.ts. Env-gated real-artefact checks:
//   WORLDK_WI_REPORT     AVK-WORLDK-STILLNESS-INTEGRATION-01 report (projection 0.4.0, NOT the authorised handoff)
//   WORLDK_PQ_HANDOFF    AVK-WORLDK-PROJECTION-QUALIFICATION-01 handoff dir (manifest.json + projection) — FI04
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { classificationCodes, WORLDK_CLASSIFICATION_REGISTER } from '../classificationResolution.ts'
import { LIVING_FOREST_GOVERNED_PROJECTION, LIVING_FOREST_GOVERNED_PROJECTION_PIN } from '../livingForestChapters.ts'
import { approveSynthetic } from '../testing/syntheticApprovals.ts'
import { verifyProjectionHandoff, manifestFromWorldKExport, WORLDK_EXPORT_MANIFEST_SCHEMA, AUTHORIZED_HANDOFF_ID, AUTHORIZED_PRODUCER, AUTHORIZED_REPIN_VERSIONS } from './projectionIntake.ts'
import { worldStoriesSections, sectionOf } from './storiesSections.ts'
import { WORLD_NARRATIVE_PROJECTION } from '../worldStories.ts'
import crosswalk from './owner-decision-crosswalk.1.0.0.json' with { type: 'json' }

const clone = (x: unknown): any => JSON.parse(JSON.stringify(x))
const sha = (b: string | Buffer) => createHash('sha256').update(b).digest('hex')
const RULING = WORLDK_CLASSIFICATION_REGISTER.decisions.flatMap((d) => d.rulings as any[]).find((r) => r.narrativeId === 'nar:ramayana')!
const ADAPT = RULING.adaptation
const FOREST = 'living-forest'

/** A 0.4.0-shaped projection built in memory from the pinned projection plus the ruling's adaptation. Never pinned. */
function doc040(mut: (d: any, n: any) => void = () => {}) {
  const d = clone(LIVING_FOREST_GOVERNED_PROJECTION)
  const n = d.worlds.find((w: any) => w.world === FOREST).narratives[0]
  n.adaptation = clone(ADAPT)
  d.governance.contract = 'worldk-governed-narrative-projection/1.0.0'
  d.governance.documentVersion = '0.4.0'
  d.governance.classification = { narrativeId: n.id, kind: n.kind, adaptation: clone(ADAPT), ruledBy: 'CC-AM-05' }
  mut(d, n)
  return JSON.stringify(d)
}
const manifest = (bytes: string, over: Record<string, unknown> = {}) => ({ handoffId: AUTHORIZED_HANDOFF_ID, producer: AUTHORIZED_PRODUCER, schema: 'worldk-face-narrative-projection/0.2.0', documentVersion: '0.4.0', sha256: sha(bytes), sourceCommit: '851ef98', ...over })
const intake = (mut?: (d: any, n: any) => void, over?: Record<string, unknown>) => { const b = doc040(mut); return verifyProjectionHandoff(manifest(b, over), b) }

// ---------- FI02 ----------
test('FI02: twelve owner decisions, wording verbatim from the recorded source; cited set exactly CC-OD01–06 + CC-OD12; OD-PQ-02 not applied', () => {
  assert.equal(crosswalk.decisions.length, 12)
  assert.deepEqual(crosswalk.decisions.map((d) => d.id), Array.from({ length: 12 }, (_, i) => `CC-OD${String(i + 1).padStart(2, '0')}`))
  assert.deepEqual(crosswalk.decisions.filter((d) => d.citedByDirective).map((d) => d.id), ['CC-OD01', 'CC-OD02', 'CC-OD03', 'CC-OD04', 'CC-OD05', 'CC-OD06', 'CC-OD12'])
  for (const d of crosswalk.decisions) { assert.equal(typeof d.wording, 'string'); assert.equal(d.wordingStatus, 'VERBATIM_FROM_WORLDK_RECORD') }
  assert.equal(crosswalk.decisions[4].wording, 'Authorize restricted Face integration with WorldK projection 0.4.0, subject to regression.')
  assert.match(crosswalk.wordingSource.fileSha256, /^[0-9a-f]{64}$/)
  assert.match(crosswalk.supplementalWorldKDecisions.faceStanding['OD-PQ-02'], /NOT applied/)
  assert.equal(crosswalk.publicationAuthorized, false)
  for (const id of ['OD-H-01', 'OD-CR-03', 'OD-CR-07', 'OD-WI-01']) assert.ok(crosswalk.preservedOpenDecisions.ids.includes(id), id)
})

// ---------- FI03 / FI04 ----------
test('FI03: a conforming 0.4.0 handoff from the authorised source is ACCEPT_FOR_REPIN, and intake never re-pins', () => {
  const r = intake()
  assert.deepEqual(r.codes, [])
  assert.equal(r.decision, 'ACCEPT_FOR_REPIN')
  assert.equal(r.repinned, false)
  assert.deepEqual(AUTHORIZED_REPIN_VERSIONS, ['0.4.0', '0.5.0'])
  assert.equal(r.authority, 'CC-OD05')
})

test('FI03: source authority, producer, digest, schema identity, synthetic, contract and version are each enforced', () => {
  const cases: [string, ReturnType<typeof intake>][] = [
    ['HANDOFF_SOURCE_NOT_AUTHORIZED', intake(undefined, { handoffId: 'AVK-WORLDK-STILLNESS-INTEGRATION-01' })],
    ['PRODUCER_NOT_AUTHORIZED', intake(undefined, { producer: 'face' })],
    ['DIGEST_MISMATCH', intake(undefined, { sha256: '0'.repeat(64) })],
    ['DIGEST_FORMAT_INVALID', intake(undefined, { sha256: 'abc' })],
    ['SOURCE_COMMIT_INVALID', intake(undefined, { sourceCommit: 'main' })],
    ['MANIFEST_MISSING_FIELD', intake(undefined, { sourceCommit: undefined })],
    ['SCHEMA_IDENTITY_MISMATCH', intake((d) => { d.schema = 'worldk-face-narrative-projection/0.1.0' }, { schema: 'worldk-face-narrative-projection/0.1.0' })],
    ['MANIFEST_SCHEMA_MISMATCH', intake(undefined, { schema: 'worldk-face-narrative-projection/0.1.0' })],
    ['SYNTHETIC_PAYLOAD', intake((d) => { d.synthetic = true })],
    ['GOVERNANCE_CONTRACT_MISMATCH', intake((d) => { delete d.governance.contract })],
    ['VERSION_MISMATCH', intake(undefined, { documentVersion: '0.3.0' })],
    ['GOVERNANCE_STATE_RAISED', intake((d) => { d.governance.publicNarrative = true })],
    ['GOVERNANCE_STATE_RAISED', intake((d) => { d.governance.mode = 'PRODUCTION' })],
    ['NO_NARRATIVES', intake((d) => { for (const w of d.worlds) w.narratives = [] })],
  ]
  for (const [code, r] of cases) { assert.equal(r.decision, 'REFUSED', code); assert.ok((r.codes as string[]).includes(code), `${code}: ${r.codes}`) }
  const nj = verifyProjectionHandoff(manifest('{not json'), '{not json')
  assert.equal(nj.decision, 'REFUSED'); assert.ok(nj.codes.includes('NOT_JSON'))
  const bad = Buffer.from([0x7b, 0xff, 0x7d])
  assert.ok(verifyProjectionHandoff({ ...manifest(''), sha256: sha(bad) }, bad).codes.includes('NOT_JSON'))
})

test('FI04: a different, otherwise valid version is REQUIRES_AUTHORIZATION — never a silent re-pin', () => {
  // FI12: 0.5.0 now has an authority (OD-PQ-02) and a bound register, so it is covered in worldkIntegration02.test.ts.
  for (const v of ['0.4.1', '0.6.0', '1.0.0']) {
    const r = intake((d) => { d.governance.documentVersion = v }, { documentVersion: v })
    assert.deepEqual(r.codes, [], v)
    assert.equal(r.decision, 'REQUIRES_AUTHORIZATION', v)
  }
})

test('FI04 (as of FI12): the FI04 pin — 0.4.0 handoff bytes under CC-OD05 — is now the recorded rollback; 0.3.0 kept as lineage', () => {
  const rb = LIVING_FOREST_GOVERNED_PROJECTION_PIN.rollback
  assert.match(rb.path, /local\.0\.4\.0\.json$/)
  assert.equal(rb.sha256, '0c9e5608e30b136fc58232aad6a8b67ac3674eeb651ced11a56dc5568491d0a9')
  assert.equal(rb.authority, 'CC-OD05')
  const bytes = readFileSync(rb.path)
  assert.equal(sha(bytes), rb.sha256)
  assert.equal(sha(readFileSync(LIVING_FOREST_GOVERNED_PROJECTION_PIN.lineage[0].path)), '4065a53e5170af3494210f44411d1bfff5eb399866ddb4b8200df0e3571eb9b8')
  // The pinned bytes pass intake under the authorised handoff id (the recorded receipt decision).
  const m = manifestFromWorldKExport(AUTHORIZED_HANDOFF_ID, { version: '0.4.0', schema: 'worldk-face-narrative-projection/0.2.0', sha256: sha(bytes), producerCommit: '851ef98caab8d22cbacf2860fdc7d565981af4e4', bytes: bytes.length })
  assert.equal(verifyProjectionHandoff(m, bytes).decision, 'ACCEPT_FOR_REPIN')
  assert.ok(verifyProjectionHandoff({ ...m, bytes: bytes.length + 1 }, bytes).codes.includes('BYTE_LENGTH_MISMATCH'))
  const g = JSON.parse(bytes.toString('utf8'))
  assert.deepEqual([g.synthetic, g.governance.mode, g.governance.publicNarrative, g.governance.media, g.governance.runtime], [false, 'LOCAL_INTEGRATION_ONLY', false, false, false])
  for (const w of g.worlds) for (const n of w.narratives) assert.notEqual(n.editorial.state, 'PUBLISHED')
})

// ---------- FI05: F-WI-01 independent tests ----------
const PUBN = (over: Record<string, unknown>) => ({ id: 'nar:ramayana', title: 'Ramayana', kind: 'TRADITIONAL', adaptation: clone(ADAPT), editorial: { state: 'PUBLISHED' }, ...over })

test('FI05: altered adaptation basis is refused (classification and intake), class kept', () => {
  assert.deepEqual(classificationCodes(PUBN({}), true), [])
  const altered = { class: ADAPT.class, basis: `${ADAPT.basis} ` }
  assert.deepEqual(classificationCodes(PUBN({ adaptation: altered }), true), ['CLASSIFICATION_ADAPTATION_BASIS_CONFLICT'])
  assert.deepEqual(classificationCodes(PUBN({ adaptation: { class: ADAPT.class, basis: 'CC-AM-05' } }), true), ['CLASSIFICATION_ADAPTATION_BASIS_CONFLICT'])
  const r = intake((_d, n) => { n.adaptation.basis = 'CC-AM-05' })
  assert.equal(r.decision, 'REFUSED')
  assert.ok(r.codes.includes('CLASSIFICATION CLASSIFICATION_ADAPTATION_BASIS_CONFLICT'))
  assert.ok(r.codes.includes('ADAPTATION_MIRROR_MISMATCH'), 'governance mirror must equal the record')
  // Mirror altered alone (record conforming) is also refused.
  assert.ok(intake((d) => { d.governance.classification.adaptation.basis = 'x' }).codes.includes('ADAPTATION_MIRROR_MISMATCH'))
})

test('FI05: missing fields are refused', () => {
  assert.deepEqual(classificationCodes(PUBN({ adaptation: undefined }), true), ['ADAPTATION_UNCLASSIFIED_PUBLISHED', 'CLASSIFICATION_ADAPTATION_CONFLICT'])
  assert.ok(classificationCodes(PUBN({ adaptation: { class: ADAPT.class } }), true).includes('ADAPTATION_WITHOUT_BASIS'))
  assert.ok(classificationCodes(PUBN({ adaptation: { class: ADAPT.class, basis: '   ' } }), true).includes('ADAPTATION_WITHOUT_BASIS'))
  assert.ok(classificationCodes(PUBN({ adaptation: { basis: ADAPT.basis } }), true).includes('BAD_ADAPTATION_CLASS'))
  assert.ok(classificationCodes(PUBN({ kind: undefined }), true).includes('KIND_INVALID'))
  assert.ok(intake((_d, n) => { delete n.adaptation }).codes.includes('TRADITIONAL_ADAPTATION_MISSING'))
  assert.ok(intake((_d, n) => { delete n.adaptation.basis }).codes.includes('TRADITIONAL_ADAPTATION_MISSING'))
  assert.ok(intake((_d, n) => { delete n.kind }).codes.includes('CLASSIFICATION KIND_INVALID'))
})

test('FI05: unsupported classification is refused', () => {
  assert.ok(classificationCodes(PUBN({ kind: 'MYTH' }), true).includes('KIND_INVALID'))
  assert.ok(classificationCodes(PUBN({ kind: 'UNCLASSIFIED' }), true).includes('KIND_UNCLASSIFIED'))
  assert.ok(classificationCodes(PUBN({ adaptation: { class: 'RETOLD', basis: ADAPT.basis } }), true).includes('BAD_ADAPTATION_CLASS'))
  assert.ok(classificationCodes(PUBN({ adaptation: { class: 'UNCLASSIFIED', basis: ADAPT.basis } }), true).includes('ADAPTATION_UNCLASSIFIED_PUBLISHED'))
  assert.ok(classificationCodes(PUBN({ kind: 'ORIGINAL_PRODUCTION' }), true).includes('CLASSIFICATION_KIND_CONFLICT'))
  assert.ok(classificationCodes(PUBN({ adaptation: { class: 'SOURCE_RETELLING', basis: ADAPT.basis } }), true).includes('CLASSIFICATION_ADAPTATION_CONFLICT'))
  assert.ok(intake((_d, n) => { n.kind = 'MYTH' }).codes.includes('CLASSIFICATION KIND_INVALID'))
  assert.ok(intake((_d, n) => { n.adaptation.class = 'UNCLASSIFIED'; }).codes.includes('TRADITIONAL_ADAPTATION_MISSING'))
})

test('FI05: invalid projection identity is refused before any content is considered', () => {
  for (const [label, r] of [
    ['schema', intake((d) => { d.schema = 'worldk-face-narrative-projection/9.9.9' })],
    ['synthetic missing', intake((d) => { delete d.synthetic })],
    ['digest', intake(undefined, { sha256: sha('other') })],
    ['handoff', intake(undefined, { handoffId: 'unknown' })],
  ] as const) assert.equal(r.decision, 'REFUSED', label)
  assert.equal(verifyProjectionHandoff(manifest('[]'), '[]').decision, 'REFUSED')
  assert.equal(verifyProjectionHandoff({}, '{}').decision, 'REFUSED')
})

// ---------- FI06 ----------
function twoKindPayload() {
  const p = clone(LIVING_FOREST_GOVERNED_PROJECTION)
  const w = p.worlds.find((x: any) => x.world === FOREST)
  const t = w.narratives[0]
  t.editorial = { state: 'PUBLISHED', approvalRef: 'OD-WR-04' }
  t.adaptation = clone(ADAPT)
  t.provenance = { traditions: ['TEST-ONLY'], sensitivity: 'STANDARD', communityReview: 'NOT_APPLICABLE' }
  for (const c of t.chapters) c.editorial = { state: 'PUBLISHED', approvalRef: 'OD-WR-04' }
  const c = { ...clone(t), id: 'nar:syn-forest-original', title: 'Synthetic Original', kind: 'ORIGINAL_PRODUCTION', chapters: [] }
  delete c.adaptation
  const u = { ...clone(c), id: 'nar:syn-unclassified', title: 'Synthetic Unclassified', kind: 'UNCLASSIFIED' }
  w.narratives = [t, c, u]
  return approveSynthetic({ ...p, synthetic: true })
}

test('FI06: Traditional and Contemporary sections are separate; UNCLASSIFIED is never listed', () => {
  const a = twoKindPayload()
  const s = worldStoriesSections(a.payload, FOREST, 'RESTRICTED_LOCAL_REVIEW', { allowSynthetic: true, approvals: a.approvals })
  assert.equal(s.state, 'RESOLVED')
  if (s.state !== 'RESOLVED') return
  assert.equal(s.publishable, false)
  assert.equal(s.traditional.state, 'BOUND')
  assert.equal(s.contemporary.state, 'BOUND')
  if (s.traditional.state === 'BOUND') assert.deepEqual(s.traditional.cards.map((c) => c.id), ['nar:ramayana'])
  if (s.contemporary.state === 'BOUND') assert.deepEqual(s.contemporary.cards.map((c) => c.id), ['nar:syn-forest-original'])
  assert.deepEqual(['TRADITIONAL', 'ORIGINAL_PRODUCTION', 'SCIENTIFIC', 'PARTICIPATORY', 'UNCLASSIFIED', 'X', 7].map(sectionOf), ['TRADITIONAL', 'CONTEMPORARY', 'CONTEMPORARY', 'CONTEMPORARY', 'UNLISTED', 'UNLISTED', 'UNLISTED'])
})

test('FI06: MISSING_CONTENT where no authoritative source exists; real path and synthetic refusal unchanged', () => {
  // Nothing wired in this build: every world, both sections MISSING_CONTENT.
  assert.equal(WORLD_NARRATIVE_PROJECTION, null)
  for (const w of ['living-forest', 'living-sea', 'living-stillness', 'living-symphony']) {
    const s = worldStoriesSections(WORLD_NARRATIVE_PROJECTION, w, 'RESTRICTED_LOCAL_REVIEW')
    assert.deepEqual(s, { state: 'RESOLVED', world: w, traditional: { state: 'MISSING_CONTENT' }, contemporary: { state: 'MISSING_CONTENT' }, publishable: false })
  }
  // The pinned real projection is IN_REVIEW: MISSING_CONTENT, not a card.
  const real = worldStoriesSections(LIVING_FOREST_GOVERNED_PROJECTION, FOREST, 'RESTRICTED_LOCAL_REVIEW')
  assert.ok(real.state === 'RESOLVED' && real.traditional.state === 'MISSING_CONTENT' && real.contemporary.state === 'MISSING_CONTENT')
  // Synthetic payload without opt-in: refused, so MISSING_CONTENT.
  const a = twoKindPayload()
  const s = worldStoriesSections(a.payload, FOREST, 'RESTRICTED_LOCAL_REVIEW')
  assert.ok(s.state === 'RESOLVED' && s.traditional.state === 'MISSING_CONTENT' && s.contemporary.state === 'MISSING_CONTENT')
  assert.deepEqual(worldStoriesSections(a.payload, FOREST, 'PUBLIC'), { state: 'WITHHELD', reason: 'not-local-review' })
  assert.deepEqual(worldStoriesSections(a.payload, 'nowhere', 'RESTRICTED_LOCAL_REVIEW'), { state: 'WITHHELD', reason: 'unknown-world' })
})

// ---------- FI07 boundary ----------
test('FI-INERT: no page, route or component imports the integration modules', () => {
  const g = spawnSync('git', ['grep', '-lE', 'worldkIntegration|projectionIntake|storiesSections|owner-decision-crosswalk', '--', 'app', 'components', 'proxy.ts'], { encoding: 'utf8' })
  assert.equal(g.status, 1, g.stdout)
})

// ---------- env-gated real artefacts ----------
const WI = process.env.WORLDK_WI_REPORT
test('FI-WI (env WORLDK_WI_REPORT): the real 0.4.0 projection passes every content check; its lane is not the authorised handoff', { skip: !WI && 'set WORLDK_WI_REPORT' }, () => {
  const bytes = readFileSync(join(WI!, 'receiving/living-forest-governed-projection.local.0.4.0.json'))
  assert.equal(sha(bytes), '0c9e5608e30b136fc58232aad6a8b67ac3674eeb651ced11a56dc5568491d0a9')
  const asDelivered = verifyProjectionHandoff({ handoffId: 'AVK-WORLDK-STILLNESS-INTEGRATION-01', producer: AUTHORIZED_PRODUCER, schema: 'worldk-face-narrative-projection/0.2.0', documentVersion: '0.4.0', sha256: sha(bytes), sourceCommit: '851ef98' }, bytes)
  assert.equal(asDelivered.decision, 'REFUSED')
  assert.deepEqual(asDelivered.codes, ['HANDOFF_SOURCE_NOT_AUTHORIZED'])
  // Dry-run only: the same bytes under the authorised handoff id would be ACCEPT_FOR_REPIN (readiness, not a receipt).
  assert.equal(verifyProjectionHandoff({ handoffId: AUTHORIZED_HANDOFF_ID, producer: AUTHORIZED_PRODUCER, schema: 'worldk-face-narrative-projection/0.2.0', documentVersion: '0.4.0', sha256: sha(bytes), sourceCommit: '851ef98' }, bytes).decision, 'ACCEPT_FOR_REPIN')
})

const PQ = process.env.WORLDK_PQ_HANDOFF
test('FI04/FI11 (env WORLDK_PQ_HANDOFF): the authorised handoff verifies — 0.4.0 ACCEPT (CC-OD05) = rollback bytes; 0.5.0 ACCEPT (OD-PQ-02) = pinned bytes', { skip: !(PQ && existsSync(join(PQ, 'projection-exports.manifest.json'))) && 'set WORLDK_PQ_HANDOFF' }, () => {
  const sums = readFileSync(join(PQ!, 'SHA256SUMS'), 'utf8').trim().split('\n').map((l) => l.split(/\s+/))
  for (const [h, f] of sums) assert.equal(sha(readFileSync(join(PQ!, f))), h, f)
  const em = JSON.parse(readFileSync(join(PQ!, 'projection-exports.manifest.json'), 'utf8'))
  assert.equal(em.schema, WORLDK_EXPORT_MANIFEST_SCHEMA)
  const out: Record<string, string> = {}
  for (const e of em.exports) {
    const bytes = readFileSync(join(PQ!, e.file.split('/').pop()))
    const r = verifyProjectionHandoff(manifestFromWorldKExport(AUTHORIZED_HANDOFF_ID, e), bytes)
    assert.deepEqual(r.codes, [], e.version)
    out[e.version] = `${r.decision} ${r.authority} ${r.registerVersion}`
  }
  assert.deepEqual(out, { '0.4.0': 'ACCEPT_FOR_REPIN CC-OD05 1.0.0', '0.5.0': 'ACCEPT_FOR_REPIN OD-PQ-02 1.1.0' })
  assert.equal(sha(readFileSync(join(PQ!, 'living-forest-governed-projection.local.0.4.0.json'))), LIVING_FOREST_GOVERNED_PROJECTION_PIN.rollback.sha256)
  assert.equal(sha(readFileSync(join(PQ!, 'living-forest-governed-projection.local.0.5.0.json'))), LIVING_FOREST_GOVERNED_PROJECTION_PIN.sha256)
})

test('FI05 regression: valid JSON that is not a projection object is REFUSED, never REQUIRES_AUTHORIZATION', () => {
  for (const b of ['[]', '"x"', 'null', '1', '{}']) {
    const r = verifyProjectionHandoff(manifest(b), b)
    assert.equal(r.decision, 'REFUSED', b)
    assert.ok(r.codes.includes('VERSION_MISMATCH'), b)
  }
})
