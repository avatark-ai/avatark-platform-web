// AVK OD-HF2-3: direct StreamK V3 binding, destinations.cinemak hardening and retirement of the H-FACE-2 historical
// binding carry-forward.
//
// Positive cases run on the real vendored Production exports (CinemaK 07078aa / StreamK a0e3c57). Negative cases mutate
// COPIES in memory (re-hashing CinemaK's recordsSha256 where the test is about a different rule), so each isolates one
// failure mode. Nothing here writes to disk.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { canonicalJson, FACE_CATALOG_REFERENCE_LINKS, FACE_WATCH_PUBLIC_DESTINATIONS, FACE_ARTWORK_ORIGINS, adaptStreamkWatch } from './watchSources.ts'
import { STREAMK_CINEMAK_BINDING_PATH, bindingMatchesSnapshot, reconcileWatch } from './watch.ts'
import { WATCH_CATALOGUE, WATCH_PROVENANCE } from './snapshot.ts'
import { WORLDK_PUBLIC_DESTINATIONS } from '../registry/availability.ts'

const root = process.cwd()
const dir = join(root, 'lib/face/catalog/vendor')
const sha = (b: string | Buffer) => createHash('sha256').update(b).digest('hex')
const CK_SHA = '42abd8b02f98fc4fd22c2030ddc06bd94b09e773a0200e017056672bb656dd75'
const SK_SHA = '375cb0ca039c796c3c801dcf26bde697e1f8b322a9c6d5b172c455a8750145cd'
const CK_BYTES = readFileSync(join(dir, 'cinemak-catalogue.v1.json'))
const SK_BYTES = readFileSync(join(dir, 'streamk-watch-catalogue.v1.json'))
type Doc = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
const ck = (): Doc => JSON.parse(CK_BYTES.toString('utf8'))
const sk = (): Doc => JSON.parse(SK_BYTES.toString('utf8'))
const resha = (d: Doc) => { d.recordsSha256 = sha(canonicalJson(d.records)); return d }
const rec = (d: Doc, ref: string) => d.records.find((r: Doc) => r.ref === ref)
const ent = (d: Doc, id: string) => d.entries.find((e: Doc) => e.programId === id)
const run = (s: Doc, c: Doc, opts = {}) => reconcileWatch(s, c, CK_SHA, opts)
const keys = (r: ReturnType<typeof run>) => r.cards.map((c) => c.key)
const why = (r: ReturnType<typeof run>) => r.conflicts.map((c) => [c.reason, c.streamkProgramId, c.cinemakRef])
const DETAIL = {
  'adhi-yogi-origin': 'https://cinemak.ai/films/adhi-yogi-origin',
  'adhi-yogi-remembrance': 'https://cinemak.ai/films/adhi-yogi-remembrance',
  'adhi-yogi-alignment': 'https://cinemak.ai/films/adhi-yogi-alignment',
} as const
const EXPECTED_CARDS = [
  ['streamk:adhi-yogi-origin', 'Adhi Yogi — Origin', 'IN_DEVELOPMENT', 'Set A · Origin Stories'],
  ['streamk:adhi-yogi-remembrance', 'Adhi Yogi — Remembrance', 'IN_DEVELOPMENT', 'Set A · Origin Stories'],
  ['streamk:adhi-yogi-alignment', 'Adhi Yogi — Alignment', 'IN_DEVELOPMENT', 'Set A · Origin Stories'],
  ['cinemak:film:cinemak-adhi-yogi-mahashivaratri', 'Adhi Yogi', 'NOT_YET_WATCHABLE', 'Set A · Origin Stories'],
]

// ---------------------------------------------------------------- provenance and direct binding

