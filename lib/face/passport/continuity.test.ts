// AVK-FACE-V3-FINAL-02B J19: Living Passport continuity, synthetic cases only (no real identity, store or network).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { BROKER_INTEGRATION_ENABLED } from '../identity/broker.ts'
import { buildDomainAvailability, CONTINUITY_COPY, continueTo, JOURNEY_DOMAINS, resolveContinuity, type ContinuityContext, type JourneyAnchor } from './continuity.ts'

const ALL_ON = { worlds: true, reading: true, investigations: true, experiences: true } as const
const forest: JourneyAnchor = { domain: 'worlds', ref: 'pp-1', label: 'Living Forest', destination: '/worlds/living-forest' }
const reading: JourneyAnchor = { domain: 'reading', ref: 'rd-1', label: 'Chapter 3', destination: '/ideas', historical: true }
const ctx = (over: Partial<ContinuityContext> = {}): ContinuityContext => ({
  state: 'returning', consent: 'granted', available: ALL_ON,
  sources: { worlds: { kind: 'ok', anchors: [forest] }, reading: { kind: 'ok', anchors: [reading] } }, ...over,
})
const by = (views: ReturnType<typeof resolveContinuity>) => Object.fromEntries(views.map((v) => [v.domain, v]))

test('PC-1: one journey, four domains in order, each with a single system of record', () => {
  assert.deepEqual(JOURNEY_DOMAINS.map((d) => d.name), ['My Worlds', 'My Reading', 'My Investigations', 'My Experiences'])
  assert.equal(new Set(JOURNEY_DOMAINS.map((d) => d.source)).size, 4)
  assert.deepEqual(resolveContinuity(ctx()).map((v) => v.domain), ['worlds', 'reading', 'investigations', 'experiences'])
})

test('PC-2: in this build only nothing is connected: broker closed, My Reading / Investigations unavailable, no Experiences contract', () => {
  assert.deepEqual({ ...buildDomainAvailability(false) }, { worlds: false, reading: false, investigations: false, experiences: false })
  assert.equal(buildDomainAvailability(true).worlds, true)
  for (const v of resolveContinuity(ctx({ available: buildDomainAvailability(false) }))) assert.equal(v.state, 'unavailable')
})

test('PC-3: anonymous discovery: discovery only, even when a source supplied data (no silent capture)', () => {
  for (const v of resolveContinuity(ctx({ state: 'anonymous' }))) assert.equal(v.state, 'discovery')
})

test('PC-4: consent absent or unknown: consent-required in every connected domain, never entries; granted shows entries', () => {
  for (const consent of ['absent', 'unknown'] as const) for (const v of resolveContinuity(ctx({ consent }))) assert.equal(v.state, 'consent-required')
  const g = by(resolveContinuity(ctx()))
  assert.equal(g.worlds.state, 'entries'); assert.equal(g.reading.state, 'entries')
})

test('PC-5: returning visitor: each domain shows only its own anchors; nothing is merged or re-homed', () => {
  const crossed = ctx({ sources: { worlds: { kind: 'ok', anchors: [forest, reading] }, reading: { kind: 'absent' } } })
  const v = by(resolveContinuity(crossed))
  assert.equal(v.worlds.state, 'entries')
  if (v.worlds.state === 'entries') { assert.deepEqual(v.worlds.anchors.map((a) => a.ref), ['pp-1']); assert.equal(v.worlds.rejected, 1) }
  assert.equal(v.reading.state, 'empty') // the reading anchor delivered by the Worlds source is NOT moved into My Reading
  assert.equal(v.experiences.state, 'empty')
})

test('PC-6: unavailable saved destination keeps its label with no destination; explicit continue returns null', () => {
  const gone: JourneyAnchor = { domain: 'worlds', ref: 'pp-2', label: 'A withdrawn place', destination: '/worlds/living-nowhere' }
  const hostile: JourneyAnchor = { domain: 'worlds', ref: 'pp-3', label: 'Elsewhere', destination: 'https://evil.test/x' }
  const tokened: JourneyAnchor = { domain: 'worlds', ref: 'pp-4', label: 'Tokened', destination: '/worlds?token=abc' }
  const v = by(resolveContinuity(ctx({ sources: { worlds: { kind: 'ok', anchors: [forest, gone, hostile, tokened] } } })))
  assert.equal(v.worlds.state, 'entries')
  if (v.worlds.state === 'entries') {
    assert.deepEqual(v.worlds.anchors.map((a) => a.destination), ['/worlds/living-forest', null, null, null])
    assert.equal(v.worlds.anchors[1].label, 'A withdrawn place')
    assert.equal(continueTo(v.worlds.anchors[0]), '/worlds/living-forest')
    assert.equal(continueTo(v.worlds.anchors[1]), null)
  }
})

