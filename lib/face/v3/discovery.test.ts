import { test } from 'node:test'
import assert from 'node:assert/strict'
import { WORLDS } from '../registry/catalogue.ts'
import { BOOK_SOURCE_NOTICE, BOOK_TITLE, ENGINE_STAGES, WATER_DOMAINS, resolveBookView, resolveScienceView } from './discoveryContracts.ts'
import { V3_AVAILABILITY_LABELS, V3_COPY, V3_EXPLORATIONS, V3_PATHWAYS, V3_PILLARS } from './copy.ts'
import { LABEL_EXPLANATIONS } from './labels.ts'

const validBook = {
  contract_version: 'AVK-FACE-G-BOOK-RO-v1.0',
  source_lane: 'G-BOOK',
  source_artifact_id: 'AVK-BOOK-NB-v0.1.0',
  provenance: { editorial_authority: 'Session B / G-BOOK', verified_at: '2026-11-29T00:00:00Z', checksum_sha256: 'a'.repeat(64) },
  book_metadata: {
    canonical_title: BOOK_TITLE, manuscript_status: 'in_development', public_availability: 'editorial_overview_only',
    approved_summary: 'SYNTHETIC TEST SUMMARY',
    approved_excerpts: [
      { excerpt_id: 'X1', heading: 'H', verbatim_text: 'SYNTHETIC', clearance_status: 'approved_for_public_face' },
      { excerpt_id: 'X2', heading: 'H2', verbatim_text: 'WITHHELD', clearance_status: 'withheld_pending_clearance' },
    ],
  },
  living_companion: { enabled: true, status: 'x', entry_url: 'https://companion.evil.test', limitation_notice: 'x' },
}

test('B-1: no payload -> frozen title, Manuscript In Development badge and source notice only (G05 §3.3)', () => {
  assert.deepEqual(resolveBookView(null), { kind: 'unavailable', title: BOOK_TITLE, badge: 'Manuscript In Development', notice: BOOK_SOURCE_NOTICE })
})

test('B-2: any provenance / contract defect fails closed to unavailable', () => {
  const mut = (f: (p: typeof validBook) => void) => { const p = structuredClone(validBook); f(p); return resolveBookView(p).kind }
  assert.equal(mut(() => {}), 'bound')
  assert.equal(mut((p) => { p.contract_version = 'v2' }), 'unavailable')
  assert.equal(mut((p) => { p.source_lane = 'G-SCIENCE' }), 'unavailable')
  assert.equal(mut((p) => { p.provenance.checksum_sha256 = 'nothex' }), 'unavailable')
  assert.equal(mut((p) => { p.provenance.verified_at = '<ISO-8601-TIMESTAMP-FROM-G-BOOK>' }), 'unavailable')
  assert.equal(mut((p) => { p.provenance.editorial_authority = 'someone' }), 'unavailable')
  assert.equal(mut((p) => { p.book_metadata.canonical_title = 'Other' }), 'unavailable')
  assert.equal(mut((p) => { p.book_metadata.approved_summary = '<VERBATIM-APPROVED-SUMMARY-FROM-G-BOOK>' }), 'unavailable', 'G05 template placeholders never render')
})

test('B-3: only approved excerpts render; the Living Companion stays unavailable whatever the payload says', () => {
  const v = resolveBookView(validBook)
  assert.equal(v.kind, 'bound')
  if (v.kind !== 'bound') return
  assert.deepEqual(v.excerpts, [{ heading: 'H', text: 'SYNTHETIC' }])
  assert.equal(v.companionAvailable, false)
})

test('S-1: science is never bound without a signed artifact verifier; W13 stages 4-5 are inactive', () => {
  assert.equal(resolveScienceView({ anything: true }).bound, false)
  assert.deepEqual(ENGINE_STAGES.map((s) => s.name), ['Physical-Method Qualification', 'Learned-Model Qualification', 'Candidate Method Selection', 'Execution', 'Independent Evaluation'])
  for (const s of ENGINE_STAGES.slice(3)) assert.match(s.state, /^Inactive\./)
  assert.ok(!ENGINE_STAGES.some((s) => /\d\.\d{3}|residual|validated/i.test(s.state)), 'no residuals or validation claims')
})

test('S-2: water domains connect to real WorldK worlds (by slug); Colorado connects to Living Frontier', () => {
  const slugs = new Set(WORLDS.map((w) => w.slug))
  assert.equal(WATER_DOMAINS.length, 3)
  for (const d of WATER_DOMAINS) for (const s of d.connectedWorldSlugs) assert.ok(slugs.has(s), s)
  assert.deepEqual(WATER_DOMAINS[1]?.connectedWorldSlugs, ['living-frontier', 'living-civilization'])
})

test('G-1: frozen G05 inventories have their exact sizes and labels', () => {
  assert.equal(V3_PILLARS.length, 4)
  assert.deepEqual(V3_PILLARS.map((p) => p.code), ['DT4H', 'DT4I', 'DT4M', 'DT4C'])
  assert.equal(V3_EXPLORATIONS.length, 7)
  assert.equal(V3_PATHWAYS.length, 4)
  assert.deepEqual(V3_AVAILABILITY_LABELS, ['Public Discovery', 'Protected Preview', 'Planned Content', 'Illustrative Demonstration'])
  for (const l of V3_AVAILABILITY_LABELS) assert.ok(LABEL_EXPLANATIONS[l].length > 0)
  // FINAL-02A (OA-2): the flagship CTA pin moves to the owner-approved text (world entry is not authorised).
  assert.equal(V3_COPY['CPY-HERO-04'], 'Discover Living Forest')
})

test('G-2: no internal milestone codes in consumer copy (G05 ENG-FACE-08)', () => {
  const all = JSON.stringify([V3_COPY, V3_PATHWAYS, V3_PILLARS, V3_EXPLORATIONS, LABEL_EXPLANATIONS, BOOK_SOURCE_NOTICE])
  assert.doesNotMatch(all, /\bG0[1-5]\b|ENG-FACE|CE0[13]|fixture|mock|Open now/i)
})
