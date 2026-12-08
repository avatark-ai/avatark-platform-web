import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { WORLDS } from '../registry/catalogue.ts'
import { CONTEXTUAL_PATHWAYS, PRIMARY_NAV } from '../navigation.ts'
import { reconcileAssociationProjection, resolveWorldNarratives, WORLDK_WORLD_SLUG_DIGEST, type WorldNarrativeView } from './worldNarratives.ts'
import { approveSynthetic } from './testing/syntheticApprovals.ts'
import { CATALOGUE_ROOTS, WORLD_NARRATIVE_PROJECTION, worldStoriesModel } from './worldStories.ts'

// AVK-FACE-WORLD-STORIES-01 (FS04–FS11). FC-W2: a world's Stories surface is world-scoped, never a global fallback.
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')
const SLUGS = WORLDS.map((w) => w.slug)
// The synthetic fixture names worlds by catalogue CODE; hydrate codes to slugs from the catalogue and add the
// empty worlds, so the fixture never becomes a second world list (catalogue.test.ts R-1).
const CODE_TO_SLUG = new Map<string, string>(WORLDS.map((w) => [w.code, w.slug]))
const hydrate = (x: unknown): unknown =>
  Array.isArray(x) ? x.map(hydrate)
    : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, hydrate(v)]))
      : typeof x === 'string' && CODE_TO_SLUG.has(x) ? CODE_TO_SLUG.get(x) : x
const demo = (() => {
  const raw = hydrate(JSON.parse(read('lib/face/v3/fixtures/world-stories.synthetic-demo.json'))) as {
    projection: { worlds: { world: string }[] }
    associations: { worldSlugs?: string[]; worlds: { world: string }[] }
  }
  const byWorld = <T extends { world: string }>(list: T[], empty: (s: string) => T) => SLUGS.map((s) => list.find((w) => w.world === s) ?? empty(s))
  raw.projection.worlds = byWorld(raw.projection.worlds, (world) => ({ world, narratives: [], collections: [] }))
  raw.associations.worldSlugs = [...SLUGS]
  raw.associations.worlds = byWorld(raw.associations.worlds, (world) => ({ world, primaryNarrativeRefs: [], secondary: [], storiesResolutionToday: 'EMPTY', watchResolutionToday: 'NONE' }))
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return raw as any
})()
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x))
const demoViews = (projection: unknown = demo.projection) => {
  const associations = reconcileAssociationProjection(demo.associations)
  const a = approveSynthetic(projection)
  return resolveWorldNarratives(a.payload, { allowSynthetic: true, associations, approvals: a.approvals })
}
const ids = (m: ReadonlyMap<string, WorldNarrativeView>, slug: string) => {
  const v = m.get(slug)
  return v?.kind === 'bound' ? v.narratives.map((n) => n.id) : []
}

test('WS-1 (FS04/FS06): with no projection wired, all 15 worlds show an honest world-specific empty state and no link', () => {
  assert.equal(WORLD_NARRATIVE_PROJECTION, null, 'no WorldK projection is adopted in this build (OD-V31A-04)')
  for (const w of WORLDS) {
    const m = worldStoriesModel(w.slug)
    assert.equal(m.state, 'empty', w.slug)
    assert.deepEqual(m.links, [])
    assert.ok(m.state === 'empty' && m.body.includes(w.name), 'names this world')
    assert.ok(m.state === 'empty' && !/\bWatch\b/.test(m.body), 'R-F3: never implies the global Watch listing holds the world\'s stories')
    // FP03: states development and availability; promises no release date or timing.
    assert.ok(m.state === 'empty' && /in development/.test(m.body) && /not yet available/.test(m.body), 'development + availability')
    assert.ok(m.state === 'empty' && !/\b(will|soon|shortly|coming|launch|release|20\d\d|january|february|march|april|may|june|july|august|september|october|november|december|spring|summer|autumn|winter)\b/i.test(m.body), 'no date or promise')
  }
  assert.throws(() => worldStoriesModel('living-nowhere'))
})

