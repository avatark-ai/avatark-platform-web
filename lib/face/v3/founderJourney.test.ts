import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { FOUNDER_JOURNEY_CONTRACT, FOUNDER_JOURNEY_INTEGRITY_PINS, FOUNDER_JOURNEY_RELEASES, FOUNDER_LETTER, resolveFounderJourney } from './founderJourney.ts'

const sha = (s: string | Buffer) => createHash('sha256').update(s).digest('hex')

test('FJ-1: the Founder Letter is preserved byte-for-byte (4 chapters)', () => {
  assert.equal(sha(readFileSync(new URL('../../../content/foundation/founder-letter.md', import.meta.url))), FOUNDER_LETTER.sha256)
  assert.equal(FOUNDER_LETTER.chapters.length, 4)
})

test('FJ-2: no Journey payload is pinned or released: the Journey is in preparation', () => {
  assert.deepEqual([...FOUNDER_JOURNEY_INTEGRITY_PINS, ...FOUNDER_JOURNEY_RELEASES], [])
  assert.deepEqual(resolveFounderJourney(), { kind: 'in-preparation' })
})

// SYNTHETIC payloads only (no real founder text).
const body = (over: Record<string, unknown> = {}) => JSON.stringify({ contract: FOUNDER_JOURNEY_CONTRACT, authority: 'Founder / AvatarK editorial', replacesLetter: false,
  chapters: [{ id: 'fj:synthetic-two', order: 2, title: 'SYNTHETIC II', body: ['SYNTHETIC'], status: 'NEW_EDITORIAL' }, { id: 'fj:synthetic-one', order: 1, title: 'SYNTHETIC I', body: ['SYNTHETIC'], status: 'RECOVERED_HISTORICAL' }], ...over })
const run = (b: string, pin = true, release = true) => resolveFounderJourney({ bytes: b, sha256: sha(b) }, { pins: pin ? [sha(b)] : [], releases: release ? [sha(b)] : [] })

test('FJ-3: binds only with BOTH an integrity pin and a separate editorial release; recovered vs new stays explicit', () => {
  const v = run(body())
  assert.deepEqual(v.kind === 'released' && v.chapters.map((c) => [c.id, c.status]), [['fj:synthetic-one', 'RECOVERED_HISTORICAL'], ['fj:synthetic-two', 'NEW_EDITORIAL']])
  assert.equal(run(body(), true, false).kind, 'in-preparation', 'integrity is not editorial approval')
  assert.equal(run(body(), false, true).kind, 'in-preparation')
})

test('FJ-4: negative fixtures fail closed (letter replacement, wrong contract/authority, malformed chapters)', () => {
  for (const b of [
    body({ replacesLetter: true }),
    body({ contract: 'AVK-FACE-FOUNDER-JOURNEY-RO-v9' }),
    body({ authority: 'Engineering' }),
    body({ chapters: [{ id: 'fj:a', order: 1, title: 'The Question', body: ['x'], status: 'NEW_EDITORIAL' }] }),
    body({ chapters: [{ id: 'fj:a', order: 1, title: '<TITLE>', body: ['x'], status: 'NEW_EDITORIAL' }] }),
    body({ chapters: [{ id: 'fj:a', order: 1, title: 'A', body: ['x'], status: 'APPROVED' }] }),
    body({ chapters: [{ id: 'fj:a', order: 1, title: 'A', body: ['x'], status: 'NEW_EDITORIAL' }, { id: 'fj:a', order: 2, title: 'B', body: ['x'], status: 'NEW_EDITORIAL' }] }),
    body({ chapters: [] }),
    '{not json',
  ]) assert.equal(run(b).kind, 'in-preparation', b.slice(0, 80))
  const big = body({ pad: 'x'.repeat(140 * 1024) })
  assert.equal(run(big).kind, 'in-preparation')
})
