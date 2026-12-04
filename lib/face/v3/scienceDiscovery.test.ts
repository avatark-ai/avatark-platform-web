// AVK-FACE-V3-FINAL-02A H17-H20: Scientific Intelligence destinations, exploration classification and Water framing.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
// FINAL-02B pin moves (OD-J03 TR-16 / OD-J05): SD-4 pins the owner's replacement Water text exactly (was the
// engineering framing line); SD-3b adds the approved subject classifications. No assertion removed.
import { EXPLORATION_CLASSES, EXPLORATION_STATUS, EXPLORATION_SUBJECT, SCIENCE_DESTINATIONS, WATER_DOMAIN_DESCRIPTOR, WATER_INTRODUCTION, WATER_QUALIFICATION } from './scienceDiscovery.ts'
import { CLASSIFICATION_LABEL, resolveScienceView, WATER_DOMAINS } from './discoveryContracts.ts'
import { V3_EXPLORATIONS } from './copy.ts'
import { EVIDENCE_NOT_BOUND, PLANNED_CONTENT, UNAVAILABLE } from '../../book/availabilityLabels.ts'

test('SD-1: the five OA-6 destinations, in order, each with an honest availability label', () => {
  assert.deepEqual(SCIENCE_DESTINATIONS.map((d) => d.name), ['Scientific Atlas', 'Physical Systems Explorer', 'Computational Laboratory', 'Evidence Library', 'My Investigations'])
  for (const d of SCIENCE_DESTINATIONS) assert.ok([UNAVAILABLE, PLANNED_CONTENT].includes(d.availability), d.name)
  // No destination claims bound evidence.
  for (const d of SCIENCE_DESTINATIONS) assert.ok(d.evidence === null || d.evidence === EVIDENCE_NOT_BOUND, d.name)
  assert.equal(SCIENCE_DESTINATIONS.find((d) => d.id === 'evidence')!.availability, UNAVAILABLE)
  assert.equal(SCIENCE_DESTINATIONS.find((d) => d.id === 'investigations')!.availability, UNAVAILABLE)
  assert.equal(SCIENCE_DESTINATIONS.find((d) => d.id === 'explorer')!.availability, UNAVAILABLE)
})