test('WS-2 (FS04 source guard): world detail Stories has no unscoped /watch link or any catalogue-root href', () => {
  const page = read('app/(consumer)/worlds/[slug]/page.tsx')
  assert.ok(!/href=["'{`]*\/watch/.test(page), 'FC-W2: no /watch href on the world page')
  assert.ok(!page.includes('Go to Watch'))
  assert.ok(page.includes('<WorldStoriesPanel model={worldStoriesModel(world.slug)} />'), 'Stories tab renders the world-scoped model')
  const panel = read('components/face/v3/WorldStoriesPanel.tsx')
  for (const r of CATALOGUE_ROOTS) assert.ok(!panel.includes(`href="${r}"`) && !panel.includes(`href={'${r}'}`), `panel never hardcodes ${r}`)
  assert.ok(!/href="\//.test(panel), 'the panel has no literal internal href at all; only model-honoured actions')
})

test('WS-3 (FS05): global Watch discovery remains a separate destination', () => {
  // OR08 (owner approved): Watch is now a PRIMARY destination (was a contextual pathway).
  assert.ok(PRIMARY_NAV.some((n) => n.id === 'watch' && n.label === 'Watch' && n.href === '/watch'))
  assert.ok(!CONTEXTUAL_PATHWAYS.some((n: { href: string }) => n.href === '/watch'), 'not duplicated')
  assert.ok(existsSync(join(root, 'app/(consumer)/watch/page.tsx')))
  assert.ok(read('lib/release/consumerRoutes.ts').includes("'/watch'"))
})

test('WS-4 (FS09): synthetic projections never render without the explicit opt-in, and no page passes it', () => {
  for (const v of resolveWorldNarratives(demo.projection).values()) assert.equal(v.kind, 'unavailable')
  for (const v of resolveWorldNarratives({ ...demo.projection, synthetic: 'true' }, { allowSynthetic: true }).values()) assert.equal(v.kind, 'unavailable')
  for (const f of ['app/(consumer)/worlds/[slug]/page.tsx', 'components/face/v3/WorldStoriesPanel.tsx', 'lib/face/v3/worldStories.ts']) {
    assert.ok(!read(f).includes('allowSynthetic'), `${f} never opts in to synthetic data`)
    assert.ok(!/fixtures\//.test(read(f)), `${f} never loads a fixture`)
  }
  // IN_REVIEW / DRAFT records are never shown, even with the opt-in (synthetic Kodama, Andean traditions).
  const m = demoViews()
  assert.ok(!ids(m, 'living-forest').includes('nar:kodama'))
  assert.ok(!ids(m, 'living-stillness').includes('nar:andean-traditions'))
})

test('WS-5 (FS08): synthetic demonstration — Ramayana, Setu, Adiyogi and international collections resolve per world', () => {
  const m = demoViews()
  const forest = m.get('living-forest')
  assert.equal(forest?.kind, 'bound')
  assert.deepEqual(ids(m, 'living-forest'), ['nar:ramayana', 'nar:journey-to-the-west', 'nar:grimm'])
  assert.deepEqual(forest?.kind === 'bound' && forest.flagshipCollection?.narrativeIds, ['nar:ramayana', 'nar:journey-to-the-west', 'nar:grimm'])
  // Setu: the Ramayana chapter set shown in Living Sea as a SECONDARY card, published chapters only, in order.
  const sea = m.get('living-sea')
  assert.equal(sea?.kind, 'bound')
  assert.equal(sea?.kind === 'bound' && sea.flagshipCollection?.id, 'col:setu')
  const setu = sea?.kind === 'bound' ? sea.narratives[0] : undefined
  assert.equal(setu?.role, 'SECONDARY')
  assert.deepEqual(setu?.chapters.map((c) => c.id), ['chp:ramayana/shore', 'chp:ramayana/crossing'])
  // Living Civilization's only Ramayana chapter is unreviewed: no card, honest empty state.
  assert.equal(m.get('living-civilization')?.kind, 'unavailable')
  // Adiyogi is SACRED with community review in progress: hidden even in its own world.
  assert.equal(m.get('living-stillness')?.kind, 'unavailable')
  const reviewed = clone(demo.projection)
  reviewed.worlds.find((w: { world: string }) => w.world === 'living-stillness').narratives[0].provenance.communityReview = 'COMPLETE'
  assert.deepEqual(ids(demoViews(reviewed), 'living-stillness'), ['nar:adiyogi'])
  // FS07: four independent dimensions; a cleared, released record pointing at /watch still has NO action.
  const grimm = forest?.kind === 'bound' ? forest.narratives.find((n) => n.id === 'nar:grimm') : undefined
  assert.deepEqual(grimm?.states, { editorial: 'PUBLISHED', media: 'QUALIFIED', runtime: 'INACTIVE', release: 'RELEASED' })
  assert.equal(grimm?.actionHref, null)
  const rama = forest?.kind === 'bound' ? forest.narratives.find((n) => n.id === 'nar:ramayana') : undefined
  assert.deepEqual(rama?.states, { editorial: 'PUBLISHED', media: 'IN_PRODUCTION', runtime: 'INACTIVE', release: 'NOT_RELEASED' })
  // The page model shows the dimensions as separate labels and no links.
  const model = worldStoriesModel('living-forest', m)
  assert.equal(model.state, 'bound')
  assert.deepEqual(model.links, [])
  assert.deepEqual(model.state === 'bound' && model.cards[0].dimensions.map((d) => d.key), ['editorial', 'media', 'runtime', 'release'])
  assert.ok(model.state === 'bound' && model.cards.every((c) => c.actionHref === null))
})

test('WS-6 (FS10/FS11): no cross-world leakage across all 15 worlds; Forest never shows Adiyogi; Stillness inherits nothing', () => {
  const reviewed = clone(demo.projection)
  reviewed.worlds.find((w: { world: string }) => w.world === 'living-stillness').narratives[0].provenance.communityReview = 'COMPLETE'
  for (const proj of [demo.projection, reviewed]) {
    const m = demoViews(proj)
    const assoc = reconcileAssociationProjection(demo.associations)
    assert.ok(assoc.ok)
    for (const slug of SLUGS) {
      const a = assoc.ok ? assoc.worlds.get(slug) : undefined
      const allowed = new Set([...(a?.primary ?? []), ...(a?.secondary.map((s) => s.narrativeRef) ?? [])])
      for (const id of ids(m, slug)) assert.ok(allowed.has(id), `${slug} shows ${id} without a WorldK association`)
    }
    assert.ok(!ids(m, 'living-forest').includes('nar:adiyogi'))
    for (const id of ids(m, 'living-stillness')) assert.equal(id, 'nar:adiyogi')
  }
  // Moving Adiyogi under Living Forest in the projection (the FC-W2 class) is rejected as a whole.
  const leak = clone(demo.projection)
  const stillness = leak.worlds.find((w: { world: string }) => w.world === 'living-stillness')
  const adi = stillness.narratives.shift()
  adi.primaryWorld = 'living-forest'
  adi.provenance.communityReview = 'COMPLETE'
  leak.worlds.find((w: { world: string }) => w.world === 'living-forest').narratives.push(adi)
  for (const v of demoViews(leak).values()) assert.equal(v.kind, 'unavailable')
  // A secondary claim WorldK does not make (Ramayana chapters in Living Forge) is rejected as a whole.
  const forge = clone(demo.projection)
  forge.worlds.find((w: { world: string }) => w.world === 'living-forest').narratives[0].secondaryWorlds.push('living-forge')
  forge.worlds.find((w: { world: string }) => w.world === 'living-forge').secondary = [{ narrativeId: 'nar:ramayana', scope: 'NARRATIVE' }]
  for (const v of demoViews(forge).values()) assert.equal(v.kind, 'unavailable')
})

test('WS-7 (FS03): WorldK world digest pin equals the 15 Face slugs; association projection rules', () => {
  assert.equal(createHash('sha256').update(SLUGS.join('\n') + '\n').digest('hex'), WORLDK_WORLD_SLUG_DIGEST)
  const ok = reconcileAssociationProjection(demo.associations)
  assert.ok(ok.ok && ok.renderable === false && ok.editorialCap === 'IN_REVIEW')
  type AssocWorld = { world: string; primaryNarrativeRefs: string[]; secondary: { narrativeRef: string; scope: string; chapterRefs: string[] | null }[]; watchResolutionToday: string }
  type Assoc = { lane: string; worldRegistrySha256: string; worldSlugs: string[]; worlds: AssocWorld[] }
  const mutate = (f: (a: Assoc) => void) => { const a = clone(demo.associations); f(a); return reconcileAssociationProjection(a) }
  const cases: [string, (a: Assoc) => void][] = [
    ['WORLD_DIGEST_MISMATCH', (a) => { a.worldRegistrySha256 = 'f'.repeat(64) }],
    ['WORLD_SLUGS_MISMATCH', (a) => { a.worldSlugs = [...a.worldSlugs].reverse() }],
    ['NARRATIVE_PRIMARY_IN_TWO_WORLDS', (a) => { a.worlds[1].primaryNarrativeRefs.push('nar:adiyogi') }],
    ['FOREIGN_OR_MALFORMED_CHAPTER', (a) => { a.worlds.find((w) => w.world === 'living-sea')!.secondary[0].chapterRefs!.push('chp:adiyogi/one') }],
    ['RESOLUTION_BEFORE_PUBLICATION', (a) => { a.worlds[0].watchResolutionToday = '/watch' }],
    ['SECONDARY_WITHOUT_PRIMARY', (a) => { a.worlds.find((w) => w.world === 'living-way')!.secondary.push({ narrativeRef: 'nar:unknown', scope: 'NARRATIVE', chapterRefs: null }) }],
    ['WORLD_COUNT', (a) => { a.worlds.pop() }],
    ['WRONG_LANE', (a) => { a.lane = 'streamk' }],
  ]
  for (const [reason, f] of cases) assert.deepEqual(mutate(f), { ok: false, reason }, reason)
  // A rejected association projection makes the card projection unavailable everywhere.
  const bad = mutate((a) => { a.worldRegistrySha256 = 'f'.repeat(64) })
  for (const v of resolveWorldNarratives(demo.projection, { allowSynthetic: true, associations: bad }).values()) assert.equal(v.kind, 'unavailable')
})

// FS10/FS11 against the ACTUAL WorldK GS51 Face projection (IN_REVIEW candidate, 359 records) when it is present on
// this host. Its path comes from WORLDK_GS51_FACE_CONTRACT (the WorldK lane's report directory); it is never
// vendored into Face (R-F5).
const GS51 = process.env.WORLDK_GS51_FACE_CONTRACT ?? ''
test('WS-8 (FS03/FS10/FS11): actual WorldK GS51 projection reconciles, is never renderable, and keeps Adiyogi out of Forest', { skip: !(GS51 && existsSync(GS51)) && 'WORLDK_GS51_FACE_CONTRACT not set' }, () => {
  const r = reconcileAssociationProjection(JSON.parse(readFileSync(GS51, 'utf8')))
  assert.ok(r.ok, JSON.stringify(r))
  assert.equal(r.ok && r.renderable, false)
  assert.equal(r.ok && r.editorialCap, 'IN_REVIEW')
  const w = r.ok ? r.worlds : new Map()
  assert.equal(w.size, 15)
  assert.ok(!w.get('living-forest').primary.includes('nar:adiyogi'))
  assert.ok(!w.get('living-forest').secondary.some((s: { narrativeRef: string }) => s.narrativeRef === 'nar:adiyogi'))
  const holders = [...w.values()].filter((a) => a.primary.includes('nar:adiyogi') || a.secondary.some((s: { narrativeRef: string }) => s.narrativeRef === 'nar:adiyogi')).map((a) => a.world)
  assert.deepEqual(holders, ['living-stillness'])
  // Nothing renders: the real model for every world is the empty state.
  for (const slug of SLUGS) assert.equal(worldStoriesModel(slug).state, 'empty')
})
