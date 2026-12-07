// AVK-FACE-V3-FINAL-02A: owner-approved consumer convergence copy and structure (OA-2..OA-5), pinned verbatim.
import test from 'node:test'
import assert from 'node:assert/strict'
import { ECOSYSTEM_COPY, V3_COPY, V3_PATHWAYS, V3_PILLARS, WORLD_TAXONOMY } from './copy.ts'
import { PATHWAY_HREFS } from './homeStructure.ts'
import { WORLDS } from '../registry/catalogue.ts'

test('F2A-C1: approved homepage copy, verbatim (OA-2)', () => {
  assert.equal(V3_COPY['CPY-BRAND-01'], 'AvatarK — The Architecture of Adaptive Becoming')
  assert.equal(V3_COPY['CPY-HERO-02'], 'The world is not finished. Neither are we.')
  assert.equal(V3_COPY['CPY-HERO-03'], 'Explore worlds that remember. Understand the intelligence of nature. Discover new possibilities for human becoming.')
  assert.equal(V3_COPY['CPY-W01-HEADLINE'], 'The forest calls. The forest remembers. The forest changes.')
  assert.equal(V3_COPY['CPY-W01-01'], 'Follow the journey of Rama, Sita and Lakshmana through ancient forests, living rivers and landscapes shaped by time.')
  assert.equal(V3_COPY['CPY-HERO-04'], 'Discover Living Forest')
  assert.equal(V3_COPY['CPY-W01-THRESHOLD'], 'Explore the story and landscape. World entry is not open to visitors yet.')
})

test('F2A-C2: no consumer copy offers to "Enter" a world while entry is unauthorised', () => {
  for (const [k, v] of Object.entries(V3_COPY)) assert.doesNotMatch(v, /^Enter\b/, k)
})

test('F2A-C3: Symphony, Orchestra and Stage are distinct and keyed by real WorldK slugs (OA-3)', () => {
  const slugs = new Set(WORLDS.map((w) => w.slug))
  assert.deepEqual(Object.keys(WORLD_TAXONOMY).sort(), ['living-orchestra', 'living-stage', 'living-symphony'])
  for (const s of Object.keys(WORLD_TAXONOMY)) assert.ok(slugs.has(s), s)
  assert.equal(WORLD_TAXONOMY['living-symphony'], 'Human life, relationships, memory and renewal.')
  assert.equal(WORLD_TAXONOMY['living-orchestra'], 'Discover, learn, compose and participate in music.')
  assert.equal(WORLD_TAXONOMY['living-stage'], 'Experience the art of performance.')
  assert.equal(new Set(Object.values(WORLD_TAXONOMY)).size, 3)
})

test('F2A-C4: four pillars with consumer names; Continuum under DT4C; WorldK is cross-pillar, not a fifth pillar (OA-4, OA-5)', () => {
  assert.deepEqual(V3_PILLARS.map((p) => [p.code, p.name]), [
    ['DT4H', 'Human Becoming'], ['DT4I', 'Scientific Intelligence'], ['DT4M', 'Media & Experiences'], ['DT4C', 'Collective Becoming'],
  ])
  assert.deepEqual(V3_PILLARS.map((p) => p.platforms), [['SETPOINT'], ['AtlasK', 'Navigator', 'StateK'], ['StudioK', 'CinemaK', 'StreamK'], ['ArenaK', 'Continuum']])
  assert.ok(!V3_PILLARS.some((p) => p.platforms.includes('WorldK')))
  assert.equal(ECOSYSTEM_COPY.headline, 'One architecture. Four pillars.')
  assert.equal(ECOSYSTEM_COPY.supporting, 'AvatarK brings together human intelligence, scientific understanding, creative expression and collective participation.')
  assert.equal(ECOSYSTEM_COPY.worldkHeadline, 'Where the four pillars converge.')
  assert.equal(ECOSYSTEM_COPY.worldkBody, 'Persistent Living Worlds that connect understanding, creation and experience.')
})

test('F2A-C5: every pathway links to a same-origin Face destination', () => {
  assert.deepEqual(Object.keys(PATHWAY_HREFS).sort(), V3_PATHWAYS.map((p) => p.label).sort())
  // OWNER-REVIEW-01 OR17: Create -> Watch, Participate -> Play (no pathway loops back to the Ecosystem page).
  for (const h of Object.values(PATHWAY_HREFS)) assert.match(h, /^\/(worlds|ideas|watch|play)$/)
})

test('OR17: every pillar and WorldK has one same-origin pathway to an existing Face destination', async () => {
  const { PILLAR_PATHWAYS } = await import('./homeStructure.ts')
  const { CONSUMER_URLS } = await import('../../release/consumerRoutes.ts')
  assert.deepEqual(Object.keys(PILLAR_PATHWAYS).sort(), [...V3_PILLARS.map((p) => p.code), 'WorldK'].sort())
  for (const { href } of Object.values(PILLAR_PATHWAYS)) {
    assert.match(href, /^\/[a-z-]+$/)
    assert.ok((CONSUMER_URLS as readonly string[]).includes(href), href)
  }
})

test('F2A-W1: Symphony, Orchestra and Stage summaries resolve by slug and stay distinct; other worlds unchanged (OA-3)', async () => {
  const { worldSummary } = await import('../content/worldCopy.ts')
  const { worldBySlug } = await import('../registry/catalogue.ts')
  const sum = (slug: string) => worldSummary(worldBySlug(slug)!.code)
  assert.equal(sum('living-symphony'), 'Human life, relationships, memory and renewal.')
  assert.equal(sum('living-orchestra'), 'Discover, learn, compose and participate in music.')
  assert.equal(sum('living-stage'), 'Experience the art of performance.')
  assert.match(sum('living-forest') ?? '', /forested river valley/)
  for (const s of ['living-vrindavan', 'living-sea', 'living-civilization', 'living-engine', 'living-sun']) assert.equal(sum(s), null, s)
})

test('F2A-W2: fifteen stable Mapping-A slugs, featured order and flagship preserved (H09/H10)', async () => {
  const { FEATURED_WORLDS, FLAGSHIP_WORLD } = await import('../content/discovery.ts')
  const { worldByCode } = await import('../registry/catalogue.ts')
  assert.deepEqual(WORLDS.map((w) => [w.code, w.slug]), [
    ['W01', 'living-forest'], ['W02', 'living-vrindavan'], ['W03', 'living-sea'], ['W04', 'living-stillness'], ['W05', 'living-symphony'],
    ['W06', 'living-stage'], ['W07', 'living-forge'], ['W08', 'living-frontier'], ['W09', 'living-orchestra'], ['W10', 'living-oasis'],
    ['W11', 'living-civilization'], ['W12', 'living-kinship'], ['W13', 'living-engine'], ['W14', 'living-way'], ['W15', 'living-sun'],
  ])
  // OR09 (owner approved 2026-12-07): featured order Forest, Sea, Symphony, Stillness.
  assert.deepEqual(FEATURED_WORLDS.map((c) => worldByCode(c)!.slug), ['living-forest', 'living-sea', 'living-symphony', 'living-stillness'])
  assert.equal(worldByCode(FLAGSHIP_WORLD)!.slug, 'living-forest')
})
