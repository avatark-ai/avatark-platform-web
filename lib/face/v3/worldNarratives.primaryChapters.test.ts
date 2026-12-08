import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { NARRATIVE_PROJECTION_SCHEMA, NARRATIVE_PROJECTION_SCHEMA_V2, resolveWorldNarratives } from './worldNarratives.ts'
import { approveSynthetic } from './testing/syntheticApprovals.ts'

// AVK-FACE-V32-CONTENT-CONVERGENCE-01 FC11 (G-F5 / OD-WR-08): PRIMARY narrative cards list their own chapters.
// All payloads are SYNTHETIC (no real narrative, chapter title or tradition); the real WorldK record is read only by
// the env-gated GF5-R test and must render NOTHING (its editorial cap is IN_REVIEW).
const ch = (part: string, order: number, over: Record<string, unknown> = {}) => ({
  id: `chp:synthetic-a/${part}`, order, title: `SYNTHETIC CHAPTER ${order}`, editorial: { state: 'PUBLISHED', approvalRef: `CC-SYNTHETIC-CH-${order}` }, ...over,
})
const narrative = (over: Record<string, unknown> = {}) => ({
  id: 'nar:synthetic-a', title: 'SYNTHETIC NARRATIVE A', kind: 'TRADITIONAL',
  editorial: { state: 'PUBLISHED', approvalRef: 'CC-SYNTHETIC-1' }, primaryWorld: 'living-forest',
  provenance: { traditions: ['SYNTHETIC-TRADITION'], sensitivity: 'STANDARD', communityReview: 'NOT_APPLICABLE' },
  ...over,
})
const payload = (narratives: unknown[], schema = NARRATIVE_PROJECTION_SCHEMA_V2) => ({
  schema, synthetic: true,
  source: { registrySchema: 'worldk-narrative-registry/0.2.0', registrySha256: 'a'.repeat(64), publishedAt: '2026-12-08T00:00:00Z', approvalRef: 'CC-SYNTHETIC-APPROVAL' },
  worlds: [{ world: 'living-forest', narratives, collections: [] }],
})
const R = (p: unknown) => { const a = approveSynthetic(p); return resolveWorldNarratives(a.payload, { allowSynthetic: true, approvals: a.approvals }) }
const cards = (p: unknown) => { const v = R(p).get('living-forest'); return v?.kind === 'bound' ? v.narratives : null }

test('GF5-1: a PRIMARY card lists its PUBLISHED, approved chapters in reading order', () => {
  const c = cards(payload([narrative({ chapters: [ch('three', 3), ch('one', 1), ch('two', 2)] })]))
  assert.equal(c?.[0].role, 'PRIMARY')
  assert.deepEqual(c?.[0].chapters.map((x) => x.title), ['SYNTHETIC CHAPTER 1', 'SYNTHETIC CHAPTER 2', 'SYNTHETIC CHAPTER 3'])
})

test('GF5-2: unpublished chapters and PUBLISHED chapters without their own approvalRef (G-W1) are withheld', () => {
  const c = cards(payload([narrative({ chapters: [ch('one', 1), ch('two', 2, { editorial: { state: 'IN_REVIEW' } }), ch('three', 3, { editorial: { state: 'PUBLISHED' } }), ch('four', 4, { editorial: { state: 'APPROVED', approvalRef: 'CC-X' } }), ch('five', 5, { title: '<APPROVED-TITLE>' })] })]))
  assert.deepEqual(c?.[0].chapters.map((x) => x.id), ['chp:synthetic-a/one'])
})

test('GF5-3: a chapter can never exceed its narrative: an IN_REVIEW narrative shows no card at all', () => {
  assert.equal(cards(payload([narrative({ editorial: { state: 'IN_REVIEW' }, chapters: [ch('one', 1)] })])), null)
})

test('GF5-4: malformed chapter sets reject the WHOLE projection (fail closed)', () => {
  const bad = [
    payload([narrative({ chapters: [ch('one', 1)] })], NARRATIVE_PROJECTION_SCHEMA), // chapters are a 0.2.0 field
    payload([narrative({ chapters: [{ ...ch('one', 1), id: 'chp:other-narrative/one' }] })]), // chapter of another narrative
    payload([narrative({ chapters: [ch('one', 1), ch('one', 2)] })]), // duplicate id
    payload([narrative({ chapters: [ch('one', 1), ch('two', 1)] })]), // duplicate order
    payload([narrative({ chapters: [ch('one', 0)] })]), // order < 1
    payload([narrative({ chapters: [{ ...ch('one', 1), id: 'ch:synthetic-a/one' }] })]), // Canon id, not a registry chapter id
    payload([narrative({ chapters: 'not-an-array' })]),
  ]
  for (const b of bad) for (const v of R(b).values()) assert.equal(v.kind, 'unavailable', JSON.stringify(b).slice(0, 140))
})

test('GF5-5: no chapters field keeps the pre-FC11 behaviour (narrative-level card with an empty list)', () => {
  assert.deepEqual(cards(payload([narrative()]))?.[0].chapters, [])
})

// GF5-R: the actual WorldK candidate registry (GLOBAL-STORIES-02, IN_REVIEW). Projected as-is it must render nothing.
const REG = process.env.WORLDK_GS02_CANDIDATE_REGISTRY
test('GF5-R: the actual WorldK candidate record (nar:ramayana, 21 chapters, IN_REVIEW) renders no chapter', { skip: !REG || !existsSync(REG) }, () => {
  const reg = JSON.parse(readFileSync(String(REG), 'utf8'))
  const nar = (reg.narratives ?? []).find((n: { id: string }) => n.id === 'nar:ramayana')
  assert.ok(nar && Array.isArray(nar.chapters) && nar.chapters.length === 21)
  const projected = {
    id: nar.id, title: nar.title ?? 'Ramayana', kind: 'TRADITIONAL', editorial: { state: nar.editorial.state }, primaryWorld: 'living-forest',
    provenance: { traditions: ['tradition'], sensitivity: 'SACRED', communityReview: 'NOT_STARTED' },
    chapters: nar.chapters.map((c: { id: string; order: number; title?: string; editorial: { state: string } }) => ({ id: c.id, order: c.order, title: c.title ?? '', editorial: c.editorial })),
  }
  const m = resolveWorldNarratives({ ...payload([projected]), synthetic: false })
  assert.equal(m.get('living-forest')?.kind, 'unavailable')
})
