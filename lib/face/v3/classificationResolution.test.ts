/* eslint-disable @typescript-eslint/no-explicit-any -- free-form JSON fixtures are deep-cloned and mutated in tests */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { classificationCodes, classificationRegisterProblems, classificationRegisterForVersion, PROJECTION_VERSION_REGISTER, WORLDK_CLASSIFICATION_REGISTER, WORLDK_CLASSIFICATION_REGISTER_PIN, WORLDK_CLASSIFICATION_REGISTER_ROLLBACK, ADAPTATION_CLASSES, NARRATIVE_KINDS, CLASSIFICATION_REGISTER_SCHEMA } from './classificationResolution.ts'
import { resolveApproval, WORLDK_APPROVAL_REGISTER, type ApprovalContext } from './approvalResolution.ts'
import { explainProjectionApprovals, resolveWorldNarratives } from './worldNarratives.ts'
import { LIVING_FOREST_GOVERNED_PROJECTION } from './livingForestChapters.ts'
import { approveSynthetic } from './testing/syntheticApprovals.ts'

// AVK-FACE-CANON-INSTITUTIONAL-01 CI03 (CC-AM-05 classification) and CI04 (F-WE-02 non-string diagnostics).
const FOREST = 'living-forest'
const clone = (x: unknown): any => JSON.parse(JSON.stringify(x))
// CR17 (F-WI-01): a conforming record carries the IN_FORCE ruling's exact adaptation (class AND basis), so the fixture is
// taken from the pinned register rather than a placeholder basis.
const ADAPT = WORLDK_CLASSIFICATION_REGISTER.decisions.flatMap((d) => d.rulings as any[]).find((r) => r.narrativeId === 'nar:ramayana')!.adaptation
const PUB = { state: 'PUBLISHED' }
/** The governed projection, made showable apart from classification, as a SYNTHETIC payload with synthetic approvals. */
function showable(mut: (n: any) => void = () => {}) {
  const p = clone(LIVING_FOREST_GOVERNED_PROJECTION)
  const n = p.worlds.find((w: any) => w.world === FOREST).narratives[0]
  n.editorial = { state: 'PUBLISHED', approvalRef: 'OD-WR-04' }
  n.provenance = { traditions: ['TEST-ONLY'], sensitivity: 'STANDARD', communityReview: 'NOT_APPLICABLE' }
  for (const c of n.chapters) c.editorial = { state: 'PUBLISHED', approvalRef: 'OD-WR-04' }
  mut(n)
  const a = approveSynthetic({ ...p, synthetic: true })
  return resolveWorldNarratives(a.payload, { allowSynthetic: true, approvals: a.approvals }).get(FOREST)?.kind
}

