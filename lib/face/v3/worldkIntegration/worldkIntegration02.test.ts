/* eslint-disable @typescript-eslint/no-explicit-any -- free-form JSON fixtures are deep-cloned and mutated in tests */
// AVK-FACE-WORLDK-INTEGRATION-02 FI09–FI16: re-pin to WorldK projection 0.5.0 (OD-FI-01 → OD-PQ-02) with register 1.1.0
// (OD-FI-02 → OD-PQ-03, PG01–PG05), 0.4.0 + register 1.0.0 as the tested rollback, candidate intellectual anchors (OD-FI-03,
// CC-OD04) and the preserved Stories restrictions. Env-gated:
//   WORLDK_PQ_HANDOFF    AVK-WORLDK-PROJECTION-QUALIFICATION-01 handoff dir (FI11 byte identity of every received file)
//   WORLDK_PG_WORKTREE   worldk-web-projection-governance-01 (FI11: PG03 binding read from projection.ts; read-only)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import {
  classificationCodes, classificationRegisterForVersion, PROJECTION_VERSION_REGISTER,
  WORLDK_CLASSIFICATION_REGISTER, WORLDK_CLASSIFICATION_REGISTER_PIN, WORLDK_CLASSIFICATION_REGISTER_ROLLBACK,
} from '../classificationResolution.ts'
import {
  LIVING_FOREST_GOVERNED_PROJECTION, LIVING_FOREST_GOVERNED_PROJECTION_PIN, LIVING_FOREST_GOVERNED_PROJECTION_ROLLBACK,
  livingForestChapterSurface, verifyApprovedFields, LIVING_FOREST_ACTIVATION,
} from '../livingForestChapters.ts'
import { explainProjectionApprovals, resolveWorldNarratives } from '../worldNarratives.ts'
import { WORLD_NARRATIVE_PROJECTION, worldStoriesModel } from '../worldStories.ts'
import { verifyProjectionHandoff, manifestFromWorldKExport, AUTHORIZED_HANDOFF_ID, AUTHORIZED_PRODUCER, AUTHORIZED_REPIN_VERSIONS, REPIN_AUTHORITY, PROJECTION_INTAKE_CONTRACT } from './projectionIntake.ts'
import { worldStoriesSections, sectionOf } from './storiesSections.ts'
import { INTELLECTUAL_REGISTER, CANDIDATE_INTELLECTUAL_ANCHORS, intellectualRegisterProblems, receiveIntellectualRegister, INTELLECTUAL_REGISTER_DECISIONS, INTELLECTUAL_REGISTER_RELEASES, INTELLECTUAL_REGISTER_INTEGRITY_PINS } from '../../canon/reconciliation/intellectualRegister.ts'
import crosswalk from './owner-decision-crosswalk.1.1.0.json' with { type: 'json' }

const sha = (b: string | Buffer) => createHash('sha256').update(b).digest('hex')
const clone = (x: unknown): any => JSON.parse(JSON.stringify(x))
const RX = 'lib/face/v3/receiving/worldk/'
const P050 = '8969e3d7e242772771dfe60e6959910fd6548fc9f0cd1473e55e606b768c11be'
const P040 = '0c9e5608e30b136fc58232aad6a8b67ac3674eeb651ced11a56dc5568491d0a9'
const R110 = 'a1ea8edda97daa094ec5e80a1e8278020a4b7dc6a7090b3cf28e3df35d9371e6'
const R100 = 'f7a31a67e6f4d315636d1ae4ebeb48c77e6a51d86794c20b51bd83e2827823e7'
const FOREST = 'living-forest'
const bytesOf = (f: string) => readFileSync(join(RX, f))
const exportEntry = (v: '0.4.0' | '0.5.0') => {
  const b = bytesOf(`living-forest-governed-projection.local.${v}.json`)
  return v === '0.5.0'
    ? { version: v, schema: 'worldk-face-narrative-projection/0.2.0', sha256: sha(b), bytes: b.length, producerCommit: '1ce68a761a48f348ef77318bab0e7301d49040f4', classificationRegister: { version: '1.1.0', sha256: R110 } }
    : { version: v, schema: 'worldk-face-narrative-projection/0.2.0', sha256: sha(b), bytes: b.length, producerCommit: '851ef98caab8d22cbacf2860fdc7d565981af4e4', classificationRegister: { version: '1.0.0', sha256: R100 } }
}
const intakeOf = (v: '0.4.0' | '0.5.0', over: Record<string, unknown> = {}, mut?: (d: any) => void) => {
  let b: Buffer | string = bytesOf(`living-forest-governed-projection.local.${v}.json`)
  if (mut) { const d = JSON.parse(b.toString('utf8')); mut(d); b = JSON.stringify(d) }
  const m = { ...manifestFromWorldKExport(AUTHORIZED_HANDOFF_ID, exportEntry(v)), ...(mut ? { sha256: sha(b), bytes: Buffer.byteLength(b) } : {}), ...over }
  return verifyProjectionHandoff(m, b)
}

