// AVK-FACE-V2-VP01-G/H: read-only dry run of the Face Watch adapters against the real exports.
//
// Reads each export with `git show <ref>:<path>` (no checkout, no fetch, no write to StreamK or CinemaK),
// runs the Face adapters with the DEFAULT (empty) allowlists and prints what Face would render. It writes
// nothing into this repository: no snapshot is vendored (an authorised import phase records a pin and
// vendors the reviewed bytes -- see the VP01-G/H reports).
//
//   node --experimental-strip-types --no-warnings scripts/face/validate-watch-sources.mjs \
//     <streamk-web path> <ref> <cinemak-web path> <ref>
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { adaptCinemakCatalogue, adaptStreamkWatch, verifyPinnedSnapshot } from '../../lib/face/catalog/watchSources.ts'
import { reconcileWatch } from '../../lib/face/catalog/watch.ts'

const [skRepo, skRef, ckRepo, ckRef] = process.argv.slice(2)
if (!skRepo || !skRef || !ckRepo || !ckRef) { console.error('usage: validate-watch-sources.mjs <streamk path> <ref> <cinemak path> <ref>'); process.exit(2) }
const sha = (b) => createHash('sha256').update(b).digest('hex')
const rev = (repo, ref) => execFileSync('git', ['-C', repo, 'rev-parse', '--verify', `${ref}^{commit}`]).toString().trim()
const show = (repo, ref, path) => execFileSync('git', ['-C', repo, 'show', `${ref}:${path}`])

function run(label, repo, ref, path, schema, repository, adapt) {
  const commit = rev(repo, ref)
  const bytes = show(repo, commit, path)
  const doc = JSON.parse(bytes.toString('utf8'))
  // Dry run: the pin is taken from the bytes themselves, so this proves shape/provenance handling only.
  // A real import records the pin from a REVIEWED snapshot; it never self-pins.
  const pin = { schema, repository, sourceCommit: doc?.provenance?.sourceCommit, fileSha256: sha(bytes) }
  const v = verifyPinnedSnapshot(bytes, pin)
  console.log(`\n${label}  ${repo}@${commit.slice(0, 7)}  ${path}`)
  console.log(`  bytes sha256 ${pin.fileSha256}  provenance.sourceCommit ${pin.sourceCommit}  verify ${v.ok ? 'ok' : v.reason}`)
  if (!v.ok) return []
  const r = adapt(v.doc)
  console.log(`  adapted ${r.items.length} item(s); rejected ${r.rejected.length}${r.rejected.length ? ' ' + JSON.stringify(r.rejected) : ''}`)
  for (const i of r.items) console.log(`   - ${i.streamkProgramId ?? i.cinemakRef}  "${i.title}"  state=${i.state} destination=${i.destination} set=${i.canonicalSet} world=${i.relatedWorldId}`)
  return r.items
}

const docs = {}
const sk = run('StreamK', skRepo, skRef, 'catalog/streamk-watch-catalogue.v1.json', 'streamk-watch-catalogue.v1', 'avatark-ai/streamk-web', (d) => { docs.sk = d; return adaptStreamkWatch(d) })
const ck = run('CinemaK', ckRepo, ckRef, 'contracts/cinemak/v1/cinemak-catalogue.json', 'cinemak-catalogue/1', 'avatark-ai/cinemak-web', (d) => { docs.ck = d; return adaptCinemakCatalogue(d) })
if (docs.sk && docs.ck) {
  const ckSha = sha(show(ckRepo, rev(ckRepo, ckRef), 'contracts/cinemak/v1/cinemak-catalogue.json'))
  const r = reconcileWatch(docs.sk, docs.ck, ckSha)
  console.log(`\nreconciled: ${sk.length} StreamK + ${ck.length} CinemaK items -> ${r.cards.length} card(s); matched ${r.matched.length}; conflicts ${r.conflicts.length}${r.conflicts.length ? ' ' + JSON.stringify(r.conflicts) : ''}`)
  for (const c of r.cards) console.log(`   - ${c.key.padEnd(46)} "${c.title}" ${c.setLabel ?? '-'} status=${c.status} cta=${c.destination ?? 'none'}${c.cinemakRef && c.streamkProgramId ? ` (+ ${c.cinemakRef})` : ''}`)
}
