import { test } from 'node:test'
import assert from 'node:assert/strict'
import { developmentProgramme, globalTitles } from './watchDevelopment.ts'

test('WD-1: four worlds; only Living Forest has catalogue authority (6 untitled in-development CinemaK records)', () => {
  const p = developmentProgramme()
  assert.deepEqual(p.map((w) => [w.slug, w.authority, w.status, w.inDevelopmentRecords, w.listableTitles]), [
    ['living-forest', 'CINEMAK_CATALOGUE', 'IN_DEVELOPMENT', 6, 0],
    ['living-sea', 'NONE', 'PROGRAMME_CANDIDATE', 0, 0],
    ['living-symphony', 'NONE', 'PROGRAMME_CANDIDATE', 0, 0],
    ['living-stillness', 'NONE', 'PROGRAMME_CANDIDATE', 0, 0],
  ])
})

test('WD-2: Adhi Yogi stays global and is never attached to a programme world (FC22)', () => {
  assert.deepEqual(globalTitles(), ['Adhi Yogi', 'Adhi Yogi — Origin', 'Adhi Yogi — Remembrance', 'Adhi Yogi — Alignment'])
  for (const w of developmentProgramme()) assert.doesNotMatch(w.line, /yogi|adiyogi|shiva/i)
})

test('WD-3: no programme line names a title, a date, or a way to watch', () => {
  for (const w of developmentProgramme()) assert.doesNotMatch(w.line, /watch now|play|stream|20\d\d|"|“/i)
})

test('WD-4: negative fixtures: a listable titled record would count, a world-less record never maps to a world', () => {
  const rec = (worldId: string | null, availability: string, listable: boolean, title: string | null) => ({ world: worldId ? { worldId } : null, title: title ? { text: title } : null, publication: { availability, listable } })
  const p = developmentProgramme([rec('living-sea', 'in_development', false, null), rec(null, 'available', true, 'SYNTHETIC GLOBAL')])
  assert.deepEqual(p.map((w) => w.status), ['PROGRAMME_CANDIDATE', 'IN_DEVELOPMENT', 'PROGRAMME_CANDIDATE', 'PROGRAMME_CANDIDATE'])
  assert.equal(p[1].listableTitles, 0)
})