// ---------- FI09 ----------
test('FI09: the FI01–FI08 checkpoint is an ancestor and its commits are preserved', () => {
  for (const c of ['7cd38a354a4748a2a52d4c714fabdb618a0daa22', 'f6787a30dc7c27c3f81ebbaa6acf7e05cb88288f', 'ebcca7329e7ad8b11ae5a54d8339fc415a4aecec', 'c6806df18312b754e1cecad84f34a8c176a55484']) {
    assert.equal(spawnSync('git', ['merge-base', '--is-ancestor', c, 'HEAD']).status, 0, c)
  }
  assert.equal(crosswalk.protectedBaselines.fiCheckpoint, '7cd38a3')
  assert.equal(crosswalk.protectedBaselines.fiArchiveSha256, 'c69235936bc780d39e5e3615b2165fcdabb3ee237ce57d6e39336c40052445fa')
  // Preview #4 is NOT an ancestor of the Preview #5 line; it is only recorded, never modified.
  assert.equal(crosswalk.protectedBaselines.preview4, '266df1776e168ed9d1f2f78a82306133a594e5a0')
})

// ---------- FI11 ----------
test('FI11: received files are the exact WorldK exports; registers bound per PG03; intake contract 1.1.0', () => {
  assert.equal(sha(bytesOf('living-forest-governed-projection.local.0.5.0.json')), P050)
  assert.equal(bytesOf('living-forest-governed-projection.local.0.5.0.json').length, 10437)
  assert.equal(sha(bytesOf('living-forest-governed-projection.local.0.4.0.json')), P040)
  assert.equal(sha(bytesOf('narrative-classification-register.1.1.0.json')), R110)
  assert.equal(sha(bytesOf('narrative-classification-register.1.0.0.json')), R100)
  assert.deepEqual(PROJECTION_VERSION_REGISTER, { '0.4.0': '1.0.0', '0.5.0': '1.1.0' })
  assert.equal(PROJECTION_INTAKE_CONTRACT, 'avk-face-worldk-projection-intake/1.1.0')
  const r5 = intakeOf('0.5.0'); const r4 = intakeOf('0.4.0')
  assert.deepEqual([r5.decision, r5.codes, r5.authority, r5.registerVersion, r5.repinned], ['ACCEPT_FOR_REPIN', [], 'OD-PQ-02', '1.1.0', false])
  assert.deepEqual([r4.decision, r4.codes, r4.authority, r4.registerVersion, r4.repinned], ['ACCEPT_FOR_REPIN', [], 'CC-OD05', '1.0.0', false])
  assert.deepEqual(AUTHORIZED_REPIN_VERSIONS, ['0.4.0', '0.5.0'])
  assert.deepEqual(REPIN_AUTHORITY, { '0.4.0': 'CC-OD05', '0.5.0': 'OD-PQ-02' })
})

