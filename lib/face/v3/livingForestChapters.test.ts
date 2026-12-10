/* eslint-disable @typescript-eslint/no-explicit-any -- free-form JSON fixtures are deep-cloned and mutated in tests */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, existsSync } from 'node:fs'
import {
  LIVING_FOREST_ACTIVATION, LIVING_FOREST_APPROVED_CHAPTERS as C, LIVING_FOREST_GOVERNED_PROJECTION, LIVING_FOREST_GOVERNED_PROJECTION_PIN, OD_WR_04,
  livingForestApprovalStatus, livingForestChapterSurface, verifyApprovedFields,
} from './livingForestChapters.ts'
import { approveSynthetic } from './testing/syntheticApprovals.ts'

const sha = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex')
// Pins of the generated data file and of the 15 field digests (from the WR11 package).
const DATA_SHA256 = 'd115f7f6b94c82945513a5ebcf5671b2c99460d8076f516dc0b94e8f60716e2f'

test('LF-1: exactly 5 chapters x 3 fields; every text matches its WR11 sha256 byte-for-byte', () => {
  assert.equal(C.length, 5)
  assert.deepEqual(C.map((c) => c.number), [1, 2, 3, 4, 5])
  for (const c of C) for (const f of [c.title, c.hook, c.intro]) assert.equal(sha(f.text), f.sha256, f.textId)
  assert.deepEqual(C.flatMap((c) => [c.title.textId, c.hook.textId, c.intro.textId]), [1, 2, 3, 4, 5].flatMap((n) => [`F7-CH${n}-T`, `F7-CH${n}-H`, `F7-CH${n}-I`]))
  assert.equal(sha(readFileSync(new URL('./livingForestChapters.od-wr-04.json', import.meta.url), 'utf8')), DATA_SHA256)
})

test('LF-2: namespaced identifiers preserved: Canon ch: ids and WorldK chp: registry ids, both nar:ramayana', () => {
  for (const c of C) {
    assert.match(c.canonId, /^ch:ramayana\/0[1-5]-[a-z-]+$/)
    assert.match(c.registryChapterId, /^chp:ramayana\/[a-z0-9-]+$/)
  }
})

test('LF-3: OD-WR-04 approves text only: publication, media and runtime stay unauthorized; the surface is withheld', () => {
  assert.equal(OD_WR_04.decision, 'APPROVE_AS_PREPARED')
  assert.deepEqual({ ...LIVING_FOREST_ACTIVATION }, { publication: false, media: false, runtime: false })
  assert.deepEqual(livingForestChapterSurface(), { kind: 'withheld', reason: 'publication-not-authorized' })
  // FH05: even with a (hypothetical) publication grant, the actual governed WorldK projection publishes nothing:
  // the narrative is IN_REVIEW without a reference and the chapters are APPROVED under EDITORIAL_TEXT only.
  assert.deepEqual(livingForestChapterSurface(undefined, { publication: true }), { kind: 'withheld', reason: 'no-publishable-worldk-record' })
})

// A synthetic, publication-granted copy of the governed projection: the structure is real, the authority is synthetic.
const raised = (chapterRefs: (boolean | undefined)[] = C.map(() => true), mutate: (p: any) => void = () => {}) => {
  const p = JSON.parse(JSON.stringify(LIVING_FOREST_GOVERNED_PROJECTION))
  p.synthetic = true
  const n = p.worlds[0].narratives[0]
  n.editorial = { state: 'PUBLISHED', approvalRef: 'OD-SYNTHETIC' }
  n.provenance = { traditions: ['SYNTHETIC'], sensitivity: 'STANDARD', communityReview: 'NOT_APPLICABLE' }
  n.chapters.forEach((c: any, i: number) => { c.editorial = chapterRefs[i] ? { state: 'PUBLISHED', approvalRef: 'OD-SYNTHETIC' } : { state: 'PUBLISHED' } })
  mutate(p)
  return approveSynthetic(p)
}
const grant = { publication: true }

test('LF-4 (FH07): restricted synthetic fixtures: chapters list in reading order only where each chapter resolves its own approval', () => {
  const all = raised()
  const s = livingForestChapterSurface(all.payload, grant, { allowSynthetic: true, approvals: all.approvals })
  assert.deepEqual(s.kind === 'publishable' && s.chapters.map((c) => c.number), [1, 2, 3, 4, 5])
  const some = raised([true, false, true, false, false])
  const t = livingForestChapterSurface(some.payload, grant, { allowSynthetic: true, approvals: some.approvals })
  assert.deepEqual(t.kind === 'publishable' && t.chapters.map((c) => c.number), [1, 3], 'chapters without their own reference are withheld')
  // out-of-order registry order is re-sorted into reading order
  const shuffled = raised(undefined, (p) => p.worlds[0].narratives[0].chapters.reverse())
  const u = livingForestChapterSurface(shuffled.payload, grant, { allowSynthetic: true, approvals: shuffled.approvals })
  assert.deepEqual(u.kind === 'publishable' && u.chapters.map((c) => c.number), [1, 2, 3, 4, 5])
  // chapter cannot exceed its narrative; synthetic without opt-in; no publication grant
  const inReview = raised(undefined, (p) => { p.worlds[0].narratives[0].editorial = { state: 'IN_REVIEW' } })
  assert.equal(livingForestChapterSurface(inReview.payload, grant, { allowSynthetic: true, approvals: inReview.approvals }).kind, 'withheld')
  assert.equal(livingForestChapterSurface(all.payload, grant).kind, 'withheld', 'synthetic data never binds without opt-in')
  assert.deepEqual(livingForestChapterSurface(all.payload, LIVING_FOREST_ACTIVATION, { allowSynthetic: true, approvals: all.approvals }), { kind: 'withheld', reason: 'publication-not-authorized' })
})

