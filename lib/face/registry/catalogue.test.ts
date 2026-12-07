import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join, relative } from 'node:path'
import { createHash } from 'node:crypto'
import { CATALOGUE_PROVENANCE, WORLDS, worldByCode, worldBySlug } from './catalogue.ts'
import { WORLDK_PUBLIC_DESTINATIONS, resolveAvailability } from './availability.ts'
import { FEATURED_WORLDS, INTEREST_TAGS, INTERESTS, SPOTLIGHT_WORLD, relatedWorlds } from '../content/discovery.ts'
import { APPROVED_WORLD_COPY, worldSummary } from '../content/worldCopy.ts'
import { APPROVED_COPY_SHA256 } from '../../content/institutionalCopy.ts'

// AVK-FACE-V2-C02-2: world registry provenance + availability governance (C01-H R-1, R-2).
const root = process.cwd()
const sha = (b: string | Buffer) => createHash('sha256').update(b).digest('hex')
const RATIFIED_COMMIT = '6364998702b5e38c39d7d7253f53394d85f6cc52'
const FIXTURE_SHA = '37e1ec5de55c3bfa340d5f6774637452a034f4866c402d299fbc515d94a42931'

test('R-1 provenance: snapshot is pinned to the ratified WorldK commit and fixture sha256', () => {
  assert.equal(CATALOGUE_PROVENANCE.repo, 'avatark-ai/worldk-web')
  assert.equal(CATALOGUE_PROVENANCE.commit, RATIFIED_COMMIT)
  assert.equal(CATALOGUE_PROVENANCE.ratifiedBy, 'WORLDK-CC-03')
  assert.equal(CATALOGUE_PROVENANCE.files['lib/worldk/portal/registry.fixture.json'], FIXTURE_SHA)
  const vendored = readFileSync(join(root, 'lib/face/registry/vendor/worldk-registry.fixture.json'))
  assert.equal(sha(vendored), FIXTURE_SHA, 'vendored fixture is byte-identical to WorldK')
})

test('R-1 identity: exactly W01..W15, unique slugs, names/slugs equal the ratified WorldK fixture', () => {
  const fixture = JSON.parse(readFileSync(join(root, 'lib/face/registry/vendor/worldk-registry.fixture.json'), 'utf8'))
  assert.equal(WORLDS.length, 15)
  assert.deepEqual(WORLDS.map((w) => w.code), Array.from({ length: 15 }, (_, i) => `W${String(i + 1).padStart(2, '0')}`))
  assert.equal(new Set(WORLDS.map((w) => w.slug)).size, 15)
  assert.deepEqual(
    WORLDS.map((w) => ({ code: w.code, slug: w.slug, name: w.name })),
    fixture.worlds.map((w: { code: string; slug: string; name: string }) => ({ code: w.code, slug: w.slug, name: w.name })),
  )
  for (const w of WORLDS) assert.equal(w.id, w.slug)
})

test('R-1 WorldK classifications are preserved verbatim (W01, W03 PREVIEW; others COMING_SOON; only W01 has a Platform identity)', () => {
  const preview = WORLDS.filter((w) => w.publication === 'PREVIEW').map((w) => w.code)
  assert.deepEqual(preview, ['W01', 'W03'])
  assert.ok(WORLDS.filter((w) => !['W01', 'W03'].includes(w.code)).every((w) => w.publication === 'COMING_SOON'))
  assert.deepEqual(WORLDS.filter((w) => w.platformWorldId).map((w) => [w.code, w.platformWorldId]), [['W01', 'living-forest']])
  assert.deepEqual(WORLDS.filter((w) => w.identitySource === 'GEMINI_G02_OWNER_RATIFIED').map((w) => w.code), ['W14', 'W15'])
})

test('R-1 lookups are exact: unknown, case-variant or padded slugs return null (no W01 fallback)', () => {
  assert.equal(worldBySlug('living-forest')?.code, 'W01')
  for (const bad of ['', 'Living-Forest', 'living-forest/', ' living-forest', 'W01', 'unknown', '__proto__', 'constructor']) {
    assert.equal(worldBySlug(bad), null, JSON.stringify(bad))
  }
  assert.equal(worldByCode('W11')?.slug, 'living-civilization')
  assert.equal(worldByCode('W16'), null)
})

test('R-1 no competing hand-maintained world list exists in Face source', () => {
  // Any file outside lib/face/registry that spells out several world slugs is a second registry.
  const slugs = WORLDS.map((w) => w.slug)
  const offenders: string[] = []
  const walk = (d: string) => {
    if (!existsSync(d)) return
    for (const n of readdirSync(d)) {
      const p = join(d, n)
      if (statSync(p).isDirectory()) walk(p)
      else if (/\.(tsx?|json)$/.test(n) && !n.endsWith('.test.ts') && !p.includes(join('lib', 'face', 'registry'))) {
        const src = readFileSync(p, 'utf8')
        const hits = slugs.filter((s) => src.includes(`'${s}'`) || src.includes(`"${s}"`))
        if (hits.length >= 3) offenders.push(`${relative(root, p)} (${hits.length})`)
      }
    }
  }
  for (const d of ['app/(consumer)', 'components/face', 'lib/face']) walk(join(root, d))
  assert.deepEqual(offenders, [])
})