test('FI11: register binding is enforced — wrong register identity or a ruling not IN_FORCE in the bound register is REFUSED', () => {
  const cases: [string, ReturnType<typeof intakeOf>][] = [
    ['0.5.0 manifest names register 1.0.0', intakeOf('0.5.0', { registerVersion: '1.0.0' })],
    ['0.5.0 manifest register digest altered', intakeOf('0.5.0', { registerSha256: '0'.repeat(64) })],
    ['0.5.0 manifest carries the 1.0.0 digest', intakeOf('0.5.0', { registerSha256: R100 })],
    ['0.4.0 manifest names register 1.1.0', intakeOf('0.4.0', { registerVersion: '1.1.0', registerSha256: R110 })],
    ['0.5.0 relabelled ruling CC-AM-05 (superseded in 1.1.0)', intakeOf('0.5.0', {}, (d) => { d.governance.classification.ruledBy = 'CC-AM-05' })],
    ['0.4.0 claims CC-PQ01-WS03 (absent from 1.0.0)', intakeOf('0.4.0', {}, (d) => { d.governance.classification.ruledBy = 'CC-PQ01-WS03' })],
  ]
  for (const [label, r] of cases) { assert.equal(r.decision, 'REFUSED', label); assert.ok(r.codes.includes('REGISTER_BINDING_MISMATCH'), `${label}: ${r.codes}`) }
  // A relabelled 0.4.0 → 0.5.0 (version only) is refused: its ruling is superseded in the 0.5.0 register.
  const relabel = intakeOf('0.4.0', { documentVersion: '0.5.0', registerVersion: undefined, registerSha256: undefined }, (d) => { d.governance.documentVersion = '0.5.0' })
  assert.equal(relabel.decision, 'REFUSED'); assert.ok(relabel.codes.includes('REGISTER_BINDING_MISMATCH'))
  // An unbound future version (0.6.0) built from 0.5.0 is never accepted: at most REQUIRES_AUTHORIZATION.
  const v6 = intakeOf('0.5.0', { documentVersion: '0.6.0', registerVersion: undefined, registerSha256: undefined }, (d) => { d.governance.documentVersion = '0.6.0' })
  assert.deepEqual([v6.decision, v6.authority], ['REQUIRES_AUTHORIZATION', null])
  // Altered bytes of 0.5.0 under its real manifest: digest + length refused (WorldK projections are never overwritten).
  const b = bytesOf('living-forest-governed-projection.local.0.5.0.json')
  const tampered = Buffer.concat([b, Buffer.from(' ')])
  const t = verifyProjectionHandoff(manifestFromWorldKExport(AUTHORIZED_HANDOFF_ID, exportEntry('0.5.0')), tampered)
  assert.ok(t.codes.includes('DIGEST_MISMATCH') && t.codes.includes('BYTE_LENGTH_MISMATCH'))
})

// ---------- FI12 ----------
test('FI12: Face is pinned to 0.5.0 (OD-PQ-02) with register 1.1.0; 0.4.0 + 1.0.0 recorded as rollback; lineage intact', () => {
  const p = LIVING_FOREST_GOVERNED_PROJECTION_PIN
  assert.deepEqual([p.documentVersion, p.sha256, p.bytes, p.authority, p.classificationRegister.version, p.classificationRegister.sha256], ['0.5.0', P050, 10437, 'OD-PQ-02', '1.1.0', R110])
  assert.deepEqual([p.rollback.documentVersion, p.rollback.sha256, p.rollback.authority, p.rollback.classificationRegister.version, p.rollback.classificationRegister.sha256], ['0.4.0', P040, 'CC-OD05', '1.0.0', R100])
  assert.equal(sha(readFileSync(p.path)), p.sha256)
  assert.equal(sha(readFileSync(p.rollback.path)), p.rollback.sha256)
  for (const l of p.lineage) assert.equal(sha(readFileSync(l.path)), l.sha256, l.path)
  assert.equal(WORLDK_CLASSIFICATION_REGISTER_PIN.sha256, R110)
  assert.equal(WORLDK_CLASSIFICATION_REGISTER_PIN.rollback.sha256, R100)
  const g = LIVING_FOREST_GOVERNED_PROJECTION as any
  assert.equal(g.governance.documentVersion, '0.5.0')
  assert.equal(g.governance.classification.ruledBy, 'CC-PQ01-WS03')
  assert.deepEqual([g.synthetic, g.governance.mode, g.governance.publicNarrative, g.governance.media, g.governance.runtime], [false, 'LOCAL_INTEGRATION_ONLY', false, false, false])
  for (const w of g.worlds) for (const n of w.narratives) assert.notEqual(n.editorial.state, 'PUBLISHED')
})

