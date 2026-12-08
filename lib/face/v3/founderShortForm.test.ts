import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { FOUNDER_SHORT_FORM_CANDIDATE, FOUNDER_SHORT_FORM_CLAIMS, founderShortFormReview, readFounderShortFormCandidate } from './founderShortForm.ts'
import { FOUNDER_LETTER } from './founderJourney.ts'

// AVK-FACE-CANON-INSTITUTIONAL-01 CI14.
const root = process.cwd()
const sha = (b: Buffer | string) => createHash('sha256').update(b).digest('hex')
const bytes = readFounderShortFormCandidate()

test('SF-1 (CI14): the candidate is the received 06-FOUNDER-SHORT-FORM.md, byte-identical; status restricted, never publishable', () => {
  assert.equal(sha(readFileSync(FOUNDER_SHORT_FORM_CANDIDATE.file)), FOUNDER_SHORT_FORM_CANDIDATE.sha256)
  assert.deepEqual([FOUNDER_SHORT_FORM_CANDIDATE.status, FOUNDER_SHORT_FORM_CANDIDATE.publicationAuthorized, FOUNDER_SHORT_FORM_CANDIDATE.replacesFounderLetter], ['RESTRICTED_LOCAL_REVIEW', false, false])
  const r = founderShortFormReview(bytes, 'RESTRICTED_LOCAL_REVIEW')
  assert.equal(r.kind, 'local-review')
  if (r.kind !== 'local-review') return
  assert.equal(r.publishable, false)
  assert.equal(r.blocks[0]!.kind, 'title'); assert.equal(r.blocks[0]!.text, 'From Questions to Worlds')
  assert.deepEqual(r.blocks.filter((b) => b.kind === 'heading').map((b) => b.text), ['The Architecture of Adaptive Becoming', 'The Future We Are Building'])
  assert.equal(r.blocks.filter((b) => b.kind === 'item').length, 4)
  assert.equal(r.blocks.at(-1)!.kind, 'signature')
})

test('SF-2 (CI14): any byte change, or any purpose other than restricted local review, withholds the candidate', () => {
  for (const b of [bytes + ' ', bytes.replace('1986', '1988'), bytes.replace('founded SETPOINT', 'worked on Setpoint'), '', null as unknown as string]) assert.deepEqual(founderShortFormReview(b, 'RESTRICTED_LOCAL_REVIEW'), { kind: 'withheld', reason: 'bytes-mismatch' })
  for (const p of ['PUBLIC', 'PREVIEW', 'restricted_local_review', '']) assert.deepEqual(founderShortFormReview(bytes, p), { kind: 'withheld', reason: 'not-local-review' })
})

test('SF-3 (CI14): every factual claim is registered against the approved sources; conflicts and unsupported claims are flagged', () => {
  for (const c of FOUNDER_SHORT_FORM_CLAIMS) if (c.id <= 'K-6' || c.id === 'K-9') assert.ok(bytes.includes(c.text.replace(/^— /, '— ')), `${c.id} quotes the candidate verbatim`)
  const by = Object.fromEntries(FOUNDER_SHORT_FORM_CLAIMS.map((c) => [c.id, c.status]))
  assert.deepEqual(by, { 'K-1': 'CONSISTENT', 'K-2': 'PENDING_VERIFICATION', 'K-3': 'CONFLICT', 'K-4': 'UNSUPPORTED', 'K-5': 'UNSUPPORTED', 'K-6': 'UNSUPPORTED', 'K-7': 'NOTE', 'K-8': 'NOTE', 'K-9': 'NOTE' })
  const letter = readFileSync(FOUNDER_LETTER.path, 'utf8')
  assert.ok(letter.includes('In 1986, I arrived at BITS Pilani') && letter.includes('working on the student magazine Setpoint'), 'K-1/K-3 evidence is in the protected letter')
  for (const absent of ['neural', 'speech recognition', 'Biology', 'Instrumentation', 'agriculture']) assert.ok(!letter.includes(absent), `K-2/K-4/K-6: "${absent}" not in the letter`)
})

test('SF-4 (CI14): the original Founder Letter is preserved: whole-file pin unchanged, no letter chapter in the candidate', () => {
  assert.equal(sha(readFileSync(FOUNDER_LETTER.path)), '13da5b0d143bc569b598cf91b56fb73f9bde4d85ead4e0fd627ec59cc08ee0e5')
  assert.equal(FOUNDER_LETTER.sha256, '13da5b0d143bc569b598cf91b56fb73f9bde4d85ead4e0fd627ec59cc08ee0e5')
  for (const ch of FOUNDER_LETTER.chapters) assert.ok(!new RegExp(`^#+ ${ch}$`, 'm').test(bytes), ch)
  const letterParas = readFileSync(FOUNDER_LETTER.path, 'utf8').split('\n').filter((l) => l.trim().length > 60)
  for (const p of letterParas) assert.ok(!bytes.includes(p.trim()), 'no Letter paragraph is reused verbatim')
})

test('SF-5 (CI14): no route, component or served content imports or contains the candidate', () => {
  const imports = spawnSync('git', ['grep', '-lE', 'founderShortForm|founder-short-form', '--', 'app', 'components', 'content', 'lib/content', 'public'], { cwd: root, encoding: 'utf8' })
  assert.equal(imports.status, 1, imports.stdout)
  const distinctive = ['From Questions to Worlds', 'An intellectual journey through science, engineering, philosophy and human becoming.', 'A forest can become a place of storytelling, ecological discovery and reflection.']
  for (const d of distinctive.slice(1)) {
    const r = spawnSync('git', ['grep', '-lF', d, '--', 'app', 'components', 'content', 'lib/content', 'public'], { cwd: root, encoding: 'utf8' })
    assert.equal(r.status, 1, `${d} -> ${r.stdout}`)
  }
  // The short title is ALSO the pre-existing, approved /founder lead-in ("From Questions to Worlds", founderScienceCopy),
  // so it is expected there and is not a leak of the candidate body.
  const lead = spawnSync('git', ['grep', '-lF', distinctive[0]!, '--', 'app', 'components', 'content', 'lib/content'], { cwd: root, encoding: 'utf8' })
  assert.ok(lead.stdout.split('\n').filter(Boolean).every((f) => f === 'lib/content/founderScienceCopy.ts' || f.endsWith('.test.ts')), lead.stdout)
})
