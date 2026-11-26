// AVK H-FACE-2 (OD-R07B-05): certification of the CinemaK V3 catalogue re-vendor into AvatarK Face.
//
// Positive cases run on the real vendored bytes. Negative cases mutate COPIES in memory (re-hashing CinemaK's
// recordsSha256 where the test is about a different rule), so each isolates one failure mode.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, cpSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  CINEMAK_DEVELOPMENT_CONCEPTS, CINEMAK_V3_EXPECTED, CINEMAK_V3_GOVERNED_DESTINATIONS, governCinemakSnapshot, governedDestination,
} from './cinemakGovernance.ts'
import { FACE_CATALOG_REFERENCE_LINKS, FACE_WATCH_PUBLIC_DESTINATIONS, adaptCinemakCatalogue, canonicalJson } from './watchSources.ts'
import { reconcileWatch } from './watch.ts'
import { CINEMAK_GOVERNANCE_PROBLEMS, WATCH_CATALOGUE, WATCH_PROVENANCE } from './snapshot.ts'
import { WORLDS } from '../registry/catalogue.ts'
import { WORLD_VIEWS } from '../registry/view.ts'
import { FEATURED_WORLDS, FLAGSHIP_WORLD } from '../content/discovery.ts'

const root = process.cwd()
const dir = join(root, 'lib/face/catalog/vendor')
const sha = (b: string | Buffer) => createHash('sha256').update(b).digest('hex')
const V3_SHA = '42abd8b02f98fc4fd22c2030ddc06bd94b09e773a0200e017056672bb656dd75'
const CK_BYTES = readFileSync(join(dir, 'cinemak-catalogue.v1.json'))
const CKB_BYTES = readFileSync(join(dir, 'cinemak-catalogue.streamk-binding.v1.json'))
const SK_BYTES = readFileSync(join(dir, 'streamk-watch-catalogue.v1.json'))
type Doc = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
const ck = (): Doc => JSON.parse(CK_BYTES.toString('utf8'))
const ckb = (): Doc => JSON.parse(CKB_BYTES.toString('utf8'))
const sk = (): Doc => JSON.parse(SK_BYTES.toString('utf8'))
const resha = (d: Doc) => { d.recordsSha256 = sha(canonicalJson(d.records)); return d }
const rec = (d: Doc, ref: string) => d.records.find((r: Doc) => r.ref === ref)
const REF = { doc: ckb(), sha256: WATCH_PROVENANCE.cinemakStreamkBinding.sha256 }
const SEVEN = [
  'https://cinemak.ai/films/adhi-yogi-mahashivaratri', 'https://cinemak.ai/films/adhi-yogi-origin',
  'https://cinemak.ai/films/adhi-yogi-remembrance', 'https://cinemak.ai/films/adhi-yogi-alignment',
  'https://www.streamk.ai/watch/adhi-yogi-origin', 'https://www.streamk.ai/watch/adhi-yogi-remembrance',
  'https://www.streamk.ai/watch/adhi-yogi-alignment',
]
const allUrls = (d: Doc) => d.records.flatMap((r: Doc) => Object.values(r.destinations).map((x: any) => x.url)).filter((u: unknown) => u !== null) // eslint-disable-line @typescript-eslint/no-explicit-any

// ---------------------------------------------------------------- source, SHA, schema

test('HF2-1 SHA: the vendored CinemaK bytes are exactly the V3 Production catalogue required by the brief', () => {
  assert.equal(sha(CK_BYTES), V3_SHA)
  assert.equal(WATCH_PROVENANCE.cinemak.sha256, V3_SHA)
  assert.equal(WATCH_PROVENANCE.cinemak.commit, '07078aa6a39a34a657ad355c9dd2828650ab0fb0')
  assert.equal(WATCH_PROVENANCE.cinemak.repository, 'avatark-ai/cinemak-web')
  assert.equal(WATCH_PROVENANCE.cinemak.path, 'contracts/cinemak/v1/cinemak-catalogue.json')
  assert.match(WATCH_PROVENANCE.cinemak.certification, /0574f7e/)
})