test('FI12: 0.5.0 differs from 0.4.0 in governance only — every Face resolution is identical under active and rollback pins', () => {
  const a = clone(LIVING_FOREST_GOVERNED_PROJECTION); const r = clone(LIVING_FOREST_GOVERNED_PROJECTION_ROLLBACK)
  const { governance: ga, ...restA } = a; const { governance: gr, ...restR } = r
  assert.deepEqual(restA, restR, 'worlds, approvedText, source and envelope byte-equivalent')
  assert.notDeepEqual(ga, gr)
  assert.deepEqual(resolveWorldNarratives(LIVING_FOREST_GOVERNED_PROJECTION), resolveWorldNarratives(LIVING_FOREST_GOVERNED_PROJECTION_ROLLBACK))
  assert.deepEqual(explainProjectionApprovals(LIVING_FOREST_GOVERNED_PROJECTION), explainProjectionApprovals(LIVING_FOREST_GOVERNED_PROJECTION_ROLLBACK))
  assert.deepEqual(verifyApprovedFields(LIVING_FOREST_GOVERNED_PROJECTION), [])
  assert.deepEqual(verifyApprovedFields(LIVING_FOREST_GOVERNED_PROJECTION_ROLLBACK), [])
  assert.deepEqual(livingForestChapterSurface(LIVING_FOREST_GOVERNED_PROJECTION), { kind: 'withheld', reason: 'publication-not-authorized' })
  assert.deepEqual(livingForestChapterSurface(LIVING_FOREST_GOVERNED_PROJECTION_ROLLBACK), { kind: 'withheld', reason: 'publication-not-authorized' })
  // Even with a hypothetical publication grant, the real records are IN_REVIEW: withheld under both pins.
  for (const p of [LIVING_FOREST_GOVERNED_PROJECTION, LIVING_FOREST_GOVERNED_PROJECTION_ROLLBACK]) assert.deepEqual(livingForestChapterSurface(p, { publication: true }), { kind: 'withheld', reason: 'no-publishable-worldk-record' })
  assert.deepEqual(LIVING_FOREST_ACTIVATION, { publication: false, media: false, runtime: false })
})

test('FI12 rollback: each pin is consistent only with its own bound register (classification evaluated as if PUBLISHED)', () => {
  const nar = (p: unknown) => ({ ...(p as any).worlds.find((w: any) => w.world === FOREST).narratives[0], editorial: { state: 'PUBLISHED' } })
  assert.deepEqual(classificationCodes(nar(LIVING_FOREST_GOVERNED_PROJECTION), true, classificationRegisterForVersion('0.5.0')), [])
  assert.deepEqual(classificationCodes(nar(LIVING_FOREST_GOVERNED_PROJECTION_ROLLBACK), true, classificationRegisterForVersion('0.4.0')), [])
  // Records are identical, so either register resolves either record; the binding is a governance check (FI11), not a content one.
  assert.deepEqual(classificationCodes(nar(LIVING_FOREST_GOVERNED_PROJECTION), true, WORLDK_CLASSIFICATION_REGISTER_ROLLBACK), [])
  assert.equal(classificationRegisterForVersion('0.5.0'), WORLDK_CLASSIFICATION_REGISTER)
})

// ---------- FI13 ----------
test('FI13: six candidate anchors verbatim under CC-OD04; candidate standing preserved; no prose, decision or release', () => {
  assert.deepEqual(intellectualRegisterProblems(), [])
  assert.equal(CANDIDATE_INTELLECTUAL_ANCHORS.length, 6)
  assert.deepEqual(INTELLECTUAL_REGISTER.anchors.map((a) => a.label), [...CANDIDATE_INTELLECTUAL_ANCHORS])
  assert.ok(INTELLECTUAL_REGISTER.anchors.every((a) => a.state === 'CANDIDATE_LABEL' && a.prose === null))
  assert.equal(INTELLECTUAL_REGISTER.publicationAuthorized, false)
  assert.deepEqual([INTELLECTUAL_REGISTER_INTEGRITY_PINS, INTELLECTUAL_REGISTER_DECISIONS, INTELLECTUAL_REGISTER_RELEASES], [[], [], []])
  assert.deepEqual(receiveIntellectualRegister().renderable, [])
  // The register text equals the directive wording recorded in the crosswalk.
  const od3 = crosswalk.ownerAuthorityReconciliation.decisions.find((d) => d.id === 'OD-FI-03')!
  CANDIDATE_INTELLECTUAL_ANCHORS.forEach((a, i) => assert.ok(od3.wording.includes(`${i + 1}. ${a}\n`) || od3.wording.includes(`${i + 1}. ${a}\n\n`), a))
  assert.match(od3.wording, /Preserve candidate classification\. Do not infer approval of missing extended prose or public publication\.$/)
  // The 1.0.0 register file is unchanged (lineage).
  assert.equal(sha(readFileSync('lib/face/canon/reconciliation/intellectual-register.1.0.0.json')), 'c41e97c8cd755ebc8d62a19615b2619c8c6c1eb91e5cf6b4a4cd86a5b8254f62')
})