test('SD-2: no destination is activated: no route directory exists for any of them, and the page renders none as a link', () => {
  for (const seg of ['atlas', 'explorer', 'laboratory', 'evidence', 'investigations', 'scientific-atlas', 'science', 'book', 'read', 'companion', 'my-reading']) {
    assert.equal(existsSync(join(process.cwd(), 'app/(consumer)/ideas', seg)), false, seg)
    assert.equal(existsSync(join(process.cwd(), 'app/(consumer)', seg)), false, seg)
  }
  const page = readFileSync(join(process.cwd(), 'app/(consumer)/ideas/page.tsx'), 'utf8')
  assert.doesNotMatch(page, /href=\{?[`'"]\/ideas\//)
  const destinationBlocks = page.match(/face-v3-destination"[\s\S]*?<\/li>/g) ?? []
  assert.equal(destinationBlocks.length, 2)
  for (const b of destinationBlocks) assert.doesNotMatch(b, /<Link|<a\b|href=/)
})

test('SD-3: explorations: every one a planned experience; research class unassigned without an authoritative source; evidence never qualified', () => {
  assert.deepEqual(EXPLORATION_STATUS.map((e) => e.id), V3_EXPLORATIONS.map((e) => e.id))
  assert.equal(EXPLORATION_STATUS.length, 7)
  for (const e of EXPLORATION_STATUS) {
    assert.equal(e.consumer, 'Planned experience')
    assert.equal(e.research, null)
    assert.equal(e.evidence, EVIDENCE_NOT_BOUND)
  }
  assert.deepEqual([...EXPLORATION_CLASSES], ['Research program', 'Illustrative exploration', 'Engineering prototype', 'Qualified scientific evidence', 'Available consumer experience', 'Planned experience'])
  assert.ok(!EXPLORATION_STATUS.some((e) => (e.consumer as string) === 'Available consumer experience'))
})

test('SD-4: Water domains: directive descriptors verbatim; Kalpasar proposed, never completed; no partnership, causality or coastal inference', () => {
  assert.deepEqual(WATER_DOMAIN_DESCRIPTOR, {
    'ATLAS-WATER-001': 'Existing Netherlands infrastructure.',
    'ATLAS-WATER-002': 'Existing United States basin and infrastructure.',
    'ATLAS-WATER-003': 'Proposed Gulf of Khambhat infrastructure.',
  })
  const kalpasar = WATER_DOMAINS.find((d) => d.atlasId === 'ATLAS-WATER-003')!
  assert.equal(CLASSIFICATION_LABEL[kalpasar.classification], 'Proposed Infrastructure')
  assert.equal(WATER_INTRODUCTION, 'Three regions. Three approaches to water. Explore how societies understand, manage and reshape their relationship with water across generations.')
  assert.equal(WATER_QUALIFICATION, 'A comparative research exploration of existing and proposed infrastructure. No institutional partnership or direct historical causality is implied.')
  const all = JSON.stringify([WATER_DOMAIN_DESCRIPTOR, WATER_INTRODUCTION, WATER_QUALIFICATION, CLASSIFICATION_LABEL])
  assert.doesNotMatch(all, /\b(completed|built|operational|partner(ship)?s? with|inspired by|led to|caused|because of|applies to (the )?coast|coastal applicab)/i)
  assert.match(WATER_QUALIFICATION, /No institutional partnership/)
  assert.match(WATER_QUALIFICATION, /direct historical causality is implied/)
  // Restricted aspiration never appears in consumer science copy.
  assert.doesNotMatch(all, /\bMAF\b|million acre[- ]feet|2\s?MAF/i)
  const page = readFileSync(join(process.cwd(), 'app/(consumer)/ideas/page.tsx'), 'utf8')
  assert.doesNotMatch(page, /\bMAF\b|acre[- ]feet/i)
})

test('SD-5: the science projection is never bound: missing artifact, unbound evidence and a well-formed payload all stay unbound', () => {
  for (const p of [null, undefined, {}, { contract_version: 'x' }, { signed: true, results: [{ residual: 0 }] }]) {
    const v = resolveScienceView(p)
    assert.equal(v.bound, false)
    assert.equal(v.domains, WATER_DOMAINS)
    assert.doesNotMatch(JSON.stringify(v), /residual|validated|result:/i)
  }
})

test('SD-6: consumer science copy carries no internal codes or vendor/process language', () => {
  const all = JSON.stringify([SCIENCE_DESTINATIONS, WATER_DOMAIN_DESCRIPTOR, WATER_INTRODUCTION, WATER_QUALIFICATION, EXPLORATION_SUBJECT])
  assert.doesNotMatch(all, /\bG0[1-5]\b|ENG-FACE|fixture|mock|synthetic|StudioK|Claude|Gemini/i)
})

test('SD-3b: the seven approved subject classifications, verbatim, independent of epistemic class, evidence and availability', () => {
  assert.deepEqual(EXPLORATION_STATUS.map((e) => [e.id, e.subject]), [
    ['EXP-01', 'Hydrology, water infrastructure and civilizational systems.'],
    ['EXP-02', 'Geothermal energy and coupled physical systems.'],
    ['EXP-03', 'Agricultural and industrial systems intelligence.'],
    ['EXP-04', 'Acoustics, physical modeling and human expression.'],
    ['EXP-05', 'Computational economics and scientific trust.'],
    ['EXP-06', 'Human-centered intelligence and digital twins.'],
    ['EXP-07', 'Collective modeling and participatory systems.'],
  ])
  // a subject never sets or implies the other dimensions
  for (const e of EXPLORATION_STATUS) {
    assert.equal(e.research, null); assert.equal(e.evidence, EVIDENCE_NOT_BOUND); assert.equal(e.consumer, 'Planned experience')
    assert.doesNotMatch(e.subject, /validated|qualified|proven|available|ready|operational|published/i)
  }
  // one registry: the subject map has exactly the exploration ids, no extra records
  assert.deepEqual(Object.keys(EXPLORATION_SUBJECT).sort(), EXPLORATION_STATUS.map((e) => e.id).sort())
  const page = readFileSync(join(process.cwd(), 'app/(consumer)/ideas/page.tsx'), 'utf8')
  assert.match(page, /\{e\.subject\}/)
})
