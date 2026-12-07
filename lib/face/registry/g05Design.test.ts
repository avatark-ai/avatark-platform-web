import { test } from 'node:test'
import assert from 'node:assert/strict'
import { WORLDS } from './catalogue.ts'
import { slugForG05Code, G05_WORLD_DESIGN, G05_CODE_CONFLICTS, V3_FEATURED_CODES, V3_FEATURED_SLUGS, V3_FLAGSHIP_SLUG, computeCodeConflicts, g05DesignFor } from './g05Design.ts'
import { FEATURED_WORLDS } from '../content/discovery.ts'

// AVK-FACE-V3-ENG-01 R-1: G05 design register vs the WorldK-ratified catalogue.
test('R-1: G05 covers exactly the fifteen WorldK slugs, once each', () => {
  assert.equal(G05_WORLD_DESIGN.length, 15)
  assert.deepEqual([...G05_WORLD_DESIGN.map((d) => d.slug)].sort(), [...WORLDS.map((w) => w.slug)].sort())
  assert.equal(new Set(G05_WORLD_DESIGN.map((d) => d.g05Code)).size, 15)
  assert.equal(new Set(G05_WORLD_DESIGN.map((d) => d.requirementId)).size, 15)
})

test('R-1: the six G05/WorldK numbering conflicts are detected, and only those', () => {
  assert.deepEqual(
    G05_CODE_CONFLICTS.map((c) => `${c.slug}:${c.worldkCode}->${c.g05Code}`),
    [
      'living-stillness:W04->W07',
      'living-stage:W06->W10',
      'living-forge:W07->W04',
      'living-frontier:W08->W06',
      'living-orchestra:W09->W08',
      'living-oasis:W10->W09',
    ],
  )
})

test('R-1: conflicts are computed from data (a renumbered catalogue changes the result)', () => {
  const shifted = WORLDS.map((w) => (w.slug === 'living-sun' ? { ...w, code: 'W01' as const } : w))
  assert.ok(computeCodeConflicts(shifted).some((c) => c.slug === 'living-sun'))
})

test('R-2: the G05 featured-five register is preserved (historical); live featuring follows OR09; flagship is Living Forest', () => {
  assert.deepEqual(V3_FEATURED_SLUGS, ['living-forest', 'living-vrindavan', 'living-sea', 'living-symphony', 'living-civilization'])
  assert.deepEqual(V3_FEATURED_CODES, ['W01', 'W02', 'W03', 'W05', 'W11'])
  // AVK-FACE-V31-OWNER-REVIEW-01 OR09: owner priorities supersede G05 §1.2 item 5 for prominence.
  assert.deepEqual(FEATURED_WORLDS, ['W01', 'W03', 'W05', 'W04'])
  assert.equal(V3_FLAGSHIP_SLUG, 'living-forest')
  assert.equal(g05DesignFor('living-forest')?.priority, 'P0')
  assert.equal(g05DesignFor('living-engine')?.role, 'scientific-demonstrator')
  assert.equal(g05DesignFor('living-atlantis'), null)
})

test('R-4: G05 document numbers resolve to WorldK slugs (W06 in G05 is Living Frontier)', () => {
  assert.equal(slugForG05Code('W06'), 'living-frontier')
  assert.equal(slugForG05Code('W13'), 'living-engine')
  assert.equal(slugForG05Code('W99'), null)
})

test('R-3: WorldK names are never replaced by G05 names (Living Symphony keeps its ratified name)', () => {
  const symphony = WORLDS.find((w) => w.slug === 'living-symphony')
  assert.equal(symphony?.name, 'Living Symphony')
})
