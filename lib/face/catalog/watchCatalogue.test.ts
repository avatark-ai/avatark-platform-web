// AVK-FACE-V2-C03-0 (Tracks D/E/F): vendored catalogue provenance, drift and unified Watch reconciliation.
// H-FACE-2: CinemaK re-vendored to the V3 Production catalogue (07078aa, sha 42abd8b0...). StreamK's binding
// (d9a5c8c) still names the earlier CinemaK snapshot, now vendored as the binding reference; reconciliation
// carries it forward only for unchanged identities (watch.ts). Pins and the drift test changed accordingly;
// every C03-0 negative case below still runs, now through the carry-forward path.
//
// Positive cases run on the real vendored exports. Negative cases mutate COPIES of those exports in memory
// (recomputing CinemaK's recordsSha256 where the test is about a different rule), so each test isolates one
// failure mode. Nothing here writes to disk or invents a source record.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { canonicalJson, verifyPinnedSnapshot } from './watchSources.ts'
import { STREAMK_CINEMAK_BINDING_PATH, bindingIdentity, bindingMatchesSnapshot, reconcileWatch } from './watch.ts'
import { CANON_SETS_SOURCE, CANON_SET_LABELS, canonSetLabel } from './canonSets.ts'
import { WATCH_CATALOGUE, WATCH_PROVENANCE } from './snapshot.ts'

const root = process.cwd()
const dir = join(root, 'lib/face/catalog/vendor')
const sha = (b: string | Buffer) => createHash('sha256').update(b).digest('hex')
const CK_BYTES = readFileSync(join(dir, 'cinemak-catalogue.v1.json'))
const CKB_BYTES = readFileSync(join(dir, 'cinemak-catalogue.streamk-binding.v1.json'))
const SK_BYTES = readFileSync(join(dir, 'streamk-watch-catalogue.v1.json'))
const CK_SHA = '42abd8b02f98fc4fd22c2030ddc06bd94b09e773a0200e017056672bb656dd75'
const CKB_SHA = '994ef2cb13487a485702341e79b5dde816ce927b8ef2eea0ac42d9dc309024b4'
const SK_SHA = 'ae36a258ec1995cf544765e08ae9e3c672d1c1df2ff92e0e0d89d5bd2cbaf800'
type Doc = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
const ck = (): Doc => JSON.parse(CK_BYTES.toString('utf8'))
const sk = (): Doc => JSON.parse(SK_BYTES.toString('utf8'))
const ckb = (): Doc => JSON.parse(CKB_BYTES.toString('utf8'))
/** Test vectors that rewire a CinemaK relationship also null that record's StreamK listing (blocked), so the
 *  test isolates the relationship rule instead of tripping H-FACE-2's listing/program consistency check. */
const unlist = (r: Doc) => { r.destinations.streamkListing = { url: null, blockedBy: ['TEST_VECTOR'] }; return r }
const resha = (d: Doc) => { d.recordsSha256 = sha(canonicalJson(d.records)); return d }
const rec = (d: Doc, ref: string) => d.records.find((r: Doc) => r.ref === ref)
const ent = (d: Doc, id: string) => d.entries.find((e: Doc) => e.programId === id)
const PAIRS = [
  { streamkProgramId: 'adhi-yogi-origin', cinemakRef: 'cinemak:film:broadcast-001' },
  { streamkProgramId: 'adhi-yogi-remembrance', cinemakRef: 'cinemak:film:broadcast-002' },
  { streamkProgramId: 'adhi-yogi-alignment', cinemakRef: 'cinemak:film:cinemak-003' },
]
const MOMENT = 'cinemak:film:cinemak-adhi-yogi-mahashivaratri'

// ---------------------------------------------------------------- D/E provenance and drift

test('D/E provenance: vendored bytes match PROVENANCE.json and the certified sha256 values', () => {
  assert.equal(sha(CK_BYTES), CK_SHA)
  assert.equal(sha(CKB_BYTES), CKB_SHA)
  assert.equal(sha(SK_BYTES), SK_SHA)
  assert.equal(WATCH_PROVENANCE.cinemak.sha256, CK_SHA)
  assert.equal(WATCH_PROVENANCE.cinemakStreamkBinding.sha256, CKB_SHA)
  assert.equal(WATCH_PROVENANCE.streamk.sha256, SK_SHA)
  // H-FACE-2: the CinemaK V3 Production merge (OD-R07B-01); the binding reference is the C03-0 CinemaK pin.
  assert.equal(WATCH_PROVENANCE.cinemak.commit, '07078aa6a39a34a657ad355c9dd2828650ab0fb0')
  assert.equal(WATCH_PROVENANCE.cinemakStreamkBinding.commit, '0c2eb8d71e1f6f9e3f3c54a20fcbc5617551a401')
  // C03-1A Track D: pinned to the pushed, CI-verified StreamK commit; the bytes are the ones certified at 733ee41.
  assert.equal(WATCH_PROVENANCE.streamk.commit, 'd9a5c8c63dee3e26e9cb7332c6b3097c27901630')
  assert.equal(WATCH_PROVENANCE.cinemak.branch, 'main')
  assert.equal(WATCH_PROVENANCE.cinemakStreamkBinding.branch, 'feature/cinemak-revive-03-preview')
  assert.equal(WATCH_PROVENANCE.streamk.branch, 'feature/streamk-revive-04a-rc')
})