test('CC-1 (CI03, FI12): the pinned classification register is WorldK register 1.1.0 (bound to projection 0.5.0), byte-identical and well formed; 1.0.0 kept as rollback', () => {
  const raw = readFileSync(new URL('./receiving/worldk/narrative-classification-register.1.1.0.json', import.meta.url))
  assert.equal(createHash('sha256').update(raw).digest('hex'), WORLDK_CLASSIFICATION_REGISTER_PIN.sha256)
  assert.equal(WORLDK_CLASSIFICATION_REGISTER_PIN.sha256, 'a1ea8edda97daa094ec5e80a1e8278020a4b7dc6a7090b3cf28e3df35d9371e6')
  assert.deepEqual(classificationRegisterProblems(WORLDK_CLASSIFICATION_REGISTER), [])
  const d = WORLDK_CLASSIFICATION_REGISTER.decisions
  assert.equal(WORLDK_CLASSIFICATION_REGISTER.version, '1.1.0')
  assert.deepEqual(d.map((x) => [x.id, x.status, x.rulings.map((r) => [r.narrativeId, r.kind, r.adaptation.class, r.adaptationValueStanding])]), [
    ['CC-AM-05', 'SUPERSEDED', [['nar:ramayana', 'TRADITIONAL', 'CREATIVE_ADAPTATION', 'DERIVED']]],
    ['CC-PQ01-WS03', 'IN_FORCE', [['nar:ramayana', 'TRADITIONAL', 'CREATIVE_ADAPTATION', 'RULED']]],
  ])
  assert.equal(d[0]!.text, 'Classify Ramayana as traditional narrative with a separate adaptation classification.')
  // The ruling's kind, class and basis are unchanged from 1.0.0 (only standing and decision differ).
  assert.deepEqual(d[1]!.rulings[0]!.adaptation, d[0]!.rulings[0]!.adaptation)
  // Rollback register 1.0.0: byte-identical, well formed, CC-AM-05 IN_FORCE; bound to projection 0.4.0 (PG03).
  const rb = readFileSync(new URL('./receiving/worldk/narrative-classification-register.1.0.0.json', import.meta.url))
  assert.equal(createHash('sha256').update(rb).digest('hex'), WORLDK_CLASSIFICATION_REGISTER_PIN.rollback.sha256)
  assert.deepEqual(classificationRegisterProblems(WORLDK_CLASSIFICATION_REGISTER_ROLLBACK), [])
  assert.deepEqual(WORLDK_CLASSIFICATION_REGISTER_ROLLBACK.decisions.map((x) => [x.id, x.status]), [['CC-AM-05', 'IN_FORCE']])
  assert.deepEqual(PROJECTION_VERSION_REGISTER, { '0.4.0': '1.0.0', '0.5.0': '1.1.0' })
  assert.equal(classificationRegisterForVersion('0.5.0'), WORLDK_CLASSIFICATION_REGISTER)
  assert.equal(classificationRegisterForVersion('0.4.0'), WORLDK_CLASSIFICATION_REGISTER_ROLLBACK)
  for (const v of ['0.3.0', '0.6.0', null]) assert.equal(classificationRegisterForVersion(v), null, String(v))
})

test('CC-2 (CI03): register structure is checked; a malformed register is treated as absent and real payloads refuse', () => {
  const bad: [string, (r: any) => void][] = [
    ['schema', (r) => { r.schema = 'x' }], ['ref', (r) => { r.decisions[0].id = 'cc-am-05' }], ['status', (r) => { r.decisions[0].status = 'LIVE' }],
    ['kind', (r) => { r.decisions[0].rulings[0].kind = 'UNCLASSIFIED' }], ['adaptation', (r) => { r.decisions[0].rulings[0].adaptation.class = 'FREE' }],
    ['basis', (r) => { r.decisions[0].rulings[0].adaptation.basis = '' }], ['standing', (r) => { r.decisions[0].rulings[0].adaptationValueStanding = 'GUESSED' }],
    ['no rulings', (r) => { r.decisions[0].rulings = [] }], ['conflict', (r) => { r.decisions.push({ ...clone(r.decisions.find((x: any) => x.status === 'IN_FORCE')), id: 'OD-OTHER-01' }) }],
  ]
  for (const [name, m] of bad) {
    const r = clone(WORLDK_CLASSIFICATION_REGISTER); m(r)
    assert.ok(classificationRegisterProblems(r).length > 0, name)
    assert.ok(classificationCodes({ id: 'nar:x', title: 'X', kind: 'SCIENTIFIC', editorial: PUB }, true, r).includes('CLASSIFICATION_REGISTER_UNAVAILABLE'), name)
  }
  assert.deepEqual(classificationCodes({ id: 'nar:x', title: 'X', kind: 'SCIENTIFIC', editorial: PUB }, true, null), ['CLASSIFICATION_REGISTER_UNAVAILABLE'])
})

