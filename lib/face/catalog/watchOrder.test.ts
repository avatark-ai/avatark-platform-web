// AVK-FACE-V3-FINAL-03 K18: approved Watch ordering (owner CD-WATCH-ORDER), applied to eligible records only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { orderByWorldPriority, WATCH_WORLD_PRIORITY } from './watch.ts'
import { WATCH_CATALOGUE } from './snapshot.ts'

test('WO-1: Living Forest first, Living Symphony second, everything else after in source order (stable)', () => {
  assert.deepEqual([...WATCH_WORLD_PRIORITY], ['living-forest', 'living-symphony'])
  const items = [['a', null], ['s1', 'living-symphony'], ['b', 'living-sea'], ['f1', 'living-forest'], ['c', null], ['f2', 'living-forest'], ['s2', 'living-symphony']] as const
  assert.deepEqual(orderByWorldPriority(items, (x) => x[1]).map((x) => x[0]), ['f1', 'f2', 's1', 's2', 'a', 'b', 'c'])
  assert.deepEqual(orderByWorldPriority([], () => null), [])
})

test('WO-2: ordering never adds a record: today no Forest or Symphony record is eligible, so Watch keeps the four Adhi Yogi records in source order', () => {
  assert.deepEqual(WATCH_CATALOGUE.cards.map((c) => c.key), ['streamk:adhi-yogi-origin', 'streamk:adhi-yogi-remembrance', 'streamk:adhi-yogi-alignment', 'cinemak:film:cinemak-adhi-yogi-mahashivaratri'])
  assert.ok(WATCH_CATALOGUE.cards.every((c) => !/lf-film|living-forest|symphony/i.test(c.key + c.title)))
  // the six Living Forest slots exist in the vendored catalogue but are unlisted proposed slots (not eligible)
  const ck = JSON.parse(readFileSync(join(process.cwd(), 'lib/face/catalog/vendor/cinemak-catalogue.v1.json'), 'utf8'))
  const lf = ck.records.filter((r: { world: { worldId: string } | null }) => r.world?.worldId === 'living-forest')
  assert.equal(lf.length, 6)
  assert.ok(lf.every((r: { contentType: string; publication: { listable: boolean } }) => r.contentType === 'proposed_slot' && r.publication.listable === false))
  assert.equal(ck.records.filter((r: { world: { worldId: string } | null }) => r.world?.worldId === 'living-symphony').length, 0)
})

test('WO-3: ordering keys on the source-declared world id only; reconcileWatch applies it after eligibility', () => {
  const src = readFileSync(join(process.cwd(), 'lib/face/catalog/watch.ts'), 'utf8')
  assert.match(src, /world: film\?\.relatedWorldId \?\? s\.relatedWorldId/)
  assert.match(src, /world: c\.relatedWorldId/)
  assert.match(src, /const cards: WatchCard\[\] = orderByWorldPriority\(ranked, \(r\) => r\.world\)/)
})