test('HF3-1 provenance: StreamK is the Production catalogue (a0e3c57, 375cb0ca...) and CinemaK V3 is unchanged', () => {
  assert.equal(sha(SK_BYTES), SK_SHA)
  assert.equal(sha(CK_BYTES), CK_SHA)
  assert.equal(WATCH_PROVENANCE.streamk.commit, 'a0e3c5756e3f29d02655affeb314ba0ce914b625')
  assert.equal(WATCH_PROVENANCE.streamk.sha256, SK_SHA)
  assert.match(WATCH_PROVENANCE.streamk.certification, /7363106/)
  assert.equal(WATCH_PROVENANCE.cinemak.commit, '07078aa6a39a34a657ad355c9dd2828650ab0fb0')
  assert.equal(WATCH_PROVENANCE.cinemak.sha256, CK_SHA)
})

test('HF3-2 provenance equality: StreamK names exactly the vendored CinemaK V3 sha, and nothing else binds', () => {
  const files = sk().provenance.sourceFiles as { path: string; sha256: string }[]
  assert.deepEqual(files.filter((f) => f.path === STREAMK_CINEMAK_BINDING_PATH).map((f) => f.sha256), [CK_SHA])
  assert.equal(bindingMatchesSnapshot(sk(), CK_SHA), true)
  assert.equal(bindingMatchesSnapshot(sk(), '994ef2cb13487a485702341e79b5dde816ce927b8ef2eea0ac42d9dc309024b4'), false, 'not the retired historical snapshot')
})

test('HF3-3 direct binding: three two-way pairs, zero conflicts, zero rejected, the exact certified four cards', () => {
  assert.deepEqual(WATCH_CATALOGUE.matched, [
    { streamkProgramId: 'adhi-yogi-origin', cinemakRef: 'cinemak:film:broadcast-001' },
    { streamkProgramId: 'adhi-yogi-remembrance', cinemakRef: 'cinemak:film:broadcast-002' },
    { streamkProgramId: 'adhi-yogi-alignment', cinemakRef: 'cinemak:film:cinemak-003' },
  ])
  assert.deepEqual(WATCH_CATALOGUE.conflicts, [])
  assert.deepEqual(WATCH_CATALOGUE.rejected, { streamk: 0, cinemak: 0 })
  assert.deepEqual(WATCH_CATALOGUE.cards.map((c) => [c.key, c.title, c.status, c.setLabel]), EXPECTED_CARDS)
  assert.deepEqual(WATCH_CATALOGUE.cards.map((c) => [c.seriesTitle, c.episode]), [['Adhi Yogi', 1], ['Adhi Yogi', 2], ['Adhi Yogi', 3], ['Adhi Yogi', null]])
})

test('HF3-4 a StreamK export bound to any other CinemaK sha pairs nothing (only the unrelated moment remains)', () => {
  for (const other of ['994ef2cb13487a485702341e79b5dde816ce927b8ef2eea0ac42d9dc309024b4', 'f'.repeat(64)]) {
    const s = sk()
    s.provenance.sourceFiles.find((f: Doc) => f.path === STREAMK_CINEMAK_BINDING_PATH).sha256 = other
    const r = run(s, ck())
    assert.deepEqual(r.conflicts.map((c) => c.reason), ['BINDING_SNAPSHOT_MISMATCH', 'BINDING_SNAPSHOT_MISMATCH', 'BINDING_SNAPSHOT_MISMATCH'])
    assert.deepEqual(keys(r), ['cinemak:film:cinemak-adhi-yogi-mahashivaratri'])
  }
  const s = sk()
  s.provenance.sourceFiles = s.provenance.sourceFiles.filter((f: Doc) => f.path !== STREAMK_CINEMAK_BINDING_PATH)
  assert.equal(run(s, ck()).matched.length, 0, 'no binding entry at all')
})

// ---------------------------------------------------------------- destinations.cinemak hardening

test('HF3-5 destinations.cinemak equality: each bound program names exactly the governed CinemaK detail of its film', () => {
  for (const e of sk().entries) {
    assert.equal(e.destinations.cinemak, DETAIL[e.programId as keyof typeof DETAIL], e.programId)
    const film = rec(ck(), e.filmId)
    assert.equal(film.destinations.cinemakDetail.url, e.destinations.cinemak, e.filmId)
  }
  const items = adaptStreamkWatch(sk()).items
  assert.deepEqual(items.map((i) => i.streamkCinemakDetail), Object.values(DETAIL))
})