test('CC-3 (CI03): kind must be a classified WorldK kind for EVERY payload (Face is stricter than before: kind was unchecked)', () => {
  assert.equal(showable(), 'bound', 'positive control: TRADITIONAL binds (synthetic path)')
  for (const kind of ['UNCLASSIFIED', 'FOLKLORE', '', null, undefined, 42, 'traditional']) assert.equal(showable((n) => { n.kind = kind }), 'unavailable', String(kind))
  for (const kind of NARRATIVE_KINDS.filter((k) => k !== 'UNCLASSIFIED')) assert.equal(showable((n) => { n.kind = kind }), 'bound', kind)
  // the superseded NQ21 0.2.0 artefact is UNCLASSIFIED: forged into a showable synthetic payload it still renders nothing
  const old = JSON.parse(readFileSync(new URL('./receiving/worldk/living-forest-governed-projection.local.0.2.0.json', import.meta.url), 'utf8'))
  assert.equal(old.worlds.find((w: any) => w.world === FOREST).narratives[0].kind, 'UNCLASSIFIED')
  const n = old.worlds.find((w: any) => w.world === FOREST).narratives[0]
  n.editorial = { state: 'PUBLISHED', approvalRef: 'OD-WR-04' }; n.provenance = { traditions: ['T'], sensitivity: 'STANDARD', communityReview: 'NOT_APPLICABLE' }
  const a = approveSynthetic({ ...old, synthetic: true })
  assert.equal(resolveWorldNarratives(a.payload, { allowSynthetic: true, approvals: a.approvals }).get(FOREST)?.kind, 'unavailable')
})

test('CC-4 (CI03): adaptation axis: shape always; PUBLISHED TRADITIONAL needs a classified adaptation on real data', () => {
  for (const adaptation of [{ class: 'FREE', basis: 'x' }, { class: 'SOURCE_RETELLING' }, { class: 'SOURCE_RETELLING', basis: '  ' }, 'CREATIVE_ADAPTATION', null]) {
    assert.equal(showable((n) => { n.adaptation = adaptation }), 'unavailable', JSON.stringify(adaptation))
  }
  for (const c of ADAPTATION_CLASSES) assert.equal(showable((n) => { n.adaptation = { class: c, basis: 'b' } }), 'bound', `synthetic keeps WorldK's accepted verdicts: ${c}`)
  const real = (s: object) => classificationCodes({ id: 'nar:other', title: 'Other', kind: 'TRADITIONAL', editorial: PUB, ...s }, true)
  assert.deepEqual(real({}), ['ADAPTATION_UNCLASSIFIED_PUBLISHED'])
  assert.deepEqual(real({ adaptation: { class: 'UNCLASSIFIED', basis: 'x' } }), ['ADAPTATION_UNCLASSIFIED_PUBLISHED'])
  assert.deepEqual(real({ adaptation: ADAPT }), [])
  assert.deepEqual(real({ editorial: { state: 'APPROVED' } }), [], 'publication-time rule applies to PUBLISHED only')
  assert.deepEqual(real({ kind: 'ORIGINAL_PRODUCTION' }), [], 'only TRADITIONAL requires the adaptation axis')
})

test('CC-5 (CI03): rulings bind identities: id, lineage, look-alike; conflicts refuse', () => {
  const r = (s: object) => classificationCodes({ id: 'nar:ramayana', title: 'The Ramayana', kind: 'TRADITIONAL', adaptation: ADAPT, editorial: PUB, ...s }, true)
  assert.deepEqual(r({}), [], 'conforming record')
  assert.deepEqual(r({ kind: 'SCIENTIFIC' }), ['CLASSIFICATION_KIND_CONFLICT'])
  assert.deepEqual(r({ adaptation: { class: 'SOURCE_RETELLING', basis: 'x' } }), ['CLASSIFICATION_ADAPTATION_CONFLICT'])
  assert.deepEqual(r({ adaptation: undefined }), ['ADAPTATION_UNCLASSIFIED_PUBLISHED', 'CLASSIFICATION_ADAPTATION_CONFLICT'])
  assert.deepEqual(r({ id: 'nar:ramayana-retold', lineage: { previousIds: ['sc:ramayana'] } }), [], 'renamed with lineage binds by LINEAGE (WorldK CL-06)')
  assert.deepEqual(r({ id: 'nar:epic-of-rama' }), ['CLASSIFICATION_IDENTITY_MISMATCH'], 'look-alike title under another id (WorldK CL-05)')
  assert.deepEqual(r({ id: 'nar:epic-of-rama', title: 'Epic', aliases: ['RAMAYANA'] }), ['CLASSIFICATION_IDENTITY_MISMATCH'], 'identity key matches aliases')
  assert.deepEqual(r({ id: 'nar:epic-of-rama', title: 'Epic' }), [], 'unrelated narrative: no ruling applies')
})