test('PC-7: storage failure fails closed per domain (no fallback to another domain or a local copy)', () => {
  const v = by(resolveContinuity(ctx({ sources: { worlds: { kind: 'failed' }, reading: { kind: 'ok', anchors: [reading] } } })))
  assert.equal(v.worlds.state, 'storage-failed'); assert.equal(v.reading.state, 'entries')
  for (const x of resolveContinuity(ctx({ state: 'projection-unavailable' }))) assert.equal(x.state, 'storage-failed')
})

test('PC-8: a historical reading anchor stays historical and is never re-mapped (no silent migration)', () => {
  const v = by(resolveContinuity(ctx()))
  assert.equal(v.reading.state, 'entries')
  if (v.reading.state === 'entries') { assert.equal(v.reading.anchors[0].historical, true); assert.equal(v.reading.anchors[0].ref, 'rd-1'); assert.equal(v.reading.anchors[0].destination, '/ideas') }
})

test('PC-9: expired and restricted (not-permitted) principals see no data in any domain', () => {
  for (const v of resolveContinuity(ctx({ state: 'expired' }))) assert.equal(v.state, 'expired')
  for (const v of resolveContinuity(ctx({ state: 'not-permitted' }))) assert.equal(v.state, 'restricted')
})

test('PC-10: no storage, network, persistence or client use in the model or its presentation; rendered on My Journey only (FINAL-03 AC-K09-1)', () => {
  const strip = (p: string) => readFileSync(join(process.cwd(), p), 'utf8').replace(/^\s*\/\/.*$/gm, '')
  for (const p of ['lib/face/passport/continuity.ts', 'components/face/passport/Continuity.tsx']) {
    assert.doesNotMatch(strip(p), /localStorage|sessionStorage|indexedDB|document\.cookie|cookies\(|fetch\(|XMLHttpRequest|'use client'|writeFile|process\.env|useState|useEffect/)
  }
  const page = strip('app/(consumer)/my-journey/page.tsx')
  assert.match(page, /<Continuity views=\{continuity\} \/>/)
  // wiring: availability from the closed broker constant, no consent record, no source connected
  assert.match(page, /resolveContinuity\(\{ state: view\.state, consent: 'unknown', available: buildDomainAvailability\(BROKER_INTEGRATION_ENABLED\), sources: \{\} \}\)/)
  assert.doesNotMatch(strip('components/face/passport/Passport.tsx'), /passport\/continuity/)
})

test('PC-11: owner-approved copy (CD-J19-1), exact', () => {
  assert.deepEqual({ ...CONTINUITY_COPY }, {
    heading: 'One continuing journey.',
    supporting: 'Your worlds, discoveries, reading and experiences — connected as your journey unfolds.',
    unavailable: 'Personal continuity not yet enabled.',
  })
  assert.deepEqual(JOURNEY_DOMAINS.map((d) => [d.name, d.description]), [
    ['My Worlds', 'Return to worlds and places that become meaningful to you.'],
    ['My Reading', 'Continue your intellectual journey through the Book.'],
    ['My Investigations', 'Revisit scientific questions, discoveries and explorations.'],
    ['My Experiences', 'Return to cinematic and creative experiences.'],
  ])
})

test('PC-12: with the broker closed every principal state resolves to unavailable in all four domains, even if a source supplied data', () => {
  const closed = buildDomainAvailability(BROKER_INTEGRATION_ENABLED)
  assert.equal(BROKER_INTEGRATION_ENABLED, false)
  for (const state of ['anonymous', 'authenticated-empty', 'returning', 'expired', 'projection-unavailable', 'not-permitted'] as const) {
    for (const consent of ['granted', 'absent', 'unknown'] as const) {
      const v = resolveContinuity(ctx({ state, consent, available: closed }))
      assert.deepEqual(v.map((x) => x.state), ['unavailable', 'unavailable', 'unavailable', 'unavailable'], `${state}/${consent}`)
      assert.ok(v.every((x) => !('anchors' in x)))
    }
  }
})

test('PC-13: no repeated My Journey heading (FINAL-03A A02, owner OD-K31-2): the page h1 never uses the continuity phrase', () => {
  const page = readFileSync(join(process.cwd(), 'app/(consumer)/my-journey/page.tsx'), 'utf8').replace(/^\s*\/\/.*$/gm, '')
  assert.doesNotMatch(page, /One continuing journey/)
  assert.match(page, /: 'My Journey'\}/)
  assert.equal(CONTINUITY_COPY.heading, 'One continuing journey.')
})
