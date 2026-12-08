import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, existsSync } from 'node:fs'
import { LIVING_FOREST_ACTIVATION, LIVING_FOREST_APPROVED_CHAPTERS as C, OD_WR_04, livingForestChapterSurface } from './livingForestChapters.ts'

const sha = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex')
// Pins of the generated data file and of the 15 field digests (from the WR11 package).
const DATA_SHA256 = 'd115f7f6b94c82945513a5ebcf5671b2c99460d8076f516dc0b94e8f60716e2f'

test('LF-1: exactly 5 chapters x 3 fields; every text matches its WR11 sha256 byte-for-byte', () => {
  assert.equal(C.length, 5)
  assert.deepEqual(C.map((c) => c.number), [1, 2, 3, 4, 5])
  for (const c of C) for (const f of [c.title, c.hook, c.intro]) assert.equal(sha(f.text), f.sha256, f.textId)
  assert.deepEqual(C.flatMap((c) => [c.title.textId, c.hook.textId, c.intro.textId]), [1, 2, 3, 4, 5].flatMap((n) => [`F7-CH${n}-T`, `F7-CH${n}-H`, `F7-CH${n}-I`]))
  assert.equal(sha(readFileSync(new URL('./livingForestChapters.od-wr-04.json', import.meta.url), 'utf8')), DATA_SHA256)
})

test('LF-2: namespaced identifiers preserved: Canon ch: ids and WorldK chp: registry ids, both nar:ramayana', () => {
  for (const c of C) {
    assert.match(c.canonId, /^ch:ramayana\/0[1-5]-[a-z-]+$/)
    assert.match(c.registryChapterId, /^chp:ramayana\/[a-z0-9-]+$/)
  }
})

test('LF-3: OD-WR-04 approves text only: publication, media and runtime stay unauthorized; the surface is withheld', () => {
  assert.equal(OD_WR_04.decision, 'APPROVE_AS_PREPARED')
  assert.deepEqual({ ...LIVING_FOREST_ACTIVATION }, { publication: false, media: false, runtime: false })
  assert.deepEqual(livingForestChapterSurface(), { kind: 'withheld', reason: 'publication-not-authorized' })
  const allPublished = { narrative: { state: 'PUBLISHED', approvalRef: 'X' }, chapters: C.map((c) => ({ id: c.registryChapterId, state: 'PUBLISHED', approvalRef: 'X' })) }
  assert.equal(livingForestChapterSurface(allPublished).kind, 'withheld', 'even a fully published record cannot activate without publication authority')
})

test('LF-4: with a (synthetic) publication grant, the WorldK record still gates each chapter (G-W1, CHAPTER_EXCEEDS_NARRATIVE)', () => {
  const grant = { publication: true }
  const rec = (narrative: { state: string; approvalRef?: string }, states: [string, string | undefined][]) => ({ narrative, chapters: C.map((c, i) => ({ id: c.registryChapterId, state: states[i]?.[0] ?? 'IN_REVIEW', approvalRef: states[i]?.[1] })) })
  assert.equal(livingForestChapterSurface(null, grant).kind, 'withheld')
  assert.equal(livingForestChapterSurface(rec({ state: 'IN_REVIEW' }, [['PUBLISHED', 'A']]), grant).kind, 'withheld', 'chapter cannot exceed narrative')
  assert.equal(livingForestChapterSurface(rec({ state: 'PUBLISHED' }, [['PUBLISHED', 'A']]), grant).kind, 'withheld', 'narrative without approvalRef')
  assert.equal(livingForestChapterSurface(rec({ state: 'PUBLISHED', approvalRef: 'N' }, [['PUBLISHED', undefined]]), grant).kind, 'withheld', 'G-W1: PUBLISHED without approvalRef')
  const s = livingForestChapterSurface(rec({ state: 'PUBLISHED', approvalRef: 'N' }, [['PUBLISHED', 'A'], ['IN_REVIEW', undefined], ['PUBLISHED', 'B']]), grant)
  assert.deepEqual(s.kind === 'publishable' && s.chapters.map((c) => c.number), [1, 3])
})

// LF-R: byte-identity against the actual WR11 package (env-gated; the package lives in the WorldK lane's report).
const PKG = process.env.WORLDK_WR11_PACKAGE
test('LF-R: every field equals the WR11 package text byte-for-byte, and the package form stays blank', { skip: !PKG || !existsSync(PKG) }, () => {
  const raw = readFileSync(String(PKG))
  assert.equal(createHash('sha256').update(raw).digest('hex'), OD_WR_04.packageSha256)
  const pkg = JSON.parse(raw.toString('utf8'))
  pkg.chapters.forEach((c: Record<string, { text: string }> & { canonId: string }, i: number) => {
    assert.equal(c.canonId, C[i].canonId)
    for (const k of ['title', 'hook', 'intro'] as const) assert.equal(Buffer.compare(Buffer.from(c[k].text, 'utf8'), Buffer.from(C[i][k].text, 'utf8')), 0)
  })
  assert.equal(pkg.ownerDecisionForm.decision, null, 'Face never fills the WorldK form')
})