test('CC-6 (CI03): classification never grants anything: a conforming classification does not rescue the governed projection', () => {
  const p = clone(LIVING_FOREST_GOVERNED_PROJECTION)
  const n = p.worlds.find((w: any) => w.world === FOREST).narratives[0]
  n.adaptation = ADAPT
  for (const v of resolveWorldNarratives(p).values()) assert.equal(v.kind, 'unavailable')
  const why = explainProjectionApprovals(p)!
  assert.deepEqual(why.find((x) => x.kind === 'narrative')!.classification, [], 'classified and conforming')
  assert.ok(why.filter((x) => x.kind === 'chapter').every((c) => !c.resolution.publishable), 'still editorial-only (OD-WR-04)')
})

// ---- CI04 (F-WE-02) ------------------------------------------------------------------------------------------------
const ch = (LIVING_FOREST_GOVERNED_PROJECTION as any).worlds.find((w: any) => w.world === FOREST).narratives[0].chapters[0]
const CTX: ApprovalContext = { register: WORLDK_APPROVAL_REGISTER, projectionPublishedAt: '2026-12-08T00:00:00Z' }
const subj = (displayed: unknown, extra: object = {}) => ({ recordId: ch.id, world: FOREST, state: 'APPROVED', approvalRef: 'OD-WR-04', displayed, ...extra }) as never

test('WE-1 (CI04): a non-string displayed value is a text mismatch, never an exception (WorldK HASH-05)', () => {
  assert.equal(resolveApproval(subj({ title: ch.title }), CTX).editoriallyApproved, true, 'positive control')
  for (const v of [null, undefined, 42, 0, true, {}, [], ['x'], { text: ch.title }, Symbol.for('t'), BigInt(10)]) {
    let r: any
    assert.doesNotThrow(() => { r = resolveApproval(subj({ title: v }), CTX) }, String(typeof v))
    assert.deepEqual([r.editoriallyApproved, r.publishable], [false, false])
    assert.ok(r.codes.includes('APPROVAL_REF_TEXT_MISMATCH'), String(typeof v))
  }
  for (const d of [null, undefined, 'title', 7, [ch.title]]) assert.ok(resolveApproval(subj(d), CTX).codes.includes('APPROVAL_REF_TEXT_MISMATCH'), `displayed=${JSON.stringify(d)}`)
  for (const id of [null, 42, {}]) assert.ok(resolveApproval(subj({ title: ch.title }, { recordId: id }), CTX).codes.includes('APPROVAL_REF_RECORD_MISMATCH'), String(id))
})

test('WE-2 (CI04): explainProjectionApprovals reports malformed records instead of throwing; rendering stays unavailable', () => {
  const mutations: [string, (p: any) => void][] = [
    ['narrative title 42', (p) => { p.worlds[0].narratives[0].title = 42 }],
    ['narrative title null', (p) => { p.worlds[0].narratives[0].title = null }],
    ['chapter title object', (p) => { p.worlds[0].narratives[0].chapters[0].title = { en: 'x' } }],
    ['chapter title array', (p) => { p.worlds[0].narratives[0].chapters[1].title = ['Forest of Memory'] }],
    ['chapters not an array', (p) => { p.worlds[0].narratives[0].chapters = 'five' }],
    ['null chapter entry', (p) => { p.worlds[0].narratives[0].chapters.push(null) }],
    ['null narrative entry', (p) => { p.worlds[0].narratives.push(null) }],
    ['null world entry', (p) => { p.worlds.push(null) }],
    ['collection title number', (p) => { p.worlds[0].collections = [{ id: 'col:x', title: 7, editorial: { state: 'PUBLISHED', approvalRef: 'OD-WR-04' } }] }],
  ]
  for (const [name, m] of mutations) {
    const p = clone(LIVING_FOREST_GOVERNED_PROJECTION)
    p.worlds.sort((a: any, b: any) => (a.world === FOREST ? -1 : b.world === FOREST ? 1 : 0))
    m(p)
    let why: any
    assert.doesNotThrow(() => { why = explainProjectionApprovals(p) }, name)
    if (why) assert.ok(why.every((r: any) => !r.resolution.publishable), name)
    assert.doesNotThrow(() => resolveWorldNarratives(p), name)
    for (const v of resolveWorldNarratives(p).values()) assert.equal(v.kind, 'unavailable', name)
  }
  const p = clone(LIVING_FOREST_GOVERNED_PROJECTION)
  const f = p.worlds.find((w: any) => w.world === FOREST)
  f.narratives[0].chapters[0].title = 42
  const row = explainProjectionApprovals(p)!.find((r) => r.recordId === ch.id)!
  assert.ok(row.resolution.codes.includes('APPROVAL_REF_TEXT_MISMATCH') && !row.resolution.editoriallyApproved)
})

