// AVK-FACE-V2-VP01-F: read-only WorldK registry drift check.
//
// Compares the two WorldK source files the Face snapshot was extracted from (pinned in
// lib/face/registry/worldkCatalogue.snapshot.json `provenance.files`) with the same files at another WorldK
// ref, using `git show` only (no checkout, no fetch, no write -- to WorldK or to this repo).
//
//   node scripts/face/check-worldk-drift.mjs <worldk-web repo path> <ref>
//
// Exit 0: both files byte-identical to the pin (the snapshot stays valid at <ref>).
// Exit 1: drift. Prints which file changed and, for the fixture, a per-world diff of identity fields.
// It NEVER updates the snapshot: re-pinning is a deliberate, reviewed run of extract-worldk-catalogue.mjs.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const [repo, ref] = process.argv.slice(2)
if (!repo || !ref) { console.error('usage: check-worldk-drift.mjs <worldk-web path> <ref>'); process.exit(2) }

const snapshot = JSON.parse(readFileSync(join(process.cwd(), 'lib/face/registry/worldkCatalogue.snapshot.json'), 'utf8'))
const pinnedFixture = JSON.parse(readFileSync(join(process.cwd(), 'lib/face/registry/vendor/worldk-registry.fixture.json'), 'utf8'))
const commit = execFileSync('git', ['-C', repo, 'rev-parse', '--verify', `${ref}^{commit}`]).toString().trim()
const show = (path) => {
  try { return execFileSync('git', ['-C', repo, 'show', `${commit}:${path}`], { stdio: ['ignore', 'pipe', 'ignore'] }) } catch { return null }
}
const sha = (b) => createHash('sha256').update(b).digest('hex')

console.log(`pin   ${snapshot.provenance.commit}`)
console.log(`ref   ${ref} = ${commit}`)
let drift = false
for (const [path, pinned] of Object.entries(snapshot.provenance.files)) {
  const bytes = show(path)
  const now = bytes ? sha(bytes) : 'MISSING'
  const same = now === pinned
  if (!same) drift = true
  console.log(`${same ? 'SAME ' : 'DRIFT'} ${path}  pinned ${pinned.slice(0, 12)}  at ref ${now.slice(0, 12)}`)
  if (!same && bytes && path.endsWith('registry.fixture.json')) {
    const cur = JSON.parse(bytes.toString('utf8'))
    const byCode = (f) => new Map(f.worlds.map((w) => [w.code, w]))
    const a = byCode(pinnedFixture)
    const b = byCode(cur)
    for (const code of new Set([...a.keys(), ...b.keys()])) {
      const x = a.get(code)
      const y = b.get(code)
      if (!x || !y) { console.log(`  ${code}: ${x ? 'REMOVED at ref' : 'ADDED at ref'}`); continue }
      for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) {
        if (JSON.stringify(x[k]) !== JSON.stringify(y[k])) console.log(`  ${code}.${k}: ${JSON.stringify(x[k])} -> ${JSON.stringify(y[k])}`)
      }
    }
    if (cur.ratifiedBy !== pinnedFixture.ratifiedBy) console.log(`  ratifiedBy: ${pinnedFixture.ratifiedBy} -> ${cur.ratifiedBy}`)
  }
}
console.log(drift
  ? 'DRIFT: the pinned snapshot no longer matches this ref. Do not overwrite it automatically; report to the WorldK lane and re-pin only after review.'
  : 'NO DRIFT: the pinned snapshot is byte-identical to the WorldK sources at this ref.')
process.exit(drift ? 1 : 0)