test('FI13: crosswalk 1.1.0 maps OD-FI-01..03, applies OD-PQ-02/03, keeps the twelve wordings and historical decisions open', () => {
  assert.equal(crosswalk.publicationAuthorized, false)
  assert.equal(crosswalk.decisions.length, 12)
  assert.equal(crosswalk.decisions[4]!.wording, 'Authorize restricted Face integration with WorldK projection 0.4.0, subject to regression.')
  assert.deepEqual(crosswalk.ownerAuthorityReconciliation.decisions.map((d) => [d.id, d.state]), [['OD-FI-01', 'RESOLVED'], ['OD-FI-02', 'RESOLVED'], ['OD-FI-03', 'RESOLVED_CANDIDATE']])
  assert.match(crosswalk.supplementalWorldKDecisions.faceStanding['OD-PQ-02'], /^APPLIED/)
  assert.match(crosswalk.supplementalWorldKDecisions.faceStanding['OD-PQ-03'], /^APPLIED to Face consumption/)
  assert.match(crosswalk.supplementalWorldKDecisions.faceStanding['OD-PQ-04'], /^HONOURED/)
  for (const id of ['OD-H-01', 'OD-CI-01', 'OD-CR-03', 'OD-CR-08', 'OD-FI-04']) assert.ok(crosswalk.preservedOpenDecisions.ids.includes(id), id)
  assert.ok(!crosswalk.preservedOpenDecisions.ids.includes('OD-WI-01'))
  assert.equal(crosswalk.preservedOpenDecisions.partiallyResolved[0]!.id, 'OD-CR-07')
  assert.equal(crosswalk.worldkCheckpoint.archiveSha256, 'f1c8674711e46b74c8b56c1f789c90fe3e8865325d9ab0e9d24b8afaa0dacf95')
  // crosswalk 1.0.0 is kept byte-identical as the FI02 record.
  assert.equal(spawnSync('git', ['diff', '--quiet', '7cd38a3', '--', 'lib/face/v3/worldkIntegration/owner-decision-crosswalk.1.0.0.json']).status, 0)
})

// ---------- FI14 ----------
test('FI14: Traditional/Contemporary separation, empty real Stories registry and Ramayana creative-adaptation classification preserved', () => {
  assert.equal(WORLD_NARRATIVE_PROJECTION, null, 'no real Stories admitted (OD-PQ-04)')
  for (const w of ['living-forest', 'living-sea', 'living-stillness', 'living-symphony']) {
    assert.deepEqual(worldStoriesSections(WORLD_NARRATIVE_PROJECTION, w, 'RESTRICTED_LOCAL_REVIEW'), { state: 'RESOLVED', world: w, traditional: { state: 'MISSING_CONTENT' }, contemporary: { state: 'MISSING_CONTENT' }, publishable: false })
  }
  for (const p of [LIVING_FOREST_GOVERNED_PROJECTION, LIVING_FOREST_GOVERNED_PROJECTION_ROLLBACK]) {
    const s = worldStoriesSections(p, FOREST, 'RESTRICTED_LOCAL_REVIEW')
    assert.ok(s.state === 'RESOLVED' && s.traditional.state === 'MISSING_CONTENT' && s.contemporary.state === 'MISSING_CONTENT' && s.publishable === false)
    assert.deepEqual(worldStoriesSections(p, FOREST, 'PUBLIC'), { state: 'WITHHELD', reason: 'not-local-review' })
  }
  const n = (LIVING_FOREST_GOVERNED_PROJECTION as any).worlds.find((w: any) => w.world === FOREST).narratives[0]
  assert.deepEqual([n.id, n.kind, n.adaptation.class, n.editorial.state, sectionOf(n.kind)], ['nar:ramayana', 'TRADITIONAL', 'CREATIVE_ADAPTATION', 'IN_REVIEW', 'TRADITIONAL'])
  const ruling = WORLDK_CLASSIFICATION_REGISTER.decisions.find((d) => d.status === 'IN_FORCE')!.rulings[0]!
  assert.deepEqual(n.adaptation, ruling.adaptation, 'class AND basis equal the IN_FORCE ruling (F-WI-01)')
  // Public Stories model: unchanged, nothing bound for any world.
  for (const w of ['living-forest', 'living-sea']) assert.notEqual((worldStoriesModel(w) as any).kind, 'bound', w)
})