// ---- real-artefact checks (env-gated) -------------------------------------------------------------------------------
const WK = process.env.WORLDK_NQ_WORKTREE
test('CC-R1 (CI03): Face mirrors WorldK classification.ts (schema, classes, kinds, ref grammar) and the register bytes', { skip: !WK || !existsSync(String(WK)) }, () => {
  const src = readFileSync(join(String(WK), 'lib/worldk/narrative/classification.ts'), 'utf8')
  assert.ok(src.includes(`CLASSIFICATION_REGISTER_SCHEMA = "${CLASSIFICATION_REGISTER_SCHEMA}"`))
  assert.ok(src.includes('ADAPTATION_CLASSES = ["SOURCE_RETELLING", "CREATIVE_ADAPTATION", "NOT_AN_ADAPTATION", "UNCLASSIFIED"] as const'))
  assert.ok(src.includes('CLASSIFICATION_REF = /^(?:CC|OD)-[A-Z0-9]+(?:-[A-Z0-9]+)*$/'))
  const types = readFileSync(join(String(WK), 'lib/worldk/narrative/types.ts'), 'utf8')
  assert.ok(types.includes('NARRATIVE_KINDS_V2 = ["TRADITIONAL", "ORIGINAL_PRODUCTION", "SCIENTIFIC", "PARTICIPATORY", "UNCLASSIFIED"] as const'))
  const reg = readFileSync(join(String(WK), 'lib/worldk/narrative/classifications.data.json'))
  // FI12: classifications.data.json is register 1.0.0, now Face's rollback register; 1.1.0 is a separate WorldK file.
  assert.equal(createHash('sha256').update(reg).digest('hex'), WORLDK_CLASSIFICATION_REGISTER_PIN.rollback.sha256)
  const reg11 = join(String(WK), 'lib/worldk/narrative/classifications.1.1.0.data.json')
  if (existsSync(reg11)) assert.equal(createHash('sha256').update(readFileSync(reg11)).digest('hex'), WORLDK_CLASSIFICATION_REGISTER_PIN.sha256)
})

const WE = process.env.WORLDK_WE_REPORT
test('WE-R (CI04): every WorldK content-hash fixture (HASH-01..06) refuses in Face without throwing', { skip: !WE || !existsSync(String(WE)) }, () => {
  const fx = JSON.parse(readFileSync(join(String(WE), 'fixtures/approval-resolution-fixtures.1.0.0.json'), 'utf8'))
  const hash = fx.cases.filter((c: any) => c.group === 'content-hash')
  assert.equal(hash.length, 6)
  for (const c of hash) {
    const s = c.subject
    let r: any
    assert.doesNotThrow(() => { r = resolveApproval({ recordId: s.recordId, world: s.world, state: s.state, approvalRef: s.approvalRef, displayed: s.fields } as never, CTX) }, c.id)
    assert.equal(r.editoriallyApproved, false, c.id)
    assert.ok(r.codes.includes('APPROVAL_REF_TEXT_MISMATCH'), c.id)
  }
  const sha = createHash('sha256').update(readFileSync(join(String(WE), 'receiving/living-forest-governed-projection.local.0.3.0.json'))).digest('hex')
  assert.equal(sha, '4065a53e5170af3494210f44411d1bfff5eb399866ddb4b8200df0e3571eb9b8', 'Face pin = WE15 artefact')
})
