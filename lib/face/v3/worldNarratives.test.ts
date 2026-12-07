import { test } from 'node:test'
import assert from 'node:assert/strict'
import { WORLDS } from '../registry/catalogue.ts'
import { NARRATIVE_DESTINATION_ALLOWLIST, NARRATIVE_PROJECTION_SCHEMA, resolveWorldNarratives } from './worldNarratives.ts'

// AVK-FACE-V31A-CHAIN-01 FA23/FA24. All payloads are SYNTHETIC test inputs (no real narrative, title or tradition).
const narrative = (over: Record<string, unknown> = {}) => ({
  id: 'nar:synthetic-a', title: 'SYNTHETIC NARRATIVE A', kind: 'TRADITIONAL',
  editorial: { state: 'PUBLISHED', approvalRef: 'CC-SYNTHETIC-1' },
  primaryWorld: 'living-forest', secondaryWorlds: ['living-sea'],
  provenance: { traditions: ['SYNTHETIC-TRADITION'], regions: ['SYNTHETIC-REGION'], languages: ['xx'], sensitivity: 'STANDARD', communityReview: 'NOT_APPLICABLE' },
  expressions: [{ product: 'cinemak', media: { state: 'NONE' }, runtime: { state: 'INACTIVE' }, release: { state: 'NOT_RELEASED' } }],
  ...over,
})
const payload = (worlds: unknown[]) => ({
  schema: NARRATIVE_PROJECTION_SCHEMA, synthetic: true,
  source: { registrySchema: 'worldk-narrative-registry/0.1.0', registrySha256: 'a'.repeat(64), publishedAt: '2026-12-07T00:00:00Z', approvalRef: 'CC-SYNTHETIC-APPROVAL' },
  worlds,
})
const forest = (narratives: unknown[], collections: unknown[] = []) => ({ world: 'living-forest', narratives, collections })

test('WN-1: no projection -> all fifteen WorldK worlds unavailable (truthful default)', () => {
  const m = resolveWorldNarratives(null)
  assert.equal(m.size, 15)
  assert.deepEqual([...m.keys()].sort(), WORLDS.map((w) => w.slug).sort())
  for (const v of m.values()) assert.equal(v.kind, 'unavailable')
})

test('WN-2: a valid synthetic projection binds only PUBLISHED narratives under their primary world', () => {
  const m = resolveWorldNarratives(payload([forest([narrative(), narrative({ id: 'nar:synthetic-b', editorial: { state: 'IN_REVIEW' } })])]))
  const v = m.get('living-forest')
  assert.equal(v?.kind, 'bound')
  assert.deepEqual(v?.kind === 'bound' && v.narratives.map((n) => n.id), ['nar:synthetic-a'])
  assert.equal(m.get('living-sea')?.kind, 'unavailable', 'a secondary association never binds a world on its own')
})

test('WN-3: any envelope or identity defect rejects the WHOLE projection (fail closed)', () => {
  const bad = [
    { ...payload([forest([narrative()])]), schema: 'v2' },
    { ...payload([forest([narrative()])]), source: { registrySchema: 'worldk-narrative-registry/0.1.0', registrySha256: 'nothex', publishedAt: '2026-12-07T00:00:00Z', approvalRef: 'x' } },
    payload([{ world: 'living-atlantis', narratives: [], collections: [] }]),
    payload([forest([]), forest([])]),
    payload([forest([narrative(), narrative()])]),
    payload([forest([narrative({ primaryWorld: 'living-sea' })])]),
    payload([forest([narrative({ secondaryWorlds: ['W01'] })])]),
    payload([forest([narrative({ id: 'Bad Id!' })])]),
    payload([forest([narrative()], [{ id: 'col:a', title: 'A', flagship: true, editorial: { state: 'PUBLISHED' }, memberNarrativeIds: [] }, { id: 'col:b', title: 'B', flagship: true, editorial: { state: 'PUBLISHED' }, memberNarrativeIds: [] }])]),
  ]
  for (const b of bad) for (const v of resolveWorldNarratives(b).values()) assert.equal(v.kind, 'unavailable', JSON.stringify(b).slice(0, 80))
})