test('HF3-6 a mismatched destinations.cinemak withholds THAT pair only, with an explicit diagnostic', () => {
  const cases: [string, unknown][] = [
    ['another film\'s governed URL', DETAIL['adhi-yogi-origin']],
    ['ungoverned URL', 'https://cinemak.ai/films/adhi-yogi-remembrance-directors-cut'],
    ['lookalike host', 'https://www.cinemak.ai/films/adhi-yogi-remembrance'],
    ['query string', 'https://cinemak.ai/films/adhi-yogi-remembrance?play=1'],
    ['Preview host', 'https://cinemak-web-git-main-avatark.vercel.app/films/adhi-yogi-remembrance'],
    ['StreamK URL in the CinemaK slot', 'https://www.streamk.ai/watch/adhi-yogi-remembrance'],
    ['missing (null) while CinemaK governs one', null],
  ]
  for (const [name, url] of cases) {
    const s = sk()
    ent(s, 'adhi-yogi-remembrance').destinations.cinemak = url
    const r = run(s, ck())
    assert.deepEqual(why(r), [['CINEMAK_DETAIL_MISMATCH', 'adhi-yogi-remembrance', 'cinemak:film:broadcast-002']], name)
    assert.deepEqual(keys(r), ['streamk:adhi-yogi-origin', 'streamk:adhi-yogi-alignment', 'cinemak:film:cinemak-adhi-yogi-mahashivaratri'], name)
  }
})

test('HF3-7 a CinemaK film with no governed detail page fails the pair if StreamK claims one', () => {
  const c = ck()
  rec(c, 'cinemak:film:cinemak-003').destinations.cinemakDetail = { path: null, url: null, blockedBy: ['TEST_VECTOR'] }
  const r = run(sk(), resha(c))
  assert.deepEqual(why(r), [['CINEMAK_DETAIL_MISMATCH', 'adhi-yogi-alignment', 'cinemak:film:cinemak-003']])
  assert.equal(r.cards.length, 3)
})

test('HF3-8 a StreamK-only program may not claim a CinemaK detail page (UNBOUND_CINEMAK_DESTINATION)', () => {
  const s = sk()
  s.entries.push({ ...structuredClone(ent(s, 'adhi-yogi-origin')), programId: 'test-standalone', filmId: null, title: 'TEST Standalone', editorial: { state: 'approved', decisionRef: 'CK-ED-999' } })
  const r = run(s, ck())
  assert.deepEqual(why(r), [['UNBOUND_CINEMAK_DESTINATION', 'test-standalone', null]])
  assert.ok(!keys(r).includes('streamk:test-standalone'))
  assert.equal(r.matched.length, 3, 'the three real pairs are unaffected')
  const ok = sk()
  ok.entries.push({ ...structuredClone(ent(ok, 'adhi-yogi-origin')), programId: 'test-standalone', filmId: null, title: 'TEST Standalone', editorial: { state: 'approved', decisionRef: 'CK-ED-999' }, destinations: { streamk: null, cinemak: null, worldk: null } })
  assert.ok(keys(run(ok, ck())).includes('streamk:test-standalone'), 'without the claim a StreamK-only program is listed as before')
})

test('HF3-9 a non-string destinations.cinemak rejects the StreamK record at the adapter', () => {
  for (const bad of [42, { url: DETAIL['adhi-yogi-origin'] }, 'x'.repeat(2049)]) {
    const s = sk()
    ent(s, 'adhi-yogi-origin').destinations.cinemak = bad
    assert.deepEqual(adaptStreamkWatch(s).rejected, [{ index: 0, reason: 'BAD_DESTINATIONS' }])
  }
})

test('HF3-10 series relationship: a different series title or episode on either side withholds the pair', () => {
  const s = sk()
  ent(s, 'adhi-yogi-origin').series.episode = 2
  assert.deepEqual(why(run(s, ck())), [['SERIES_MISMATCH', 'adhi-yogi-origin', 'cinemak:film:broadcast-001']])
  const c = ck()
  rec(c, 'cinemak:film:broadcast-002').series.title = 'Adhi Yogi Chronicles'
  assert.deepEqual(why(run(sk(), resha(c))), [['SERIES_MISMATCH', 'adhi-yogi-remembrance', 'cinemak:film:broadcast-002']])
})

