// AVK-FACE-V2-VP01-G/H: fail-closed tests for the Watch catalogue adapters.
//
// TEST-ONLY SYNTHETIC VECTORS. Every id starts with `test-` and every title with `TEST`. They are shaped like
// the published schemas (streamk-watch-catalogue.v1 @ StreamK 6b07e14, cinemak-catalogue/1 @ CinemaK
// REVIVE-03) but are NOT source records, are never rendered and never ship: no real catalogue is imported.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import {
  FACE_ARTWORK_ORIGINS, FACE_WATCH_PUBLIC_DESTINATIONS, adaptCinemakCatalogue, adaptStreamkWatch, allowedArtwork,
  allowedDestination, canonicalJson, verifyPinnedSnapshot, type SourcePin,
} from './watchSources.ts'

const sha = (s: string) => createHash('sha256').update(s).digest('hex')
const COMMIT = 'a'.repeat(40)
const SK_URL = 'https://www.streamk.ai/watch/test-program-alpha'

function skEntry(over: Record<string, unknown> = {}) {
  return {
    programId: 'test-program-alpha', title: 'TEST Alpha', approvedLine: null, contentType: 'episode',
    series: null, channelId: null, canonicalSet: null, relatedWorldId: null, filmId: null,
    production: { state: 'in_development' }, editorial: { state: 'approved', decisionRef: 'CK-ED-900' },
    publication: { state: 'not_evaluated', decisionRef: null }, certification: { state: 'not_evaluated' },
    rights: { state: 'unknown', clearanceRef: null }, media: { state: 'none' }, entitlement: { model: 'undecided' },
    artwork: null, destinations: { streamk: null, cinemak: null, worldk: null },
    ...over,
  }
}
const skDoc = (entries: unknown[]) => ({
  schema: 'streamk-watch-catalogue.v1', catalogVersion: 'TEST', cinemakManifestRef: 'TEST',
  provenance: { repository: 'avatark-ai/streamk-web', sourceCommit: COMMIT, sourceFiles: [], generator: 'scripts/catalog/export-watch-catalogue.mjs' },
  entries,
})
const PLAYABLE = {
  production: { state: 'complete' }, publication: { state: 'eligible', decisionRef: 'TEST' }, certification: { state: 'verified' },
  rights: { state: 'cleared', clearanceRef: 'TEST' }, media: { state: 'ready' }, entitlement: { model: 'public' },
}

function ckRecord(id: string, over: Record<string, unknown> = {}) {
  return {
    ref: `cinemak:film:${id}`, contentId: id, idNamespace: 'cinemak', canonicalId: null, canonicalIdAuthority: 'cinemak-local',
    contentType: 'film', title: { text: `TEST ${id}`, editorialRef: 'CK-ED-901' }, series: null, canonicalSet: null, world: null,
    publication: { availability: 'available', editorialRefs: ['CK-ED-901'], listable: true },
    rights: { exportClearedProperties: [], clearanceRef: null }, artwork: null,
    streamk: { programId: null, programIdSource: null, relationshipStatus: 'proposed', internalId: null, playbackVerified: false },
    destinations: {
      cinemakDetail: { path: `/films/${id}`, url: null, blockedBy: ['TEST_GATE'] },
      streamkListing: { url: null, blockedBy: ['TEST_GATE'] }, streamkPlayback: { url: null, blockedBy: ['TEST_GATE'] },
      worldkDiscovery: { url: null, blockedBy: ['TEST_GATE'] },
    },
    ...over,
  }
}
function ckDoc(records: unknown[], retirements: string[] = []) {
  return {
    schema: 'cinemak-catalogue/1', authority: { source: 'cinemak', statement: 'TEST' },
    provenance: { repository: 'avatark-ai/cinemak-web', sourceCommit: COMMIT, sources: [], generator: 'lib/catalogue/generate.ts' },
    release: { promotionPreconditions: [], cinemakProductionPromoted: false },
    retirements: retirements.map((decisionRef) => ({ decisionRef })),
    recordsSha256: sha(canonicalJson(records)),
    records,
  }
}

