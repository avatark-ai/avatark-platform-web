import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import manifest from './canon-source-manifest.1.0.0.json' with { type: 'json' }
import { CANON_PLATES } from '../../content/canonPlates.ts'

// AVK-FACE-CANON-INSTITUTIONAL-01 CI08/CI13/CI16: preservation of the institutional Canon port against the recovered
// authoritative sources. This changes nothing that is served; it pins what is there so drift becomes a test failure.
const root = process.cwd()
const sha = (b: Buffer | string) => createHash('sha256').update(b).digest('hex')

/** G-6 (new, CI13): files rendered by /canon and /foundation that had no whole-file pin (G-1 closed only canon.md + architecture.md). */
const CANON_PORT_PINS: Record<string, string> = {
  'content/foundation/living-spiral.md': '6456cba9a2db357b8bc72b99b6a12d19021af6523827e704172f1c6b3f88ba79',
  'lib/content/canonReaders.ts': '450f13c3c9558f29ad7a5edd33ea8f0fdd178f26054fd60802bf44c1bae3ea46',
  'lib/content/canonPlates.ts': '2505f8f6c5d246a6567a75b6d263c5b6aa6ac1a0cb59e57e0d8c60a25443f1e2',
  'lib/content/canonNav.ts': 'fd4394c98f6b280acb9dba149d81bc64c6d7e456fb28142553ab0848123dcbf3',
  'components/foundation/sections/LivingSpiral.tsx': '372b5b77fe029e6b90c0dace6284f15d3d238445f8ec6c7a551cbb3a9243fbf2',
}

test('CP-1 (CI16, G-6): the Canon port files are byte-identical to V1-I 8d61a85 (= c6806df)', () => {
  for (const [file, expected] of Object.entries(CANON_PORT_PINS)) assert.equal(sha(readFileSync(join(root, file))), expected, file)
})

test('CP-2 (CI05/CI08): the source manifest names avatark-canon-site@4d00d50 as authority and 12 plates with artwork + reader', () => {
  assert.equal(manifest.authority.commit, '4d00d50eb41511abbbd2367d12087d1babe885e4')
  assert.match(manifest.notAuthorityFor.repository, /^studiok-canon/)
  assert.equal(manifest.plates.length, 12)
  manifest.plates.forEach((p, i) => {
    assert.equal(p.number, i + 1)
    assert.match(p.artwork.sha256, /^[0-9a-f]{64}$/)
    assert.match(p.architectReader.sha256, /^[0-9a-f]{64}$/)
    assert.ok(p.artwork.path.endsWith(`${p.slug}.webp`) && p.architectReader.path.endsWith(`${p.slug}.md`), p.slug)
  })
  assert.equal(manifest.plateSequenceConflict.ruling, 'OPEN (Canon authority)')
  assert.notDeepEqual(manifest.plateSequenceConflict.artworkSequence, manifest.plateSequenceConflict.detailRouteSequence)
})

test('CP-3 (CI08, G-5): the port shows the 12 plates in the authoritative artwork order, each image hot-linked to its source file', () => {
  assert.deepEqual(CANON_PLATES.map((p) => p.slug), manifest.plates.map((p) => p.slug.replace(/^plate-[ivx]+-/, '')), 'port slug = source slug without the plate-<roman>- prefix')
  for (const [i, p] of CANON_PLATES.entries()) assert.equal(p.imageSrc, manifest.plates[i]!.hostedUrl, `${p.slug}: G-5 hot-link inventory (remains OPEN)`)
})

test('CP-4 (CI13): no route or component imports the Canon source manifest (reference only, never rendered)', () => {
  const r = spawnSync('git', ['grep', '-l', 'canon-source-manifest', '--', 'app', 'components'], { cwd: root, encoding: 'utf8' })
  assert.equal(r.status, 1, 'git grep finds no match (exit 1)')
  assert.equal(r.stdout.trim(), '')
})

const SRC = process.env.CANON_RECOVERY_DIR
test('CP-R (CI08): every manifest hash equals the recovered byte-exact source file', { skip: !SRC || !existsSync(String(SRC)) }, () => {
  const base = join(String(SRC), 'S1-avatark-canon-site-4d00d50')
  for (const p of manifest.plates) for (const f of [p.artwork, p.architectReader]) assert.equal(sha(readFileSync(join(base, f.path))), f.sha256, f.path)
  for (const f of manifest.readerPages) assert.equal(sha(readFileSync(join(base, f.path))), f.sha256, f.path)
})