test('D/E provenance: each export verifies against its pin (schema, repository, source commit)', () => {
  const c = verifyPinnedSnapshot(CK_BYTES, { schema: 'cinemak-catalogue/1', repository: 'avatark-ai/cinemak-web', sourceCommit: WATCH_PROVENANCE.cinemak.exportSourceCommit, fileSha256: CK_SHA })
  const b = verifyPinnedSnapshot(CKB_BYTES, { schema: 'cinemak-catalogue/1', repository: 'avatark-ai/cinemak-web', sourceCommit: WATCH_PROVENANCE.cinemakStreamkBinding.exportSourceCommit, fileSha256: CKB_SHA })
  assert.equal(b.ok, true)
  const s = verifyPinnedSnapshot(SK_BYTES, { schema: 'streamk-watch-catalogue.v1', repository: 'avatark-ai/streamk-web', sourceCommit: WATCH_PROVENANCE.streamk.exportSourceCommit, fileSha256: SK_SHA })
  assert.equal(c.ok, true)
  assert.equal(s.ok, true)
  assert.equal(ck().recordsSha256, sha(canonicalJson(ck().records)), 'CinemaK recordsSha256 recomputes')
})

test('E drift (H-FACE-2): StreamK was bound against exactly the vendored BINDING REFERENCE, not the V3 snapshot (K-1/K-4)', () => {
  const files = sk().provenance.sourceFiles as { path: string; sha256: string }[]
  assert.equal(files.find((f) => f.path === STREAMK_CINEMAK_BINDING_PATH)?.sha256, CKB_SHA)
  assert.equal(bindingMatchesSnapshot(sk(), CKB_SHA), true)
  assert.equal(bindingMatchesSnapshot(sk(), CK_SHA), false, 'StreamK has not re-bound to V3 (H-SK-2 is not vendored)')
  assert.match(sk().cinemakManifestRef, new RegExp(`${ckb().provenance.editorialManifest} \\(${ckb().provenance.sourceCommit.slice(0, 7)}\\)`))
})

test('E carry-forward (H-FACE-2): every bound film keeps the same binding identity in V3 as in the reference', () => {
  for (const p of PAIRS) {
    const before = bindingIdentity(rec(ckb(), p.cinemakRef))
    assert.ok(before)
    assert.equal(bindingIdentity(rec(ck(), p.cinemakRef)), before, p.cinemakRef)
  }
})

test('G Canonical Set labels: the AD-01 carrier sha in canonSets.ts equals the one in the CinemaK export provenance', () => {
  const src = (ck().provenance.sources as { path: string; sha256: string }[]).find((s) => s.path === 'content/canon-sets.ts')
  assert.equal(src?.sha256, CANON_SETS_SOURCE.carrierSha256)
  assert.equal(ck().provenance.canonDecision.id, CANON_SETS_SOURCE.decision)
  assert.equal(ck().provenance.canonDecision.version, CANON_SETS_SOURCE.version)
  assert.equal(canonSetLabel('A'), 'Set A · Origin Stories')
  assert.deepEqual(Object.keys(CANON_SET_LABELS), ['A', 'B', 'C', 'D'])
})

test('D/E: the vendored JSON is only reachable through snapshot.ts (no page or component imports vendor/ directly)', () => {
  const hits: string[] = []
  const walk = (d: string) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n)
      if (statSync(p).isDirectory()) walk(p)
      else if (/\.(ts|tsx)$/.test(n) && /catalog\/vendor\//.test(readFileSync(p, 'utf8'))) hits.push(p)
    }
  }
  walk(join(root, 'app'))
  walk(join(root, 'components'))
  assert.deepEqual(hits, [])
})

// ---------------------------------------------------------------- F positive: the real catalogue