// ---------------------------------------------------------------- relationship rules on the direct path

test('HF3-11 duplicate claims on the direct path: two programs binding one film, two films claiming one program', () => {
  const s = sk()
  ent(s, 'adhi-yogi-remembrance').filmId = 'cinemak:film:broadcast-001'
  const r = run(s, ck())
  assert.ok(r.conflicts.some((c) => c.reason === 'DUPLICATE_CLAIM'))
  assert.ok(!keys(r).includes('streamk:adhi-yogi-origin') && !keys(r).includes('streamk:adhi-yogi-remembrance'))
  const c = ck()
  rec(c, 'cinemak:film:cinemak-adhi-yogi-mahashivaratri').streamk.programId = 'adhi-yogi-alignment'
  rec(c, 'cinemak:film:cinemak-adhi-yogi-mahashivaratri').streamk.relationshipStatus = 'observed'
  const r2 = run(sk(), resha(c))
  assert.ok(r2.conflicts.some((x) => x.reason === 'DUPLICATE_CLAIM'))
  assert.ok(!keys(r2).includes('streamk:adhi-yogi-alignment') && !keys(r2).includes('cinemak:film:cinemak-adhi-yogi-mahashivaratri'))
})

test('HF3-12 retired, unlisted or withheld records never become visible on the direct path', () => {
  const c = ck()
  c.retirements.push({ decisionRef: 'CK-ED-011' })
  const r = run(sk(), resha(c))
  assert.ok(!keys(r).some((k) => k.includes('remembrance') || k.includes('broadcast-002')))
  const c2 = ck()
  rec(c2, 'cinemak:film:cinemak-003').publication.listable = false
  assert.ok(!keys(run(sk(), resha(c2))).some((k) => k.includes('alignment') || k.includes('cinemak-003')))
  const s = sk()
  s.entries = s.entries.filter((e: Doc) => e.programId !== 'adhi-yogi-origin') // withheld or retired on StreamK
  const r3 = run(s, ck())
  assert.deepEqual(why(r3), [['PROGRAM_NOT_IN_STREAMK', 'adhi-yogi-origin', 'cinemak:film:broadcast-001']])
  assert.ok(!keys(r3).some((k) => k.includes('origin') || k.includes('broadcast-001')))
  for (const k of keys(WATCH_CATALOGUE)) assert.ok(!/cinemak-lf-film|CK-ED-01[3-7]/.test(k))
})

test('HF3-13 two-way rule, editorial, Set and title checks still apply on the direct path', () => {
  const t = (mut: (s: Doc, c: Doc) => void) => { const s = sk(), c = ck(); mut(s, c); return why(run(s, resha(c)))[0]?.[0] }
  assert.equal(t((s) => { ent(s, 'adhi-yogi-origin').editorial.decisionRef = 'CK-ED-099' }), 'EDITORIAL_REF_MISMATCH')
  assert.equal(t((s) => { ent(s, 'adhi-yogi-origin').canonicalSet = 'B' }), 'CANONICAL_SET_MISMATCH')
  assert.equal(t((s) => { ent(s, 'adhi-yogi-origin').title = 'Adhi Yogi — Origin (Cut)' }), 'TITLE_MISMATCH')
  assert.equal(t((_s, c) => { rec(c, 'cinemak:film:broadcast-001').streamk.relationshipStatus = 'proposed' }), 'BACK_REFERENCE_MISMATCH')
  assert.equal(t((s) => { ent(s, 'adhi-yogi-origin').filmId = 'cinemak:film:not-a-film' }), 'FILM_NOT_IN_CINEMAK')
})

// ---------------------------------------------------------------- no links, no status promotion