test('FI14/FI15: integration and register modules stay inert — no page, route or component imports them', () => {
  const g = spawnSync('git', ['grep', '--untracked', '-lE', 'worldkIntegration|projectionIntake|storiesSections|owner-decision-crosswalk|intellectualRegister|intellectual-register|narrative-classification-register\\.1\\.1\\.0|governed-projection\\.local\\.0\\.5\\.0', '--', 'app', 'components', 'proxy.ts', 'public'], { encoding: 'utf8' })
  assert.equal(g.status, 1, g.stdout)
  // The anchors exist only in the register, its module, the crosswalk and tests.
  const a = spawnSync('git', ['grep', '--untracked', '-lF', CANDIDATE_INTELLECTUAL_ANCHORS[0]!, '--', '.'], { encoding: 'utf8' })
  assert.deepEqual(a.stdout.trim().split('\n').filter(Boolean).sort(), ['lib/face/canon/reconciliation/intellectual-register.1.1.0.json', 'lib/face/canon/reconciliation/intellectualRegister.ts', 'lib/face/v3/worldkIntegration/owner-decision-crosswalk.1.1.0.json'])
})

// ---------- env-gated ----------
const PQ = process.env.WORLDK_PQ_HANDOFF
test('FI11 (env WORLDK_PQ_HANDOFF): Face receiving copies are byte-identical to the immutable handoff; handoff files unwritable', { skip: !(PQ && existsSync(join(PQ, 'SHA256SUMS'))) && 'set WORLDK_PQ_HANDOFF' }, () => {
  for (const f of ['living-forest-governed-projection.local.0.4.0.json', 'living-forest-governed-projection.local.0.5.0.json', 'narrative-classification-register.1.1.0.json']) assert.equal(sha(readFileSync(join(PQ!, f))), sha(bytesOf(f)), f)
  const em = JSON.parse(readFileSync(join(PQ!, 'projection-exports.manifest.json'), 'utf8'))
  for (const e of em.exports) {
    const r = verifyProjectionHandoff(manifestFromWorldKExport(AUTHORIZED_HANDOFF_ID, e), readFileSync(join(PQ!, e.file.split('/').pop())))
    assert.deepEqual([r.decision, r.codes], ['ACCEPT_FOR_REPIN', []], e.version)
  }
  const ct = JSON.parse(readFileSync(join(PQ!, 'projection-export-contract.1.0.0.json'), 'utf8'))
  assert.deepEqual([ct.current.version, ct.current.sha256, ct.current.classificationRegister.sha256, ct.preserved.sha256], ['0.5.0', P050, R110, P040])
})

const PG = process.env.WORLDK_PG_WORKTREE
test('FI11 (env WORLDK_PG_WORKTREE): WorldK f4a32b9 binds 0.4.0↔1.0.0 and 0.5.0↔1.1.0 and holds the same bytes (git show only)', { skip: !(PG && existsSync(PG)) && 'set WORLDK_PG_WORKTREE' }, () => {
  const show = (f: string) => spawnSync('git', ['-C', PG!, 'show', `f4a32b9:${f}`], { maxBuffer: 1 << 24 }).stdout as Buffer
  assert.match(show('lib/worldk/narrative/projection.ts').toString('utf8'), /PROJECTION_VERSION_REGISTER[^=]*= \{ "0\.4\.0": "1\.0\.0", "0\.5\.0": "1\.1\.0" \}/)
  assert.equal(sha(show('lib/worldk/narrative/classifications.1.1.0.data.json')), R110)
  assert.equal(sha(show('lib/worldk/narrative/classifications.data.json')), R100)
  assert.equal(sha(show('lib/worldk/narrative/exports/living-forest-governed-projection.local.0.5.0.json')), P050)
  assert.equal(sha(show('lib/worldk/narrative/exports/living-forest-governed-projection.local.0.4.0.json')), P040)
})

void AUTHORIZED_PRODUCER