test('F: three verified pairs become ONE StreamK-owned card each; the CinemaK-only moment stays distinct', () => {
  const r = WATCH_CATALOGUE
  assert.deepEqual(r.conflicts, [])
  assert.deepEqual(r.rejected, { streamk: 0, cinemak: 0 })
  assert.deepEqual(r.matched, PAIRS)
  assert.deepEqual(r.cards.map((c) => c.key), ['streamk:adhi-yogi-origin', 'streamk:adhi-yogi-remembrance', 'streamk:adhi-yogi-alignment', MOMENT])
  for (const p of PAIRS) {
    const c = r.cards.find((x) => x.streamkProgramId === p.streamkProgramId)!
    assert.equal(c.cinemakRef, p.cinemakRef, 'CinemaK identity retained, not replaced')
  }
  const titles = r.cards.map((c) => c.title)
  assert.equal(new Set(titles).size, titles.length, 'no duplicate episode cards')
  const moment = r.cards.find((c) => c.key === MOMENT)!
  assert.equal(moment.title, 'Adhi Yogi')
  assert.equal(moment.streamkProgramId, null)
})

test('F: no card is playable or linked; status is honest; no artwork, no invented id', () => {
  for (const c of WATCH_CATALOGUE.cards) {
    assert.equal(c.destination, null)
    assert.notEqual(c.status, 'WATCHABLE')
    assert.notEqual(c.status, 'LISTED')
    assert.ok(c.key.startsWith('streamk:') || c.key.startsWith('cinemak:film:'), 'keys are source ids, never a new canonical id')
    assert.equal(c.setLabel, 'Set A · Origin Stories')
  }
  assert.deepEqual(WATCH_CATALOGUE.cards.map((c) => c.status), ['IN_DEVELOPMENT', 'IN_DEVELOPMENT', 'IN_DEVELOPMENT', 'NOT_YET_WATCHABLE'])
})

test('F: Living Forest film slots (proposed, not listable) and retired CinemaK records never become cards', () => {
  const keys = WATCH_CATALOGUE.cards.map((c) => c.key)
  for (const r of ck().records) if (r.contentType === 'proposed_slot') assert.ok(!keys.includes(r.ref), r.ref)
  assert.equal(ck().records.filter((r: Doc) => r.contentType === 'proposed_slot' && r.world?.worldId === 'living-forest').length, 6)
  const retired = new Set(ck().retirements.map((x: Doc) => x.decisionRef))
  assert.ok(retired.size >= 5)
  for (const c of WATCH_CATALOGUE.cards) assert.ok(!retired.has(c.key))
})

// ---------------------------------------------------------------- F negative: fail closed

const REF = { doc: ckb(), sha256: CKB_SHA }
const run = (s: Doc, c: Doc, ckSha = CK_SHA, bindingReference: { doc: Doc; sha256: string } | undefined = REF) => reconcileWatch(s, c, ckSha, { bindingReference })
const keysOf = (r: ReturnType<typeof run>) => r.cards.map((c) => c.key)

test('F: a conflicting CK-ED reference withholds BOTH records of that pair (no duplicate, no guess)', () => {
  const s = sk()
  ent(s, 'adhi-yogi-origin').editorial.decisionRef = 'CK-ED-099'
  const r = run(s, ck())
  assert.deepEqual(r.conflicts.map((x) => [x.reason, x.streamkProgramId, x.cinemakRef]), [['EDITORIAL_REF_MISMATCH', 'adhi-yogi-origin', 'cinemak:film:broadcast-001']])
  assert.ok(!keysOf(r).includes('streamk:adhi-yogi-origin'))
  assert.ok(!keysOf(r).includes('cinemak:film:broadcast-001'))
  assert.equal(r.cards.length, 3)
})

test('F: a conflicting Canonical Set withholds the pair', () => {
  const c = ck()
  rec(c, 'cinemak:film:broadcast-002').canonicalSet.key = 'B'
  const r = run(sk(), resha(c))
  assert.deepEqual(r.conflicts.map((x) => x.reason), ['CANONICAL_SET_MISMATCH'])
  assert.ok(!keysOf(r).some((k) => k.includes('remembrance') || k.includes('broadcast-002')))
})

test('F: a title disagreement withholds the pair (titles confirm a match, never find one)', () => {
  const c = ck()
  rec(c, 'cinemak:film:cinemak-003').title.text = 'Adhi Yogi — Alignment (Director’s Cut)'
  const r = run(sk(), resha(c))
  assert.deepEqual(r.conflicts.map((x) => x.reason), ['TITLE_MISMATCH'])
  assert.equal(r.cards.length, 3)
})

test('F: a one-sided relationship (CinemaK points elsewhere) is a conflict, not a match', () => {
  const c = ck()
  unlist(rec(c, 'cinemak:film:broadcast-001')).streamk.programId = 'adhi-yogi-remembrance'
  const r = run(sk(), resha(c))
  assert.ok(r.conflicts.length >= 1)
  assert.ok(r.conflicts.every((x) => ['BACK_REFERENCE_MISMATCH', 'DUPLICATE_CLAIM'].includes(x.reason)))
  const k = keysOf(r)
  assert.ok(!k.includes('streamk:adhi-yogi-origin') && !k.includes('streamk:adhi-yogi-remembrance'))
  assert.ok(!k.includes('cinemak:film:broadcast-001') && !k.includes('cinemak:film:broadcast-002'))
})