test('HF3-14 no consumer links: destinations.cinemak never becomes a link or a CTA, even if it were allowlisted', () => {
  for (const c of WATCH_CATALOGUE.cards) {
    assert.equal(c.destination, null, c.key)
    assert.deepEqual(c.links, { cinemakDetail: null, streamkListing: null }, c.key)
  }
  const all = Object.fromEntries(Object.values(DETAIL).map((u) => [u, true as const]))
  const r = run(sk(), ck(), { allowlist: all })
  for (const c of r.cards.filter((x) => x.key.startsWith('streamk:'))) assert.equal(c.destination, null, 'the StreamK CTA reads destinations.streamk only')
  assert.deepEqual(Object.keys(FACE_CATALOG_REFERENCE_LINKS), [])
  assert.deepEqual(Object.keys(FACE_WATCH_PUBLIC_DESTINATIONS), [])
  assert.deepEqual([...FACE_ARTWORK_ORIGINS], [])
  assert.deepEqual(Object.keys(WORLDK_PUBLIC_DESTINATIONS), [])
})

test('HF3-15 no status promotion: listing and detail URLs never make anything Listed or Watchable', () => {
  assert.deepEqual(WATCH_CATALOGUE.cards.map((c) => c.status), ['IN_DEVELOPMENT', 'IN_DEVELOPMENT', 'IN_DEVELOPMENT', 'NOT_YET_WATCHABLE'])
  for (const e of sk().entries) {
    assert.equal(e.production.state, 'in_development')
    assert.equal(e.publication.state, 'not_evaluated')
    assert.equal(e.certification.state, 'not_evaluated')
    assert.equal(e.rights.state, 'unknown')
    assert.equal(e.media.state, 'none')
    assert.equal(e.entitlement.model, 'undecided')
    assert.equal(e.artwork, null)
    assert.equal(e.destinations.streamk, null)
    assert.equal(e.destinations.worldk, null)
  }
  assert.ok(adaptStreamkWatch(sk()).items.every((i) => i.state === 'IN_DEVELOPMENT' && i.artworkUrl === null))
})

// ---------------------------------------------------------------- historical binding removal

test('HF3-16 the H-FACE-2 historical binding reference is retired (files, provenance, code paths)', () => {
  assert.equal(existsSync(join(dir, 'cinemak-catalogue.streamk-binding.v1.json')), false)
  assert.deepEqual(readdirSync(dir).sort(), ['PROVENANCE.json', 'cinemak-catalogue.v1.json', 'streamk-watch-catalogue.v1.json'])
  assert.deepEqual(Object.keys(WATCH_PROVENANCE).sort(), ['cinemak', 'streamk'])
  const src = ['watch.ts', 'snapshot.ts', 'watchSources.ts'].map((f) => readFileSync(join(root, 'lib/face/catalog', f), 'utf8')).join('\n')
  for (const gone of ['bindingReference', 'BindingReference', 'bindingIdentity', 'viaReference', "'BINDING_IDENTITY_CHANGED'", 'streamk-binding.v1.json', 'cinemakStreamkBinding']) assert.ok(!src.includes(gone), gone)
  const vendor = readFileSync(join(root, 'scripts/face/vendor-watch-catalogues.mjs'), 'utf8')
  assert.ok(!vendor.includes('cinemakStreamkBinding') && !vendor.includes('0c2eb8d71e1f6f9e3f3c54a20fcbc5617551a401'))
})

test('HF3-17 an option named like the retired one has no effect: an old-bound export can no longer be carried forward', () => {
  const s = sk()
  s.provenance.sourceFiles.find((f: Doc) => f.path === STREAMK_CINEMAK_BINDING_PATH).sha256 = '994ef2cb13487a485702341e79b5dde816ce927b8ef2eea0ac42d9dc309024b4'
  const r = reconcileWatch(s, ck(), CK_SHA, { bindingReference: { doc: ck(), sha256: '994ef2cb13487a485702341e79b5dde816ce927b8ef2eea0ac42d9dc309024b4' } } as never)
  assert.equal(r.matched.length, 0)
  assert.ok(r.conflicts.every((c) => c.reason === 'BINDING_SNAPSHOT_MISMATCH'))
})
