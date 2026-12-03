// AVK-FACE-V3-FINAL-02A H16: Book discovery boundary qualification. SYNTHETIC payloads only (no manuscript content).
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { BOOK_DESTINATIONS, BOOK_DISCOVERY_INTEGRITY_PINS, BOOK_EDITORIAL_RELEASE_APPROVALS, BOOK_IDENTITY, HISTORICAL_REFUSALS, MAX_BOOK_PAYLOAD_BYTES, evaluateBookDiscovery } from './bookDiscovery.ts'
import { BOOK_DISCOVERY_PATH, loadBookDiscovery } from './bookDiscoveryLoader.ts'
import { BOOK_ARTIFACT_ID, BOOK_TITLE } from './discoveryContracts.ts'

const sha = (s: string) => createHash('sha256').update(s).digest('hex')
const payload = (over: Record<string, unknown> = {}, meta: Record<string, unknown> = {}) => JSON.stringify({
  contract_version: 'AVK-FACE-G-BOOK-RO-v1.0', source_lane: 'G-BOOK', source_artifact_id: BOOK_ARTIFACT_ID,
  provenance: { editorial_authority: 'Session B / G-BOOK', verified_at: '2026-12-01T00:00:00Z', checksum_sha256: 'a'.repeat(64) },
  book_metadata: {
    canonical_title: BOOK_TITLE, manuscript_status: 'SYN', public_availability: 'SYN', approved_summary: 'SYN-SUMMARY synthetic discovery summary.',
    approved_excerpts: [
      { excerpt_id: 'SYN-EX-1', heading: 'SYN heading one', verbatim_text: 'SYN public excerpt.', clearance_status: 'approved_for_public_face' },
      { excerpt_id: 'SYN-EX-2', heading: 'SYN restricted', verbatim_text: 'SYN-RESTRICTED-CANARY', clearance_status: 'restricted' },
    ], ...meta,
  },
  living_companion: { enabled: true, status: 'SYN', entry_url: 'https://companion.example.test/', limitation_notice: 'SYN' },
  ...over,
})
const run = (bytes: string, gates?: { integrityPins: string[]; editorialApprovals: string[] }) => {
  const h = sha(bytes)
  return evaluateBookDiscovery({ bytes, size: Buffer.byteLength(bytes), sha256: h }, gates ?? { integrityPins: [h], editorialApprovals: [h] })
}

test('BD-0: production gates are EMPTY; identity and five destinations are verbatim and honest', () => {
  assert.deepEqual(BOOK_DISCOVERY_INTEGRITY_PINS, []); assert.deepEqual(BOOK_EDITORIAL_RELEASE_APPROVALS, [])
  assert.deepEqual({ ...BOOK_IDENTITY }, { series: 'AI × Physics', title: 'The Architecture of Adaptive Becoming', subtitle: 'From Scientific Intelligence to Persistent Living Worlds' })
  assert.deepEqual(BOOK_DESTINATIONS.map((d) => [d.name, d.label]), [
    ['The Book', 'Manuscript In Development'], ['Read', 'Unavailable'], ['Living Companion', 'Unavailable'], ['Learning & Research', 'Planned Content'], ['My Reading', 'Unavailable'],
  ])
})

test('BD-1: accepted synthetic artifact binds only with BOTH integrity pin and editorial approval; restricted excerpt withheld; Companion never available', () => {
  const r = run(payload())
  assert.equal(r.status, 'bound')
  assert.equal(r.view.kind, 'bound')
  if (r.view.kind === 'bound') {
    assert.deepEqual(r.view.excerpts.map((e) => e.heading), ['SYN heading one'])
    assert.equal(r.view.companionAvailable, false)
    assert.ok(!JSON.stringify(r.view).includes('SYN-RESTRICTED-CANARY'))
    assert.ok(!JSON.stringify(r.view).includes('companion.example.test'))
  }
  assert.equal(r.withheldExcerpts, 1)
})

test('BD-2: missing artifact, oversize, invalid/unpinned digest and malformed JSON refuse to the frozen unavailable view', () => {
  assert.equal(evaluateBookDiscovery({ bytes: null, size: 0, sha256: null }).status, 'absent')
  const big = 'x'.repeat(MAX_BOOK_PAYLOAD_BYTES + 1)
  assert.equal(evaluateBookDiscovery({ bytes: big, size: big.length, sha256: sha(big) }, { integrityPins: [sha(big)], editorialApprovals: [sha(big)] }).status, 'oversize')
  const p = payload()
  assert.equal(run(p, { integrityPins: [], editorialApprovals: [sha(p)] }).status, 'unpinned-digest')
  assert.equal(evaluateBookDiscovery({ bytes: p, size: p.length, sha256: 'not-a-digest' }, { integrityPins: ['not-a-digest'], editorialApprovals: [] }).status, 'unpinned-digest')
  assert.equal(run(p + ' ', { integrityPins: [sha(p)], editorialApprovals: [sha(p)] }).status, 'unpinned-digest', 'one altered byte breaks the pin')
  assert.equal(run('{not json').status, 'malformed')
  assert.equal(run('[1,2]').status, 'malformed')
  const v = evaluateBookDiscovery({ bytes: null, size: 0, sha256: null }).view
  assert.equal(v.kind, 'unavailable'); assert.equal(v.title, BOOK_TITLE); assert.equal(v.badge, 'Manuscript In Development')
})

