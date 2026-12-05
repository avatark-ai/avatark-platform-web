// AVK-FACE-V3-FINAL-03 K20 (owner CD-XLINK): outbound destination contracts qualified WITHOUT activating any live
// destination. Each contract is shown to (a) accept exactly a well-formed, explicitly allowlisted URL and refuse
// everything else, and (b) be inactive in this build because its allowlist is empty.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { WORLDK_PUBLIC_DESTINATIONS, resolveAvailability } from '../registry/availability.ts'
import { WORLDS } from '../registry/catalogue.ts'
import { FACE_CATALOG_REFERENCE_LINKS, FACE_WATCH_PUBLIC_DESTINATIONS, allowedDestination } from './watchSources.ts'
import { CINEMAK_V3_GOVERNED_DESTINATIONS } from './cinemakGovernance.ts'
import { WATCH_CATALOGUE } from './snapshot.ts'

type Doc = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
const vendor = (f: string): Doc => JSON.parse(readFileSync(join(process.cwd(), 'lib/face/catalog/vendor', f), 'utf8'))

test('DC-1 WorldK entry contract: inactive (no public destination); accepts only an allowlisted credential-free https URL', () => {
  assert.deepEqual(Object.keys(WORLDK_PUBLIC_DESTINATIONS), [])
  for (const w of WORLDS) { const a = resolveAvailability(w); assert.equal(a.launchable, false, w.slug); assert.equal(a.enterHref, null, w.slug) }
  const forest = WORLDS.find((w) => w.slug === 'living-forest')!
  const ok = resolveAvailability(forest, { 'living-forest': { enter: 'https://worlds.example.test/living-forest' } })
  assert.equal(ok.launchable, true); assert.equal(ok.enterHref, 'https://worlds.example.test/living-forest')
  for (const bad of ['http://worlds.example.test/x', 'https://u:p@worlds.example.test/x', 'https://worlds.example.test/x#f', 'javascript:alert(1)', 'not a url']) {
    assert.equal(resolveAvailability(forest, { 'living-forest': { enter: bad } }).launchable, false, bad)
  }
  assert.equal(resolveAvailability(forest, { 'living-sea': { enter: 'https://worlds.example.test/sea' } }).launchable, false) // another world's entry never applies
})

test('DC-2 CinemaK detail and StreamK listing contracts: inactive (allowlists empty); a governed URL activates only when allowlisted exactly', () => {
  assert.deepEqual(Object.keys(FACE_WATCH_PUBLIC_DESTINATIONS), []); assert.deepEqual(Object.keys(FACE_CATALOG_REFERENCE_LINKS), [])
  for (const c of WATCH_CATALOGUE.cards) { assert.equal(c.destination, null, c.key); assert.deepEqual(c.links, { cinemakDetail: null, streamkListing: null }, c.key) }
  for (const g of CINEMAK_V3_GOVERNED_DESTINATIONS) {
    assert.equal(allowedDestination(g.url), null, g.url) // this build
    assert.equal(allowedDestination(g.url, { [g.url]: true }), g.url) // contract shape
    assert.equal(allowedDestination(g.url + '/', { [g.url]: true }), null) // exact match only
    assert.equal(allowedDestination(g.url.replace('https:', 'http:'), { [g.url.replace('https:', 'http:')]: true }), null)
  }
  assert.equal(allowedDestination('https://x.vercel.app/films/a', { 'https://x.vercel.app/films/a': true }), null) // Preview hosts never
})

test('DC-3 StreamK playback: no verified playback anywhere, so no card is watchable and no playback URL exists', () => {
  assert.ok(WATCH_CATALOGUE.cards.every((c) => c.status !== 'WATCHABLE'))
  for (const e of vendor('streamk-watch-catalogue.v1.json').entries) assert.equal(e.destinations.streamk, null, e.programId)
  for (const r of vendor('cinemak-catalogue.v1.json').records) assert.equal(r.destinations.streamkPlayback.url, null, r.ref)
})

test('DC-4 Living Forest and Living Symphony: no destination of any kind exists in the sources, and Face invents none', () => {
  const ck = vendor('cinemak-catalogue.v1.json')
  const lf = ck.records.filter((r: Doc) => r.world?.worldId === 'living-forest')
  assert.equal(lf.length, 6)
  for (const r of lf) for (const k of ['cinemakDetail', 'streamkListing', 'streamkPlayback', 'worldkDiscovery']) { assert.equal(r.destinations[k].url, null); assert.ok(r.destinations[k].blockedBy.length > 0) }
  assert.equal(ck.records.filter((r: Doc) => r.world?.worldId === 'living-symphony').length, 0)
  const all = JSON.stringify(WATCH_CATALOGUE)
  assert.doesNotMatch(all, /living-forest|living-symphony|lf-film/i)
})