test('R-2 availability: with no approved public WorldK destination, no world is launchable', () => {
  assert.deepEqual(Object.keys(WORLDK_PUBLIC_DESTINATIONS), [])
  for (const w of WORLDS) {
    const a = resolveAvailability(w)
    assert.equal(a.launchable, false, w.code)
    assert.equal(a.enterHref, null, w.code)
    assert.equal(a.worldkPublication, w.publication)
  }
  // AVK-FACE-V3-ENG-01: G05 CPY-BADGE-01 labels; the tone (and so launchability) is unchanged.
  assert.equal(resolveAvailability(worldByCode('W01')!).label, 'Protected Preview')
  assert.equal(resolveAvailability(worldByCode('W01')!).tone, 'development')
  assert.equal(resolveAvailability(worldByCode('W03')!).label, 'Protected Preview')
  assert.equal(resolveAvailability(worldByCode('W05')!).label, 'Planned Content')
  for (const w of WORLDS) assert.notEqual(resolveAvailability(w).label, 'Public Discovery', w.code)
})

test('R-2 availability truth table (publication x approved destination)', () => {
  const dest = { 'x': { enter: 'https://worlds.example.org/worlds/x/enter' } }
  const r = (publication: 'AVAILABLE' | 'PREVIEW' | 'COMING_SOON', d = {}) => resolveAvailability({ slug: 'x', publication }, d)
  assert.deepEqual([r('AVAILABLE', dest).tone, r('AVAILABLE', dest).launchable, r('AVAILABLE', dest).enterHref], ['open', true, dest.x.enter])
  assert.deepEqual([r('PREVIEW', dest).tone, r('PREVIEW', dest).launchable], ['preview', true])
  assert.deepEqual([r('COMING_SOON', dest).tone, r('COMING_SOON', dest).launchable, r('COMING_SOON', dest).enterHref], ['planned', false, null])
  assert.deepEqual([r('AVAILABLE').tone, r('AVAILABLE').launchable], ['development', false])
  assert.deepEqual([r('PREVIEW').tone, r('PREVIEW').launchable], ['development', false])
  // Unsafe destinations never make a world launchable.
  for (const enter of ['http://worlds.example.org/x', 'javascript:alert(1)', 'https://u:p@worlds.example.org/', '/worlds/x', 'https://worlds.example.org/#frag']) {
    assert.equal(resolveAvailability({ slug: 'x', publication: 'AVAILABLE' }, { x: { enter } }).launchable, false, enter)
  }
  // Prototype keys cannot masquerade as a destination.
  assert.equal(resolveAvailability({ slug: 'constructor', publication: 'AVAILABLE' }).launchable, false)
})

// OR09 (owner approved 2026-12-07) supersedes the G05 featured five: Forest, Sea, Symphony, Stillness (WorldK W04).
test('discovery layer references only catalogue codes; OR09 featured four + W11 spotlight', () => {
  assert.deepEqual([...FEATURED_WORLDS], ['W01', 'W03', 'W05', 'W04'])
  assert.equal(SPOTLIGHT_WORLD, 'W11')
  assert.deepEqual(Object.keys(INTEREST_TAGS).sort(), WORLDS.map((w) => w.code).sort())
  const ids = new Set(INTERESTS.map((i) => i.id))
  for (const tags of Object.values(INTEREST_TAGS)) for (const t of tags) assert.ok(ids.has(t), t)
  const rel = relatedWorlds('W01', WORLDS.map((w) => w.code))
  assert.equal(rel.length, 4)
  assert.ok(!rel.includes('W01'))
})

test('OD-05: descriptive world copy exists only where an owner-approved, sha-pinned V1-I id exists', () => {
  assert.deepEqual(Object.keys(APPROVED_WORLD_COPY), ['W01'])
  for (const c of Object.values(APPROVED_WORLD_COPY)) {
    assert.ok(APPROVED_COPY_SHA256[c!.summaryId])
    if (c!.descriptionId) assert.ok(APPROVED_COPY_SHA256[c!.descriptionId])
  }
  assert.equal(worldSummary('W01'), 'A forested river valley, being built as the first Persistent Living World.')
  // AVK-FACE-V3-FINAL-02A (owner OA-3): exactly three further worlds carry the owner-approved taxonomy line, verbatim.
  const OA3: Record<string, string> = {
    'living-symphony': 'Human life, relationships, memory and renewal.',
    'living-orchestra': 'Discover, learn, compose and participate in music.',
    'living-stage': 'Experience the art of performance.',
  }
  for (const w of WORLDS.filter((x) => x.code !== 'W01')) assert.equal(worldSummary(w.code), OA3[w.slug] ?? null, w.code)
})
