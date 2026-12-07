import { test } from 'node:test'
import assert from 'node:assert/strict'
import { WORLD_VIEWS, directoryHref, filterWorlds, parseDirectoryQuery, resultCountText } from './view.ts'

// AVK-FACE-V2-C02-4: S-1 directory search & filter behaviour (shared by server render and client island).
const codes = (q: Parameters<typeof filterWorlds>[1]) => filterWorlds(WORLD_VIEWS, q).map((v) => v.code)
const Q = (q = '', interest: string | null = null, tier: 'all' | 'featured' = 'all') => ({ q, interest: interest as never, tier })

test('S-1: empty query returns all 15 in catalogue order', () => {
  assert.equal(codes(Q()).length, 15)
  assert.equal(resultCountText(15, 15), 'Showing all 15 Living Worlds')
})

test('S-1: name, code (W05 / w5), slug words and interest labels all match; terms are ANDed', () => {
  assert.deepEqual(codes(Q('symphony')), ['W05'])
  assert.deepEqual(codes(Q('W05')), ['W05'])
  assert.deepEqual(codes(Q('w5')), ['W05'])
  assert.deepEqual(codes(Q('living civilization')), ['W11'])
  assert.ok(codes(Q('music')).includes('W09'))
  assert.deepEqual(codes(Q('forest river')), ['W01'], 'approved summary text is searchable')
  assert.deepEqual(codes(Q('zzzz')), [])
  assert.equal(resultCountText(0, 15), 'No worlds match these filters.')
})

test('S-1: featured tier and interest filters combine', () => {
  // OR09 (owner approved 2026-12-07): featured = Forest, Sea, Symphony, Stillness (listed in catalogue order).
  assert.deepEqual(codes(Q('', null, 'featured')), ['W01', 'W03', 'W04', 'W05'])
  assert.deepEqual(codes(Q('', 'music', 'featured')), ['W05'])
  const science = codes(Q('', 'science'))
  assert.ok(science.includes('W11') && science.includes('W13') && !science.includes('W01'))
})

test('untrusted query params are bounded and unknown values dropped', () => {
  const long = 'a'.repeat(500)
  assert.equal(parseDirectoryQuery({ q: long }).q.length, 64)
  assert.equal(parseDirectoryQuery({ q: ' <img src=x onerror=alert(1)>\u0000\n ' }).q, '<img src=x onerror=alert(1)>')
  assert.equal(parseDirectoryQuery({ interest: 'evil' }).interest, null)
  assert.equal(parseDirectoryQuery({ interest: ['music', 'x'] }).interest, 'music')
  assert.equal(parseDirectoryQuery({ tier: 'everything' }).tier, 'all')
  assert.deepEqual(filterWorlds(WORLD_VIEWS, parseDirectoryQuery({ q: '<script>' })), [])
})

test('directory hrefs are relative to /worlds and URL-encoded', () => {
  assert.equal(directoryHref({}), '/worlds')
  assert.equal(directoryHref({ q: 'a&b', interest: 'music', tier: 'featured' }), '/worlds?q=a%26b&interest=music&tier=featured')
})

test('every world view is non-launchable with no entry href in C02 (no approved public origin)', () => {
  for (const v of WORLD_VIEWS) {
    assert.equal(v.launchable, false, v.code)
    assert.equal(v.enterHref, null, v.code)
    assert.equal(v.href, `/worlds/${v.slug}`)
  }
})

test('VP01-F / V3 conservative public labels: W01 and W03 "Protected Preview", every other world "Planned Content", none launchable', () => {
  const labels = Object.fromEntries(WORLD_VIEWS.map((v) => [v.code, v.availabilityLabel]))
  for (const [code, label] of Object.entries(labels)) {
    assert.equal(label, code === 'W01' || code === 'W03' ? 'Protected Preview' : 'Planned Content', code)
  }
  assert.equal(Object.keys(labels).length, 15)
  assert.ok(WORLD_VIEWS.every((v) => !v.launchable))
})