test('LF-5 (FH07): a listed title that differs from the approved bytes is withheld even when its own approval matches it', () => {
  // the synthetic decision is computed over the EDITED title, so only Face's approved-text check can catch it
  const edited = raised(undefined, (p) => { p.worlds[0].narratives[0].chapters[0].title = 'Forest of Exile.' })
  assert.deepEqual(livingForestChapterSurface(edited.payload, grant, { allowSynthetic: true, approvals: edited.approvals }), { kind: 'withheld', reason: 'approved-text-mismatch' })
})

test('LF-6 (FH05, CI03, FI04, FI12): the governed projection is the pinned 0.5.0 handoff artefact; its records resolve as editorially approved, never publishable', () => {
  const raw = readFileSync(new URL('./receiving/worldk/living-forest-governed-projection.local.0.5.0.json', import.meta.url))
  assert.equal(createHash('sha256').update(raw).digest('hex'), LIVING_FOREST_GOVERNED_PROJECTION_PIN.sha256)
  const rb = readFileSync(new URL('./receiving/worldk/living-forest-governed-projection.local.0.4.0.json', import.meta.url))
  assert.equal(createHash('sha256').update(rb).digest('hex'), LIVING_FOREST_GOVERNED_PROJECTION_PIN.rollback.sha256, 'rollback 0.4.0 artefact kept byte-identical')
  assert.equal(LIVING_FOREST_GOVERNED_PROJECTION_PIN.supersedes.sha256, LIVING_FOREST_GOVERNED_PROJECTION_PIN.rollback.sha256)
  const prev = readFileSync(new URL('./receiving/worldk/living-forest-governed-projection.local.0.3.0.json', import.meta.url))
  assert.equal(createHash('sha256').update(prev).digest('hex'), LIVING_FOREST_GOVERNED_PROJECTION_PIN.lineage[0].sha256, 'WE15 0.3.0 artefact kept byte-identical for lineage')
  const old = readFileSync(new URL('./receiving/worldk/living-forest-governed-projection.local.0.2.0.json', import.meta.url))
  assert.equal(createHash('sha256').update(old).digest('hex'), LIVING_FOREST_GOVERNED_PROJECTION_PIN.lineage[1].sha256, 'NQ21 artefact kept byte-identical for lineage')
  const g = LIVING_FOREST_GOVERNED_PROJECTION as any
  assert.deepEqual([g.synthetic, g.governance.mode, g.governance.publicNarrative, g.governance.media, g.governance.runtime], [false, 'LOCAL_INTEGRATION_ONLY', false, false, false])
  const status = livingForestApprovalStatus()!
  const nar = status.find((r) => r.kind === 'narrative')!
  assert.deepEqual([nar.state, nar.resolution.codes[0]], ['IN_REVIEW', 'APPROVAL_REF_MISSING'])
  // FI04/FI12: the pinned projection emits `narrative.adaptation` equal to the IN_FORCE ruling (class AND basis): no
  // classification code. This adds no authority: the record stays IN_REVIEW and unpublishable.
  assert.deepEqual(nar.classification, [])
  const chapters = status.filter((r) => r.kind === 'chapter')
  assert.equal(chapters.length, 5)
  for (const c of chapters) assert.deepEqual([c.state, c.resolution.editoriallyApproved, c.resolution.publishable, c.resolution.codes], ['APPROVED', true, false, ['RECORD_NOT_PUBLISHED', 'APPROVAL_REF_NOT_PUBLICATION_AUTHORITY']], c.recordId)
})

test('LF-7 (FH06): all 15 approved fields agree byte-for-byte across WR11 extraction, the OD-WR-04 register decision and the governed projection', () => {
  assert.deepEqual(verifyApprovedFields(), [])
  const p = JSON.parse(JSON.stringify(LIVING_FOREST_GOVERNED_PROJECTION))
  p.approvedText[7].text += ' '
  p.worlds[0].narratives[0].chapters[4].title = 'Forest meets the Sea'
  const bad = verifyApprovedFields(p)
  assert.equal(bad.length, 2, bad.join('\n'))
  assert.ok(bad.some((b) => b.includes('governed projection approvedText disagrees')) && bad.some((b) => b.includes('chapter title disagrees')))
})

// LF-R: byte-identity against the actual WR11 package (env-gated; the package lives in the WorldK lane's report).
const PKG = process.env.WORLDK_WR11_PACKAGE
test('LF-R: every field equals the WR11 package text byte-for-byte, and the package form stays blank', { skip: !PKG || !existsSync(PKG) }, () => {
  const raw = readFileSync(String(PKG))
  assert.equal(createHash('sha256').update(raw).digest('hex'), OD_WR_04.packageSha256)
  const pkg = JSON.parse(raw.toString('utf8'))
  pkg.chapters.forEach((c: Record<string, { text: string }> & { canonId: string }, i: number) => {
    assert.equal(c.canonId, C[i].canonId)
    for (const k of ['title', 'hook', 'intro'] as const) assert.equal(Buffer.compare(Buffer.from(c[k].text, 'utf8'), Buffer.from(C[i][k].text, 'utf8')), 0)
  })
  assert.equal(pkg.ownerDecisionForm.decision, null, 'Face never fills the WorldK form')
})