test('F: a CinemaK relationship that is only proposed never pairs; StreamK\'s binding alone is not enough', () => {
  const c = ck()
  rec(c, 'cinemak:film:broadcast-002').streamk.relationshipStatus = 'proposed'
  const r = run(sk(), resha(c))
  assert.deepEqual(r.conflicts.map((x) => [x.reason, x.streamkProgramId]), [['BACK_REFERENCE_MISMATCH', 'adhi-yogi-remembrance']])
  assert.equal(r.cards.length, 3)
})

test('F: a StreamK binding made against a DIFFERENT CinemaK snapshot pairs nothing (all three withheld)', () => {
  const r = run(sk(), ck(), 'f'.repeat(64), { doc: ckb(), sha256: 'e'.repeat(64) })
  assert.deepEqual(r.conflicts.map((x) => x.reason), ['BINDING_SNAPSHOT_MISMATCH', 'BINDING_SNAPSHOT_MISMATCH', 'BINDING_SNAPSHOT_MISMATCH'])
  assert.deepEqual(keysOf(r), [MOMENT], 'only the unrelated CinemaK moment remains')
})

test('F: a film retired or delisted by CinemaK withholds the StreamK program bound to it', () => {
  const c = ck()
  rec(c, 'cinemak:film:broadcast-001').publication.listable = false
  const r = run(sk(), resha(c))
  assert.deepEqual(r.conflicts.map((x) => [x.reason, x.streamkProgramId]), [['FILM_NOT_IN_CINEMAK', 'adhi-yogi-origin']])
  assert.ok(!keysOf(r).includes('streamk:adhi-yogi-origin'))
  const c2 = ck()
  c2.retirements.push({ decisionRef: 'CK-ED-011' })
  const r2 = run(sk(), resha(c2))
  assert.ok(!keysOf(r2).some((k) => k.includes('remembrance') || k.includes('broadcast-002')))
})

test('F: a CinemaK film claiming a program StreamK does not list (retired/withheld there) is withheld', () => {
  const s = sk()
  s.entries = s.entries.filter((e: Doc) => e.programId !== 'adhi-yogi-alignment')
  const r = run(s, ck())
  assert.deepEqual(r.conflicts.map((x) => [x.reason, x.cinemakRef]), [['PROGRAM_NOT_IN_STREAMK', 'cinemak:film:cinemak-003']])
  assert.ok(!keysOf(r).includes('cinemak:film:cinemak-003'))
})

test('F: two films claiming one program, or two programs binding one film, are conflicts', () => {
  const c = ck()
  rec(c, MOMENT).streamk.programId = 'adhi-yogi-origin'
  rec(c, MOMENT).streamk.relationshipStatus = 'observed'
  const r = run(sk(), resha(c))
  assert.ok(r.conflicts.some((x) => x.reason === 'DUPLICATE_CLAIM'))
  assert.ok(!keysOf(r).includes(MOMENT) && !keysOf(r).includes('streamk:adhi-yogi-origin'))
  const s = sk()
  ent(s, 'adhi-yogi-remembrance').filmId = 'cinemak:film:broadcast-001'
  const r2 = run(s, ck())
  assert.ok(r2.conflicts.some((x) => x.reason === 'DUPLICATE_CLAIM'))
  assert.ok(!keysOf(r2).includes('streamk:adhi-yogi-origin') && !keysOf(r2).includes('streamk:adhi-yogi-remembrance'))
})

test('F: identical titles WITHOUT a verified id relationship are not merged (no title matching)', () => {
  const s = sk()
  const c = ck()
  for (const e of s.entries) e.filmId = null
  for (const r of c.records) { unlist(r); r.streamk.programId = null; r.streamk.relationshipStatus = 'unassigned' }
  const r = run(s, resha(c))
  assert.deepEqual(r.matched, [])
  assert.equal(r.cards.length, 7, 'without verified ids nothing is merged; titles are not used to pair')
})

test('E: a bare CinemaK contentId as StreamK filmId is rejected (K-1), so that program is never shown', () => {
  const s = sk()
  ent(s, 'adhi-yogi-alignment').filmId = 'cinemak-003'
  const r = run(s, ck())
  assert.equal(r.rejected.streamk, 1)
  assert.ok(!keysOf(r).includes('streamk:adhi-yogi-alignment'))
})

test('D: a tampered CinemaK record set (recordsSha256 mismatch) yields no CinemaK records at all', () => {
  const c = ck()
  rec(c, MOMENT).title.text = 'Something else'
  const r = run(sk(), c) // not re-hashed
  assert.equal(r.rejected.cinemak, 1)
  assert.deepEqual(r.matched, [])
})