test('VP01: default allowlists are empty -- no Watch destination or artwork origin is approved', () => {
  assert.deepEqual(Object.keys(FACE_WATCH_PUBLIC_DESTINATIONS), [])
  assert.deepEqual([...FACE_ARTWORK_ORIGINS], [])
})

test('pin: bytes must match the AvatarK pin before parsing; schema and provenance must agree', () => {
  const bytes = JSON.stringify(skDoc([skEntry()]))
  const pin: SourcePin = { schema: 'streamk-watch-catalogue.v1', repository: 'avatark-ai/streamk-web', sourceCommit: COMMIT, fileSha256: sha(bytes) }
  assert.equal(verifyPinnedSnapshot(bytes, pin).ok, true)
  assert.deepEqual(verifyPinnedSnapshot(bytes + ' ', pin), { ok: false, reason: 'SHA256_MISMATCH' })
  assert.deepEqual(verifyPinnedSnapshot(bytes, { ...pin, sourceCommit: 'b'.repeat(40) }), { ok: false, reason: 'PROVENANCE_MISMATCH' })
  assert.deepEqual(verifyPinnedSnapshot(bytes, { ...pin, schema: 'cinemak-catalogue/1' }), { ok: false, reason: 'SCHEMA_MISMATCH' })
  assert.deepEqual(verifyPinnedSnapshot(bytes, { ...pin, fileSha256: 'short' }), { ok: false, reason: 'PIN_MALFORMED' })
  assert.deepEqual(verifyPinnedSnapshot('nope', { ...pin, fileSha256: sha('nope') }), { ok: false, reason: 'NOT_JSON' })
})

test('destinations: exact allowlist only; https, canonical, no credentials, never a Vercel/SSO Preview host', () => {
  const allow = { [SK_URL]: true as const, 'https://x.vercel.app/watch/a': true as const, 'http://www.streamk.ai/watch/a': true as const }
  assert.equal(allowedDestination(SK_URL, allow), SK_URL)
  assert.equal(allowedDestination(SK_URL), null, 'empty default allowlist')
  assert.equal(allowedDestination('https://x.vercel.app/watch/a', allow), null)
  assert.equal(allowedDestination('http://www.streamk.ai/watch/a', allow), null)
  for (const u of ['https://user:pw@www.streamk.ai/watch/test-program-alpha', `${SK_URL}#x`, 'HTTPS://www.streamk.ai/watch/test-program-alpha', 'javascript:alert(1)', 42, null, '']) {
    assert.equal(allowedDestination(u, allow), null, String(u))
  }
})

test('VP01-H StreamK: an in-development entry adapts to IN_DEVELOPMENT with no CTA and no artwork', () => {
  const r = adaptStreamkWatch(skDoc([skEntry()]))
  assert.deepEqual(r.rejected, [])
  assert.deepEqual(r.items[0], {
    source: 'streamk', streamkProgramId: 'test-program-alpha', cinemakRef: null, title: 'TEST Alpha', approvedLine: null,
    canonicalSet: null, relatedWorldId: null, state: 'IN_DEVELOPMENT', destination: null, artworkUrl: null,
    editorialRef: 'CK-ED-900', seriesTitle: null, episode: null, sourceAvailability: 'in_development', claimedStreamkProgramId: null,
    governedLinks: { cinemakDetail: null, streamkListing: null }, // H-FACE-2: StreamK items never carry CinemaK links
    streamkCinemakDetail: null, // OD-HF2-3: StreamK's own destinations.cinemak claim, verbatim (null here)
  })
})