test('BD-3: unknown schema, unauthorised successor and historical refusals are refused', () => {
  assert.equal(run(payload({ contract_version: 'AVK-FACE-G-BOOK-RO-v2.0' })).status, 'unknown-schema')
  assert.equal(run(payload({ source_artifact_id: 'AVK-BOOK-NB-v0.2.0' })).status, 'successor-unauthorized')
  for (const d of Object.keys(HISTORICAL_REFUSALS)) {
    const p = payload({ provenance: { editorial_authority: 'Session B / G-BOOK', verified_at: '2026-12-01T00:00:00Z', checksum_sha256: d } })
    assert.equal(run(p).status, 'historical-refusal', d)
  }
  assert.equal(Object.keys(HISTORICAL_REFUSALS).length, 2)
})

test('BD-4: metadata integrity alone never establishes editorial approval', () => {
  const p = payload()
  const r = run(p, { integrityPins: [sha(p)], editorialApprovals: [] })
  assert.equal(r.status, 'editorial-release-not-approved'); assert.equal(r.view.kind, 'unavailable')
})

test('BD-5: the unchanged resolveBookView still refuses wrong authority/title/summary (contract-refused)', () => {
  assert.equal(run(payload({ provenance: { editorial_authority: 'Someone else', verified_at: '2026-12-01T00:00:00Z', checksum_sha256: 'b'.repeat(64) } })).status, 'contract-refused')
  assert.equal(run(payload({}, { canonical_title: 'Another title' })).status, 'contract-refused')
  assert.equal(run(payload({}, { approved_summary: '<VERBATIM_SUMMARY>' })).status, 'contract-refused')
})

test('BD-6: loader: absent in this build; a file at the fixed path still needs the (empty) production pins', () => {
  assert.equal(loadBookDiscovery().status, 'absent')
  const root = mkdtempSync(join(tmpdir(), 'f2a-book-'))
  mkdirSync(join(root, 'content/face/book-discovery'), { recursive: true })
  writeFileSync(join(root, BOOK_DISCOVERY_PATH), payload())
  const r = loadBookDiscovery(root)
  assert.equal(r.status, 'unpinned-digest'); assert.equal(r.view.kind, 'unavailable')
  writeFileSync(join(root, BOOK_DISCOVERY_PATH), 'x'.repeat(MAX_BOOK_PAYLOAD_BYTES + 1))
  assert.equal(loadBookDiscovery(root).status, 'oversize')
})

test('BD-7: server-only boundary: the loader is imported only by the Ideas & Research server page; no client module reaches lib/book', () => {
  const root = process.cwd(); const importers: string[] = []; const clientBook: string[] = []
  const walk = (d: string) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) { if (!/node_modules|\.next/.test(n)) walk(p) } else if (/\.(tsx?|mjs)$/.test(n) && !n.endsWith('.test.ts')) {
    const s = readFileSync(p, 'utf8'); const rel = relative(root, p)
    if (/bookDiscoveryLoader/.test(s) && rel !== 'lib/face/v3/bookDiscoveryLoader.ts') importers.push(rel)
    if (/^['"]use client['"]/m.test(s) && /lib\/book\/|\.\.\/book\/|bookDiscoveryLoader/.test(s)) clientBook.push(rel)
  } } }
  for (const d of ['app', 'components', 'lib']) walk(join(root, d))
  assert.deepEqual(importers, ['app/(consumer)/ideas/page.tsx'])
  assert.deepEqual(clientBook, [])
  const loader = readFileSync(join(root, 'lib/face/v3/bookDiscoveryLoader.ts'), 'utf8')
  assert.match(loader, /from 'node:fs'/); assert.match(loader, /from 'node:crypto'/)
})

test('BD-8: only one G-BOOK module is transferred into Face, byte-identical to 863b8f5', () => {
  assert.deepEqual(readdirSync(join(process.cwd(), 'lib/book')), ['availabilityLabels.ts'])
  assert.equal(createHash('sha256').update(readFileSync(join(process.cwd(), 'lib/book/availabilityLabels.ts'))).digest('hex'), 'd60b26c6bb2bef687bb69987065c4c5426cf6a585e146b9166a2238d1a70b9ab')
})