test('WN-4: sacred or living-tradition narratives need completed community review; template placeholders never render', () => {
  const sacred = narrative({ provenance: { traditions: ['SYNTHETIC'], sensitivity: 'SACRED', communityReview: 'IN_PROGRESS' } })
  assert.equal(resolveWorldNarratives(payload([forest([sacred])])).get('living-forest')?.kind, 'unavailable')
  const reviewed = narrative({ provenance: { traditions: ['SYNTHETIC'], sensitivity: 'LIVING_TRADITION', communityReview: 'COMPLETE' } })
  assert.equal(resolveWorldNarratives(payload([forest([reviewed])])).get('living-forest')?.kind, 'bound')
  const tmpl = narrative({ title: '<APPROVED-TITLE>' })
  assert.equal(resolveWorldNarratives(payload([forest([tmpl])])).get('living-forest')?.kind, 'unavailable')
  assert.equal(resolveWorldNarratives(payload([forest([narrative({ editorial: { state: 'PUBLISHED' } })])])).get('living-forest')?.kind, 'unavailable', 'PUBLISHED needs an approvalRef')
})

test('WN-5: editorial, media, runtime and release stay independent; no action without every gate + allowlist', () => {
  assert.deepEqual(NARRATIVE_DESTINATION_ALLOWLIST, [])
  const cleared = narrative({ expressions: [{ product: 'streamk', media: { state: 'QUALIFIED', clearanceRef: 'CR-SYNTH' }, runtime: { state: 'INACTIVE' }, release: { state: 'NOT_RELEASED' }, destination: { href: 'https://www.streamk.ai/watch/x' } }] })
  const v = resolveWorldNarratives(payload([forest([cleared])])).get('living-forest')
  assert.ok(v?.kind === 'bound')
  const card = v.kind === 'bound' ? v.narratives[0]! : null
  assert.deepEqual(card?.states, { editorial: 'PUBLISHED', media: 'QUALIFIED', runtime: 'INACTIVE', release: 'NOT_RELEASED' })
  assert.equal(card?.actionHref, null)
  const released = narrative({ expressions: [{ product: 'streamk', media: { state: 'QUALIFIED', clearanceRef: 'CR-SYNTH' }, runtime: { state: 'ACTIVE' }, release: { state: 'RELEASED' }, destination: { href: 'https://www.streamk.ai/watch/x?token=abc' } }] })
  const r = resolveWorldNarratives(payload([forest([released])])).get('living-forest')
  assert.equal(r?.kind === 'bound' && r.narratives[0]!.actionHref, null, 'empty allowlist; identity-bearing href refused')
  const noClearance = narrative({ expressions: [{ product: 'streamk', media: { state: 'QUALIFIED' }, runtime: { state: 'INACTIVE' }, release: { state: 'RELEASED' } }] })
  const n = resolveWorldNarratives(payload([forest([noClearance])])).get('living-forest')
  assert.equal(n?.kind === 'bound' && n.narratives[0]!.states.media, 'NONE', 'QUALIFIED without a clearance ref is not qualified')
})

test('WN-6: flagship collection binds only published members; at most one per world', () => {
  const col = { id: 'col:synthetic-flagship', title: 'SYNTHETIC FLAGSHIP', flagship: true, editorial: { state: 'PUBLISHED' }, memberNarrativeIds: ['nar:synthetic-a', 'nar:synthetic-hidden'] }
  const v = resolveWorldNarratives(payload([forest([narrative(), narrative({ id: 'nar:synthetic-hidden', editorial: { state: 'DRAFT' } })], [col])])).get('living-forest')
  assert.deepEqual(v?.kind === 'bound' && v.flagshipCollection, { id: 'col:synthetic-flagship', title: 'SYNTHETIC FLAGSHIP', narrativeIds: ['nar:synthetic-a'] })
  const draftCol = { ...col, editorial: { state: 'IN_REVIEW' } }
  const d = resolveWorldNarratives(payload([forest([narrative()], [draftCol])])).get('living-forest')
  assert.equal(d?.kind === 'bound' && d.flagshipCollection, null)
})

test('WN-7: international provenance labels pass through bounded; nothing else is invented', () => {
  const many = narrative({ provenance: { traditions: Array.from({ length: 20 }, (_, i) => `T${i}`), languages: ['xx', 42, '<x>'], sensitivity: 'STANDARD', communityReview: 'NOT_APPLICABLE' } })
  const v = resolveWorldNarratives(payload([forest([many])])).get('living-forest')
  const c = v?.kind === 'bound' ? v.narratives[0]! : null
  assert.equal(c?.traditions.length, 12)
  assert.deepEqual(c?.languages, ['xx'])
  assert.deepEqual(c?.regions, [])
})