test('VP01-H StreamK: unknown keys, bad enums, unapproved, malformed ids and duplicates are rejected (fail closed)', () => {
  const { items, rejected } = adaptStreamkWatch(skDoc([
    { ...skEntry(), playbackId: 'x' },
    skEntry({ programId: 'test-program-b', media: { state: 'streaming' } }),
    skEntry({ programId: 'test-program-c', editorial: { state: 'approved', decisionRef: 'not-a-decision' } }),
    skEntry({ programId: 'Test Program' }),
    skEntry({ programId: 'test-program-d', title: '  ' }),
    skEntry({ programId: 'test-program-e', canonicalSet: 'E' }),
    skEntry(),
    skEntry(),
  ]))
  assert.deepEqual(rejected.map((x) => x.reason), [
    'UNKNOWN_OR_MISSING_KEYS', 'BAD_GOVERNANCE_STATE', 'NOT_EDITORIALLY_APPROVED', 'BAD_PROGRAM_ID', 'NO_APPROVED_TITLE', 'BAD_CANONICAL_SET', 'DUPLICATE_PROGRAM_ID',
  ])
  assert.equal(items.length, 1)
  assert.deepEqual(adaptStreamkWatch({ schema: 'streamk-watch-catalogue.v2', entries: [] }).rejected, [{ index: -1, reason: 'BAD_DOCUMENT' }])
})

test('VP01-H StreamK: governance dimensions stay independent; WATCHABLE needs all of them AND an allowlisted destination', () => {
  const allow = { [SK_URL]: true as const }
  const withDest = { destinations: { streamk: SK_URL, cinemak: null, worldk: null } }
  assert.equal(adaptStreamkWatch(skDoc([skEntry({ ...PLAYABLE })]), allow).items[0].state, 'IN_DEVELOPMENT', 'no destination')
  assert.equal(adaptStreamkWatch(skDoc([skEntry({ ...withDest })]), allow).items[0].state, 'LISTED')
  assert.equal(adaptStreamkWatch(skDoc([skEntry({ ...PLAYABLE, ...withDest })]), allow).items[0].state, 'WATCHABLE')
  assert.equal(adaptStreamkWatch(skDoc([skEntry({ ...PLAYABLE, ...withDest })])).items[0].state, 'IN_DEVELOPMENT', 'default empty allowlist')
  for (const [k, v] of Object.entries({ production: { state: 'in_development' }, publication: { state: 'ineligible', decisionRef: null }, certification: { state: 'refused' }, rights: { state: 'restricted', clearanceRef: null }, media: { state: 'pending' }, entitlement: { model: 'undecided' } })) {
    assert.equal(adaptStreamkWatch(skDoc([skEntry({ ...PLAYABLE, ...withDest, [k]: v })]), allow).items[0].state, 'LISTED', `${k} alone blocks playback`)
  }
})

test('VP01-G CinemaK: recordsSha256 is recomputed; authority must be cinemak', () => {
  const doc = ckDoc([ckRecord('test-film-a')])
  assert.equal(adaptCinemakCatalogue(doc).items.length, 1)
  assert.deepEqual(adaptCinemakCatalogue({ ...doc, recordsSha256: 'f'.repeat(64) }).rejected, [{ index: -1, reason: 'RECORDS_SHA256_MISMATCH' }])
  assert.deepEqual(adaptCinemakCatalogue({ ...doc, records: [ckRecord('test-film-b')] }).rejected, [{ index: -1, reason: 'RECORDS_SHA256_MISMATCH' }], 'tampered records')
  assert.deepEqual(adaptCinemakCatalogue({ ...doc, authority: { source: 'streamk' } }).rejected, [{ index: -1, reason: 'BAD_AUTHORITY' }])
})