test('HF2-2 schema: cinemak-catalogue/1, CinemaK authority, recordsSha256 recomputes, release promoted', () => {
  const d = ck()
  assert.equal(d.schema, 'cinemak-catalogue/1')
  assert.equal(d.authority.source, 'cinemak')
  assert.equal(d.recordsSha256, sha(canonicalJson(d.records)))
  assert.deepEqual(Object.keys(d), ['schema', 'authority', 'provenance', 'release', 'retirements', 'recordsSha256', 'records'])
  assert.equal(d.provenance.repository, 'avatark-ai/cinemak-web')
  assert.equal(d.release.cinemakProductionPromoted, true)
  assert.deepEqual(d.retirements.map((x: Doc) => x.decisionRef), ['CK-ED-013', 'CK-ED-014', 'CK-ED-015', 'CK-ED-016', 'CK-ED-017'])
})

test('HF2-3 deterministic import: re-running the vendor script reproduces the committed bytes exactly', (t) => {
  const ckRepo = process.env.HF2_CINEMAK_REPO, skRepo = process.env.HF2_STREAMK_REPO
  if (!ckRepo || !skRepo) return t.skip('set HF2_CINEMAK_REPO and HF2_STREAMK_REPO to local checkouts to run')
  const tmp = mkdtempSync(join(tmpdir(), 'hf2-vendor-'))
  try {
    cpSync(join(root, 'scripts'), join(tmp, 'scripts'), { recursive: true })
    for (let i = 0; i < 2; i++) {
      execFileSync('node', ['scripts/face/vendor-watch-catalogues.mjs', ckRepo, '07078aa6a39a34a657ad355c9dd2828650ab0fb0', '0c2eb8d71e1f6f9e3f3c54a20fcbc5617551a401', skRepo, 'd9a5c8c63dee3e26e9cb7332c6b3097c27901630'], { cwd: tmp, stdio: 'pipe' })
      for (const f of readdirSync(dir)) assert.equal(sha(readFileSync(join(tmp, 'lib/face/catalog/vendor', f))), sha(readFileSync(join(dir, f))), `run ${i + 1}: ${f}`)
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('HF2-3 deterministic adaptation: the same bytes always reconcile to the same cards', () => {
  const a = reconcileWatch(sk(), ck(), V3_SHA, { bindingReference: REF })
  const b = reconcileWatch(sk(), ck(), V3_SHA, { bindingReference: { doc: ckb(), sha256: REF.sha256 } })
  assert.deepEqual(a, b)
  assert.deepEqual(a, WATCH_CATALOGUE)
})

// ---------------------------------------------------------------- invariants on the real snapshot

test('HF2-4 governance: the vendored snapshot passes every H-FACE-2 invariant', () => {
  assert.deepEqual(governCinemakSnapshot(ck()), [])
  assert.deepEqual([...CINEMAK_GOVERNANCE_PROBLEMS], [])
})

test('HF2-5 ten records: four listable Adhi Yogi records and six unlisted Living Forest slots, ids preserved', () => {
  const d = ck()
  assert.equal(d.records.length, CINEMAK_V3_EXPECTED.records)
  assert.deepEqual(d.records.map((r: Doc) => r.ref), [
    'cinemak:film:cinemak-adhi-yogi-mahashivaratri', 'cinemak:film:broadcast-001', 'cinemak:film:broadcast-002', 'cinemak:film:cinemak-003',
    ...[1, 2, 3, 4, 5, 6].map((n) => `cinemak:film:cinemak-lf-film-0${n}`),
  ])
  assert.deepEqual(d.records.filter((r: Doc) => r.publication.listable).map((r: Doc) => [r.contentType, r.publication.availability, r.series?.episode ?? null]), [
    ['moment', 'available', null], ['episode', 'in_development', 1], ['episode', 'in_development', 2], ['episode', 'in_development', 3],
  ])
  for (const r of d.records.slice(4)) {
    assert.equal(r.contentType, 'proposed_slot')
    assert.equal(r.publication.listable, false)
    assert.equal(r.title, null)
    assert.equal(r.world.worldId, 'living-forest')
  }
})

test('HF2-6 seven destinations: exactly the governed set, each on its own record and kind', () => {
  assert.deepEqual(allUrls(ck()).sort(), [...SEVEN].sort())
  assert.deepEqual(CINEMAK_V3_GOVERNED_DESTINATIONS.map((g) => g.url).sort(), [...SEVEN].sort())
  for (const g of CINEMAK_V3_GOVERNED_DESTINATIONS) assert.equal(rec(ck(), g.ref).destinations[g.kind].url, g.url, g.url)
})

test('HF2-7 host allowlist: cinemak.ai/films/* for details, www.streamk.ai/watch/* for listings; anything else is refused', () => {
  const ref = 'cinemak:film:broadcast-001'
  assert.equal(governedDestination('cinemakDetail', ref, 'https://cinemak.ai/films/adhi-yogi-origin'), 'https://cinemak.ai/films/adhi-yogi-origin')
  assert.equal(governedDestination('streamkListing', ref, 'https://www.streamk.ai/watch/adhi-yogi-origin'), 'https://www.streamk.ai/watch/adhi-yogi-origin')
  for (const [kind, url] of [
    ['cinemakDetail', 'https://www.streamk.ai/watch/adhi-yogi-origin'], // right URL, wrong kind
    ['streamkListing', 'https://cinemak.ai/films/adhi-yogi-origin'],
    ['cinemakDetail', 'https://cinemak.ai/films/adhi-yogi-remembrance'], // another record's URL
    ['cinemakDetail', 'http://cinemak.ai/films/adhi-yogi-origin'],
    ['cinemakDetail', 'https://www.cinemak.ai/films/adhi-yogi-origin'],
    ['cinemakDetail', 'https://cinemak.ai/films/adhi-yogi-origin?play=1'],
    ['cinemakDetail', 'https://cinemak.ai/films/adhi-yogi-origin#watch'],
    ['cinemakDetail', 'https://user@cinemak.ai/films/adhi-yogi-origin'],
    ['cinemakDetail', 'https://cinemak.ai:8443/films/adhi-yogi-origin'],
    ['cinemakDetail', 'https://cinemak.ai/films/adhi-yogi-origin/'],
    ['cinemakDetail', 'https://cinemak.ai/films/../films/adhi-yogi-origin'],
    ['streamkListing', 'https://streamk.ai/watch/adhi-yogi-origin'],
    ['streamkListing', 'https://www.streamk.ai/play/adhi-yogi-origin'],
    ['streamkListing', 'https://avatark-platform-web.vercel.app/watch/adhi-yogi-origin'],
  ] as const) assert.equal(governedDestination(kind, ref, url), null, `${kind} ${url}`)
})

test('HF2-8 no playback: every playback and WorldK destination is null and blocked; nothing is playbackVerified', () => {
  for (const r of ck().records) {
    assert.equal(r.destinations.streamkPlayback.url, null, r.ref)
    assert.ok(r.destinations.streamkPlayback.blockedBy.includes('NO_VERIFIED_PLAYBACK'), r.ref)
    assert.equal(r.destinations.worldkDiscovery.url, null, r.ref)
    assert.ok(r.destinations.worldkDiscovery.blockedBy.length > 0, r.ref)
    assert.equal(r.streamk.playbackVerified, false, r.ref)
  }
  for (const c of WATCH_CATALOGUE.cards) {
    assert.notEqual(c.status, 'WATCHABLE')
    assert.equal(c.destination, null, 'no CTA')
  }
})

test('HF2-9 no artwork and no rights expansion: artwork null, nothing export-cleared, artwork origins stay empty', () => {
  for (const r of ck().records) {
    assert.equal(r.artwork, null, r.ref)
    assert.deepEqual(r.rights, { exportClearedProperties: [], clearanceRef: null }, r.ref)
  }
  const items = adaptCinemakCatalogue(ck()).items
  assert.ok(items.every((i) => i.artworkUrl === null))
})

test('HF2-10 no development-concept promotion: the three CinemaK development concepts are not records, cards or copy', () => {
  const text = JSON.stringify(ck())
  for (const c of CINEMAK_DEVELOPMENT_CONCEPTS) {
    assert.ok(!text.includes(c.key), c.key)
    assert.ok(!text.toLowerCase().includes(c.title.toLowerCase()), c.title)
    assert.ok(!WATCH_CATALOGUE.cards.some((x) => x.title.toLowerCase() === c.title.toLowerCase()))
  }
  assert.ok(!text.includes('development_concept'))
})

test('HF2-11 Watch output unchanged from the accepted Preview: same four cards, order, statuses; no link renders', () => {
  assert.deepEqual(WATCH_CATALOGUE.cards.map((c) => [c.key, c.title, c.status]), [
    ['streamk:adhi-yogi-origin', 'Adhi Yogi — Origin', 'IN_DEVELOPMENT'],
    ['streamk:adhi-yogi-remembrance', 'Adhi Yogi — Remembrance', 'IN_DEVELOPMENT'],
    ['streamk:adhi-yogi-alignment', 'Adhi Yogi — Alignment', 'IN_DEVELOPMENT'],
    ['cinemak:film:cinemak-adhi-yogi-mahashivaratri', 'Adhi Yogi', 'NOT_YET_WATCHABLE'],
  ])
  assert.deepEqual(WATCH_CATALOGUE.conflicts, [])
  assert.deepEqual(Object.keys(FACE_CATALOG_REFERENCE_LINKS), [], 'OD-HF2-1 pending: no reference link is render-allowlisted')
  assert.deepEqual(Object.keys(FACE_WATCH_PUBLIC_DESTINATIONS), [])
  for (const c of WATCH_CATALOGUE.cards) assert.deepEqual(c.links, { cinemakDetail: null, streamkListing: null })
})

test('HF2-12 links stay kind-separated when render-allowlisted (proposed UI path), and never alter status', () => {
  const all = Object.fromEntries(SEVEN.map((u) => [u, true as const]))
  const r = reconcileWatch(sk(), ck(), V3_SHA, { bindingReference: REF, linkAllowlist: all })
  assert.deepEqual(r.cards.map((c) => [c.title, c.links.cinemakDetail, c.links.streamkListing, c.status, c.destination]), [
    ['Adhi Yogi — Origin', SEVEN[1], SEVEN[4], 'IN_DEVELOPMENT', null],
    ['Adhi Yogi — Remembrance', SEVEN[2], SEVEN[5], 'IN_DEVELOPMENT', null],
    ['Adhi Yogi — Alignment', SEVEN[3], SEVEN[6], 'IN_DEVELOPMENT', null],
    ['Adhi Yogi', SEVEN[0], null, 'NOT_YET_WATCHABLE', null],
  ])
  const one = reconcileWatch(sk(), ck(), V3_SHA, { bindingReference: REF, linkAllowlist: { [SEVEN[4]]: true } })
  assert.deepEqual(one.cards[0].links, { cinemakDetail: null, streamkListing: SEVEN[4] }, 'each link is gated on its own')
})

// ---------------------------------------------------------------- fail closed: document and record level

const govern = (mut: (d: Doc) => void) => { const d = ck(); mut(d); return governCinemakSnapshot(resha(d)) }

test('HF2-13 snapshot governance rejects every expansion (playback, WorldK, artwork, rights, 8th URL, concept, count)', () => {
  const cases: [string, (d: Doc) => void, RegExp][] = [
    ['playback url', (d) => { rec(d, 'cinemak:film:broadcast-001').destinations.streamkPlayback = { url: 'https://www.streamk.ai/watch/adhi-yogi-origin', blockedBy: [] } }, /STREAMKPLAYBACK_NOT_BLOCKED/],
    ['playbackVerified', (d) => { rec(d, 'cinemak:film:broadcast-001').streamk.playbackVerified = true }, /PLAYBACK_VERIFIED/],
    ['worldk url', (d) => { rec(d, 'cinemak:film:cinemak-lf-film-01').destinations.worldkDiscovery = { url: 'https://worldk.ai/enter/living-forest', blockedBy: [] } }, /WORLDKDISCOVERY_NOT_BLOCKED/],
    ['artwork', (d) => { rec(d, 'cinemak:film:broadcast-001').artwork = { path: '/media/x.jpg' } }, /ARTWORK/],
    ['rights', (d) => { rec(d, 'cinemak:film:broadcast-001').rights.exportClearedProperties = ['avatark'] }, /RIGHTS_EXPANSION/],
    ['clearanceRef', (d) => { rec(d, 'cinemak:film:broadcast-001').rights.clearanceRef = 'CK-RIGHTS-1' }, /RIGHTS_EXPANSION/],
    ['8th url', (d) => { rec(d, 'cinemak:film:cinemak-adhi-yogi-mahashivaratri').destinations.streamkListing = { url: 'https://www.streamk.ai/watch/adhi-yogi', blockedBy: [] } }, /UNGOVERNED_URL/],
    ['url on unlisted slot', (d) => { rec(d, 'cinemak:film:cinemak-lf-film-04').destinations.cinemakDetail = { path: '/films/x', url: 'https://cinemak.ai/films/adhi-yogi-origin', blockedBy: [] } }, /URL_ON_UNLISTABLE/],
    ['missing url', (d) => { rec(d, 'cinemak:film:cinemak-003').destinations.streamkListing = { url: null, blockedBy: ['X'] } }, /MISSING_DESTINATION/],
    ['url with block', (d) => { rec(d, 'cinemak:film:broadcast-002').destinations.cinemakDetail.blockedBy = ['C2'] }, /URL_WITH_BLOCK/],
    ['listing/program mismatch', (d) => { rec(d, 'cinemak:film:broadcast-002').streamk.programId = 'adhi-yogi-origin' }, /PROGRAM_MISMATCH/],
    ['detail path mismatch', (d) => { rec(d, 'cinemak:film:broadcast-002').destinations.cinemakDetail.path = '/films/other' }, /PATH_MISMATCH/],
    ['dev concept record', (d) => { d.records.push({ ...structuredClone(d.records[4]), ref: 'cinemak:film:the-forest-calls', contentId: 'the-forest-calls' }) }, /DEVELOPMENT_CONCEPT/],
    ['dev concept title', (d) => { rec(d, 'cinemak:film:cinemak-lf-film-02').title = { text: 'Between Heartbeats', editorialRef: 'CK-ED-052' } }, /DEVELOPMENT_CONCEPT_TITLE/],
    ['dev concept title (typographic apostrophe)', (d) => { rec(d, 'cinemak:film:cinemak-lf-film-02').title = { text: 'The Guardian\u2019s Memory', editorialRef: 'CK-ED-052' } }, /DEVELOPMENT_CONCEPT_TITLE/],
    ['dev concept form', (d) => { rec(d, 'cinemak:film:cinemak-lf-film-03').contentType = 'development_concept' }, /DEVELOPMENT_CONCEPT/],
    ['record dropped', (d) => { d.records.pop() }, /RECORD_COUNT 9/],
    ['listable added', (d) => { rec(d, 'cinemak:film:cinemak-lf-film-05').publication.listable = true }, /LISTABLE_COUNT 5/],
    ['unknown destination kind', (d) => { rec(d, 'cinemak:film:broadcast-001').destinations.worldkEnter = { url: null, blockedBy: ['X'] } }, /UNKNOWN_DESTINATION/],
  ]
  for (const [name, mut, re] of cases) assert.match(govern(mut).join('\n'), re, name)
})

test('HF2-14 record level (any CinemaK document): ungoverned, playback or WorldK destinations reject the record', () => {
  const reasons = (mut: (d: Doc) => void) => { const d = ck(); mut(d); return adaptCinemakCatalogue(resha(d)).rejected.map((x) => x.reason) }
  assert.deepEqual(reasons(() => {}), [])
  assert.deepEqual(reasons((d) => { rec(d, 'cinemak:film:broadcast-001').destinations.cinemakDetail.url = 'https://cinemak.ai/films/elsewhere' }), ['UNGOVERNED_DESTINATION'])
  assert.deepEqual(reasons((d) => { rec(d, 'cinemak:film:broadcast-001').destinations.streamkListing.url = 'https://www.streamk.ai/watch/adhi-yogi-remembrance' }), ['UNGOVERNED_DESTINATION'])
  assert.deepEqual(reasons((d) => { rec(d, 'cinemak:film:broadcast-001').destinations.streamkListing.blockedBy = ['C2'] }), ['CONTRADICTORY_DESTINATION'])
  assert.deepEqual(reasons((d) => { rec(d, 'cinemak:film:broadcast-001').destinations.streamkPlayback.url = 'https://www.streamk.ai/watch/adhi-yogi-origin' }), ['UNGOVERNED_PLAYBACK'])
  assert.deepEqual(reasons((d) => { rec(d, 'cinemak:film:broadcast-001').streamk.playbackVerified = true }), ['UNGOVERNED_PLAYBACK'])
  assert.deepEqual(reasons((d) => { rec(d, 'cinemak:film:broadcast-001').destinations.worldkDiscovery.url = 'https://worldk.ai/x' }), ['UNGOVERNED_WORLDK_DISCOVERY'])
})

test('HF2-15 an ungoverned snapshot yields NO CinemaK cards, so no StreamK program bound to a film shows either', () => {
  const d = ck()
  rec(d, 'cinemak:film:broadcast-001').artwork = { path: '/media/x.jpg' }
  assert.notDeepEqual(governCinemakSnapshot(resha(d)), [])
  // snapshot.ts substitutes {} for an ungoverned document; this is what Face would then serve:
  const r = reconcileWatch(sk(), {}, V3_SHA, { bindingReference: REF })
  assert.deepEqual(r.cards, [])
  assert.ok(r.conflicts.every((c) => c.reason === 'FILM_NOT_IN_CINEMAK'))
})

// ---------------------------------------------------------------- binding carry-forward

test('HF2-16 carry-forward: without the binding reference all three pairs are withheld (C03-0 rule unchanged)', () => {
  const r = reconcileWatch(sk(), ck(), V3_SHA)
  assert.deepEqual(r.conflicts.map((c) => c.reason), ['BINDING_SNAPSHOT_MISMATCH', 'BINDING_SNAPSHOT_MISMATCH', 'BINDING_SNAPSHOT_MISMATCH'])
  assert.deepEqual(r.cards.map((c) => c.key), ['cinemak:film:cinemak-adhi-yogi-mahashivaratri'])
})

test('HF2-17 carry-forward: a changed binding identity in V3 withholds that pair only', () => {
  for (const [name, mut] of [
    ['episode', (r: Doc) => { r.series.episode = 9 }],
    ['contentType', (r: Doc) => { r.contentType = 'film' }],
    ['series id', (r: Doc) => { r.series.id = 'series-other' }],
  ] as const) {
    const d = ck()
    mut(rec(d, 'cinemak:film:broadcast-002'))
    const r = reconcileWatch(sk(), resha(d), V3_SHA, { bindingReference: REF })
    assert.deepEqual(r.conflicts.map((c) => [c.reason, c.streamkProgramId, c.cinemakRef]), [['BINDING_IDENTITY_CHANGED', 'adhi-yogi-remembrance', 'cinemak:film:broadcast-002']], name)
    assert.deepEqual(r.cards.map((c) => c.title), ['Adhi Yogi — Origin', 'Adhi Yogi — Alignment', 'Adhi Yogi'], name)
  }
})

test('HF2-18 carry-forward: a tampered or mislabelled binding reference carries nothing forward', () => {
  const tampered = ckb()
  rec(tampered, 'cinemak:film:broadcast-001').title.text = 'Something else' // not re-hashed
  const a = reconcileWatch(sk(), ck(), V3_SHA, { bindingReference: { doc: tampered, sha256: REF.sha256 } })
  assert.equal(a.matched.length, 0)
  const b = reconcileWatch(sk(), ck(), V3_SHA, { bindingReference: { doc: ckb(), sha256: 'a'.repeat(64) } })
  assert.equal(b.matched.length, 0, 'StreamK names a different sha than the one claimed for the reference')
  const c = reconcileWatch(sk(), ck(), V3_SHA, { bindingReference: { doc: ck(), sha256: REF.sha256 } })
  assert.equal(c.matched.length, 3, 'identity is what is compared; the V3 records carry the same identities')
})

// ---------------------------------------------------------------- consumer invariants untouched by H-FACE-2

test('HF2-19 world registry: exactly W01..W15, unchanged slugs, nothing launchable', () => {
  assert.deepEqual(WORLDS.map((w) => w.code), Array.from({ length: 15 }, (_, i) => `W${String(i + 1).padStart(2, '0')}`))
  assert.ok(WORLD_VIEWS.every((v) => !v.launchable && v.enterHref === null))
})

test('HF2-20 Living Forest stays the editorial flagship; Living Symphony stays featured and honestly coming soon', () => {
  assert.equal(FLAGSHIP_WORLD, 'W01')
  const lf = WORLD_VIEWS.find((v) => v.code === 'W01')!
  assert.equal(lf.slug, 'living-forest')
  const ls = WORLD_VIEWS.find((v) => v.slug === 'living-symphony')!
  assert.equal(ls.code, 'W05')
  assert.ok(FEATURED_WORLDS.includes('W05'))
  assert.equal(WORLDS.find((w) => w.code === 'W05')!.publication, 'COMING_SOON')
  assert.equal(ls.availabilityLabel, 'Planned')
  assert.equal(ls.launchable, false)
})

test('HF2-21 scope: the CinemaK catalogue reaches only the Watch page, through snapshot.ts (no client island, no WorldK, no Passport)', () => {
  const hits: string[] = []
  const walk = (d: string) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n)
      if (statSync(p).isDirectory()) walk(p)
      else if (/\.(ts|tsx)$/.test(n) && /catalog\/(snapshot|cinemakGovernance|watch|watchSources)['.]/.test(readFileSync(p, 'utf8'))) hits.push(p.slice(root.length + 1))
    }
  }
  walk(join(root, 'app'))
  walk(join(root, 'components'))
  assert.deepEqual(hits.sort(), ['app/(consumer)/watch/page.tsx', 'components/face/watch/WatchCatalogue.tsx'])
  for (const h of hits) assert.ok(!/^['"]use client['"]/m.test(readFileSync(join(root, h), 'utf8')), `${h} is not a client module`)
})
