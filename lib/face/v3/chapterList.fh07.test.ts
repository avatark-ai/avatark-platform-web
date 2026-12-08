/* eslint-disable @typescript-eslint/no-explicit-any -- free-form JSON fixtures are deep-cloned and mutated in tests */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { WORLDS } from '../registry/catalogue.ts'
import { resolveWorldNarratives } from './worldNarratives.ts'
import { worldStoriesModel } from './worldStories.ts'
import { approveSynthetic } from './testing/syntheticApprovals.ts'

// AVK-FACE-V32-HARDENING-01 FH07: chapter-list rendering model on a RESTRICTED SYNTHETIC fixture (world codes -> slugs).
const raw = JSON.parse(readFileSync(new URL('./fixtures/chapter-list.restricted-synthetic.json', import.meta.url), 'utf8'))
const bySlug = new Map<string, string>(WORLDS.map((w) => [w.code, w.slug]))
const slugs = (x: any): any => (Array.isArray(x) ? x.map(slugs) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, slugs(v)])) : typeof x === 'string' && bySlug.has(x) ? bySlug.get(x) : x)
const fixture = slugs(raw)
const primarySlug = bySlug.get('W01')!, secondarySlug = bySlug.get('W03')!

test('CL-1 (FH07): PRIMARY card lists only PUBLISHED chapters that resolve their own approval, in reading order', () => {
  const a = approveSynthetic(fixture.projection)
  const views = resolveWorldNarratives(a.payload, { allowSynthetic: true, approvals: a.approvals })
  const m = worldStoriesModel(primarySlug, views)
  assert.equal(m.state, 'bound')
  const card = m.state === 'bound' ? m.cards[0]! : null
  assert.deepEqual([card?.id, card?.role], ['nar:synthetic-saga', 'PRIMARY'])
  assert.deepEqual(card?.chapters.map((c) => c.title), raw.expected.W01)
  assert.deepEqual(m.links, [], 'no catalogue or entry link implied by a chapter list (C-6)')
})

test('CL-2 (FH07): the secondary world shows only its resolvable chapter subset; every other world stays empty', () => {
  const a = approveSynthetic(fixture.projection)
  const views = resolveWorldNarratives(a.payload, { allowSynthetic: true, approvals: a.approvals })
  const s = worldStoriesModel(secondarySlug, views)
  assert.deepEqual(s.state === 'bound' && s.cards.map((c) => [c.role, c.chapters.map((x) => x.title)]), [['SECONDARY', raw.expected.W03]])
  for (const w of WORLDS) if (w.slug !== primarySlug && w.slug !== secondarySlug) assert.equal(worldStoriesModel(w.slug, views).state, 'empty', w.slug)
  const shown = WORLDS.flatMap((w) => { const x = worldStoriesModel(w.slug, views); return x.state === 'bound' ? x.cards.flatMap((c) => c.chapters.map((ch) => ch.title)) : [] })
  for (const t of fixture.withheld) assert.ok(!shown.includes(t), `withheld: ${t}`)
})

test('CL-3 (FH07): the same fixture renders nothing without opt-in, without a synthetic register, or presented as real data', () => {
  const a = approveSynthetic(fixture.projection)
  for (const v of resolveWorldNarratives(a.payload, { approvals: a.approvals }).values()) assert.equal(v.kind, 'unavailable')
  for (const v of resolveWorldNarratives(a.payload, { allowSynthetic: true }).values()) assert.equal(v.kind, 'unavailable')
  for (const v of resolveWorldNarratives({ ...a.payload, synthetic: false }, { allowSynthetic: true, approvals: a.approvals }).values()) assert.equal(v.kind, 'unavailable')
  for (const w of WORLDS) assert.equal(worldStoriesModel(w.slug).state, 'empty', 'the build serves no projection at all')
})