test('VP01-G CinemaK: retired and non-listable records are omitted; malformed refs and titles are rejected', () => {
  const records = [
    ckRecord('test-film-a'),
    ckRecord('test-film-retired', { publication: { availability: 'available', editorialRefs: ['CK-ED-950'], listable: true } }),
    ckRecord('test-film-unlisted', { publication: { availability: 'in_development', editorialRefs: ['CK-ED-901'], listable: false } }),
    ckRecord('test-film-badref', { ref: 'cinemak:film:someone-else' }),
    ckRecord('test-film-notitle', { title: null }),
    ckRecord('test-film-badns', { idNamespace: 'streamk' }),
  ]
  const r = adaptCinemakCatalogue(ckDoc(records, ['CK-ED-950']))
  assert.deepEqual(r.items.map((i) => i.cinemakRef), ['cinemak:film:test-film-a'])
  assert.deepEqual(r.rejected.map((x) => x.reason), ['BAD_REF', 'NO_APPROVED_TITLE', 'BAD_ID'])
  assert.equal(r.items[0].state, 'IN_DEVELOPMENT')
  assert.equal(r.items[0].destination, null)
})

test('VP01-G CinemaK: a url exported together with a blocking gate is contradictory and rejected', () => {
  const rec = ckRecord('test-film-a', { destinations: { ...ckRecord('x').destinations, cinemakDetail: { path: '/films/x', url: 'https://www.cinemak.ai/films/x', blockedBy: ['C2'] } } })
  assert.deepEqual(adaptCinemakCatalogue(ckDoc([rec])).rejected.map((x) => x.reason), ['CONTRADICTORY_DESTINATION'])
})

test('C03-0 identifiers: StreamK filmId must be a namespaced CinemaK ref; CinemaK back-references count only when observed/verified', () => {
  const bare = adaptStreamkWatch(skDoc([skEntry({ filmId: 'cinemak-003' })]))
  assert.deepEqual(bare.rejected.map((x) => x.reason), ['BAD_FILM_REF'], 'bare contentIds are not globally unique (K-1)')
  const bound = adaptStreamkWatch(skDoc([skEntry({ filmId: 'cinemak:film:test-film-z' })])).items[0]
  assert.equal(bound.cinemakRef, 'cinemak:film:test-film-z')
  assert.equal(bound.streamkProgramId, 'test-program-alpha')
  assert.equal(bound.editorialRef, 'CK-ED-900')
  const claim = (relationshipStatus: string) => adaptCinemakCatalogue(ckDoc([ckRecord('test-film-z', { streamk: { programId: 'test-program-alpha', programIdSource: 'test', relationshipStatus, internalId: null, playbackVerified: false } })])).items[0]
  for (const st of ['observed', 'observed-preview', 'verified']) assert.equal(claim(st).claimedStreamkProgramId, 'test-program-alpha', st)
  for (const st of ['proposed', 'unassigned', 'something-new']) assert.equal(claim(st).claimedStreamkProgramId, null, st)
  assert.equal(claim('verified').streamkProgramId, null, 'a CinemaK item never carries a StreamK id as its own; pairing is reconcileWatch()')
})

test('VP01-G artwork: needs the AvatarK rights scope AND an allowlisted origin', () => {
  const url = 'https://media.example.test/a.jpg'
  assert.equal(allowedArtwork(url, []), null)
  assert.equal(allowedArtwork(url, ['avatark']), null, 'origin not allowlisted (default empty)')
  assert.equal(allowedArtwork(url, ['cinemak'], ['https://media.example.test']), null, 'scope missing')
  assert.equal(allowedArtwork(url, ['avatark'], ['https://media.example.test']), url)
  assert.equal(allowedArtwork('http://media.example.test/a.jpg', ['avatark'], ['http://media.example.test']), null)
})

test('VP01: the adapters are preparation only -- no app route or component imports them', () => {
  const hits: string[] = []
  const walk = (dir: string) => {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n)
      if (statSync(p).isDirectory()) walk(p)
      else if (/\.(ts|tsx)$/.test(n) && readFileSync(p, 'utf8').includes('catalog/watchSources')) hits.push(p)
    }
  }
  walk(join(process.cwd(), 'app'))
  walk(join(process.cwd(), 'components'))
  assert.deepEqual(hits, [])
})
