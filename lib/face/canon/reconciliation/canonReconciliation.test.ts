/* eslint-disable @typescript-eslint/no-explicit-any -- tests mutate free-form JSON */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, mkdtempSync, cpSync, rmSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import {
  reconciliationProblems, restrictedContinuum, CANON_SOURCE_LINEAGE, SACRED_GEOMETRY_PLATES, SACRED_GEOMETRY_AXIOMS, LIVING_SPIRAL_VERSIONS,
  FOUR_AXES_TERMINOLOGY, CANON_MATERIAL_INVENTORY, FOUNDER_LETTER_EVIDENCE, SERVED_LIVING_SPIRAL, CANON_AUTHORITY_CANDIDATE,
} from './canonReconciliation.ts'
import { sacredGeometryReader, sacredGeometryReaderIndex, SG_READER_SOURCE_DIR } from './sacredGeometryReader.ts'
import { readingLevels } from './readingArchitecture.ts'
import { INTELLECTUAL_REGISTER, INTELLECTUAL_REGISTER_PREVIOUS, CANDIDATE_INTELLECTUAL_ANCHORS, intellectualRegisterProblems, receiveIntellectualRegister, INTELLECTUAL_REGISTER_CONTRACT } from './intellectualRegister.ts'
import { classificationCodes } from '../../v3/classificationResolution.ts'
import { FOUNDER_LETTER } from '../../v3/founderJourney.ts'

// AVK-FACE-CANON-RECONCILIATION-01 CR03–CR18.
const sha = (b: Buffer | string) => createHash('sha256').update(b).digest('hex')
const DIR = 'lib/face/canon/reconciliation'
const REG_FILES = ['canon-source-lineage', 'sacred-geometry-plates', 'sacred-geometry-axioms', 'living-spiral-versions', 'four-axes-terminology', 'canon-material-inventory', 'founder-letter-evidence']
const rec = process.env.CANON_RECOVERY_DIR

test('CR-1 (CR03): every reconciliation register is a restricted, unsigned, unpublished candidate and structurally consistent', () => {
  assert.deepEqual(reconciliationProblems(), [])
  assert.equal(CANON_SOURCE_LINEAGE.authorityCandidate.commit, CANON_AUTHORITY_CANDIDATE.commit)
  assert.equal(CANON_SOURCE_LINEAGE.files.length, 202)
  assert.deepEqual(CANON_SOURCE_LINEAGE.sources.map((s) => s.role), ['CANON_AUTHORITY_CANDIDATE', 'HISTORICAL_PUBLIC_FACE_V1L', 'INSTITUTIONAL_PORT_V1I_SERVED', 'NOT_AUTHORITY_LIVING_VRINDAVAN_CANON'])
})

test('CR-2 (CR04): twelve artwork plates matched one-to-one with twelve readers by slug; port slugs and hosted URLs consistent', () => {
  const p = SACRED_GEOMETRY_PLATES.plates
  assert.deepEqual(p.map((x) => x.title), ['Orientation', 'Symmetry', 'Repetition', 'Verticality', 'Threshold', 'Precision', 'Circumambulation', 'Material Logic', 'Fractals', 'Time', 'Erosion', 'Synthesis'])
  for (const x of p) {
    assert.equal(x.artwork.path, `apps/canon-site/public/canon/plates/${x.slug}.webp`)
    assert.equal(x.reader.path, `apps/canon-site/content/architect/${x.slug}.md`)
    assert.deepEqual(x.readerSections, ['Structural intent', 'What must be observable', 'Common failure modes', 'UI / system translation (non-symbolic)'])
    assert.equal(x.hostedUrl, `https://canon.avatark.ai/canon/plates/${x.slug}.webp`)
  }
  // the served V1-I port references exactly these hosted URLs (CP-3 pins the slug mapping)
  const port = readFileSync('lib/content/canonPlates.ts', 'utf8')
  for (const x of p) assert.ok(port.includes(x.hostedUrl), x.slug)
})

test('CR-3 (CR05): the axiom sequence is a separate register; no plate-to-axiom mapping is asserted; coincidences are only recorded', () => {
  const a = SACRED_GEOMETRY_AXIOMS.axioms
  assert.deepEqual(a.map((x) => x.title), ['Orientation', 'Axis', 'Boundary', 'Rhythm', 'Symmetry', 'Contrast', 'Hierarchy', 'Resonance', 'Fractal', 'Proportion', 'Aperture', 'Crown'])
  assert.ok(a.every((x) => x.artworkPlate === null && x.axiom.length > 10 && x.invariants.length === 3 && x.body.length === 3))
  assert.deepEqual(a.filter((x) => x.nameCoincidence).map((x) => [x.numeral, x.nameCoincidence!.artworkNumeral, x.nameCoincidence!.asserted]), [['I', 'I', false], ['V', 'II', false], ['IX', 'IX', false]])
  // source chain: prev/next of the axiom detail route stays inside the axiom sequence
  const slugs = new Set(a.map((x) => x.slug)); assert.ok(a.every((x) => slugs.has(x.sourcePrev) && slugs.has(x.sourceNext)))
  // the axiom slugs other than Plate I do not exist in the artwork collection (source defect SD-1)
  const art = new Set(SACRED_GEOMETRY_PLATES.plates.map((x) => x.slug))
  assert.deepEqual(a.filter((x) => art.has(x.slug)).map((x) => x.slug), ['plate-i-orientation'])
})

test('CR-4 (CR06): restricted reader: byte-verified source, artwork-sequence navigation, lineage, never publishable', () => {
  assert.equal(readdirSync(SG_READER_SOURCE_DIR).length, 12)
  for (const p of SACRED_GEOMETRY_PLATES.plates) assert.equal(sha(readFileSync(`${SG_READER_SOURCE_DIR}/${p.slug}.md`)), p.reader.sha256, p.slug)
  const idx = sacredGeometryReaderIndex(); assert.equal(idx.length, 12); assert.equal(idx[1]!.label, 'Plate II · Symmetry')
  const first = sacredGeometryReader('plate-i-orientation', 'RESTRICTED_LOCAL_REVIEW')
  assert.equal(first.kind, 'local-review'); if (first.kind !== 'local-review') return
  assert.deepEqual([first.nav.prev, first.nav.next?.slug, first.nav.position, first.publishable], [null, 'plate-ii-symmetry', '1 of 12', false])
  assert.equal(first.title, 'Plate I — Orientation'); assert.equal(first.sections.length, 4); assert.ok(first.sections[1]!.items.length > 0)
  assert.deepEqual([first.lineage.commit, first.lineage.axiomLayer], [CANON_AUTHORITY_CANDIDATE.commit, 'SEPARATE_LAYER_NO_MAPPING'])
  const last = sacredGeometryReader('plate-xii-synthesis', 'RESTRICTED_LOCAL_REVIEW'); assert.ok(last.kind === 'local-review' && last.nav.next === null && last.nav.prev?.slug === 'plate-xi-erosion')
  for (const p of ['PUBLIC', 'PREVIEW', '']) assert.deepEqual(sacredGeometryReader('plate-i-orientation', p), { kind: 'withheld', reason: 'not-local-review' })
  for (const s of ['plate-ii-axis', 'plate-xii-crown', 'orientation', '../../etc/passwd', '']) assert.deepEqual(sacredGeometryReader(s, 'RESTRICTED_LOCAL_REVIEW'), { kind: 'withheld', reason: 'unknown-plate' })
  const real = readFileSync(`${SG_READER_SOURCE_DIR}/plate-ii-symmetry.md`, 'utf8')
  for (const tamper of [real + '\n', real.replace('centerline', 'center line'), '']) assert.deepEqual(sacredGeometryReader('plate-ii-symmetry', 'RESTRICTED_LOCAL_REVIEW', () => tamper), { kind: 'withheld', reason: 'source-mismatch' })
  assert.deepEqual(sacredGeometryReader('plate-ii-symmetry', 'RESTRICTED_LOCAL_REVIEW', () => { throw new Error('io') }), { kind: 'withheld', reason: 'source-mismatch' })
})

test('CR-5 (CR07): both Living Spiral versions preserved with distinct identities; the served five-stage version is unchanged', () => {
  const [l, i] = [LIVING_SPIRAL_VERSIONS.versions.find((v) => v.stageCount === 10)!, LIVING_SPIRAL_VERSIONS.versions.find((v) => v.served)!]
  assert.equal(i.id, SERVED_LIVING_SPIRAL); assert.equal(l.served, false)
  assert.deepEqual(i.stages, ['Discover', 'Practice', 'Reflect', 'Adapt', 'Contribute'])
  assert.deepEqual(l.stages, ['Possibility', 'Potential', 'Experience', 'Meaning', 'Awareness', 'Relationship', 'Responsibility', 'Creation', 'Direction', 'New Possibility'])
  assert.equal(sha(readFileSync('content/foundation/living-spiral.md')), i.source.sha256, 'served file bytes = registered V1-I source')
  assert.equal(LIVING_SPIRAL_VERSIONS.artwork.status, 'NONE_EXISTS')
})

test('CR-6 (CR08): Four Axes variants preserved side by side; served terms are V1-I; Axis II is the only term variant', () => {
  const a = FOUR_AXES_TERMINOLOGY.axes
  assert.deepEqual(a.map((x) => [x.axis, x.termV1I, x.termV1L, x.variant]), [['I', 'Awareness', 'Awareness', 'SAME_TERM'], ['II', 'Wisdom', 'Relationship', 'TERM_VARIANT'], ['III', 'Responsibility', 'Responsibility', 'SAME_TERM'], ['IV', 'Creation', 'Creation', 'SAME_TERM']])
  const served = readFileSync('content/foundation/canon.md', 'utf8')
  for (const x of a) assert.ok(served.includes(`## ${x.served}`), x.served)
  assert.ok(!/Relationship/.test(served), 'the V1-L term is not silently introduced into the served canon')
})

test('CR-7 (CR09–CR12): inventory: Operators/Dynamics/Alignment/SETPOINT/Arena, 4 continuums, Foundation corpus, Books 00–03 missing', () => {
  const inv = CANON_MATERIAL_INVENTORY as any
  assert.deepEqual(inv.operators.headings.slice(1, 5), ['Ground — Stillness Operator', 'Dynamics — Play & Adaptation Operator', 'Structure — Coherence Operator', 'Emergence — Capability Operator'])
  assert.equal(inv.alignment.setpoint.headings[0], 'SETPOINT · SPI (v1.0)'); assert.equal(inv.alignment.arena.headings[0], 'Arena')
  assert.deepEqual(inv.continuums.items.map((c: any) => c.stages.length), [5, 5, 5, 5])
  assert.ok(inv.foundation.pressStubs.every((s: any) => s.frontmatterOnly), 'Press Foundation Book and readers are stubs')
  assert.deepEqual(CANON_MATERIAL_INVENTORY.books.map((b) => [b.slug, b.status]), [['book-00', 'MISSING_NO_SOURCE'], ['book-01-adhi-yogi', 'MISSING_NO_SOURCE'], ['book-02-krishna', 'MISSING_NO_SOURCE'], ['book-03-rama', 'MISSING_NO_SOURCE'], ['book-04-prometheus', 'PRESERVED']])
  assert.ok(CANON_MATERIAL_INVENTORY.books.filter((b) => b.status !== 'PRESERVED').every((b) => b.source === null), 'no text manufactured for missing books')
  assert.deepEqual(restrictedContinuum('krishna', 'PUBLIC'), { kind: 'withheld', reason: 'not-local-review' })
  assert.deepEqual(restrictedContinuum('shiva', 'RESTRICTED_LOCAL_REVIEW'), { kind: 'withheld', reason: 'unknown' })
  const k = restrictedContinuum('krishna', 'RESTRICTED_LOCAL_REVIEW'); assert.ok(k.kind === 'local-review' && k.publishable === false && k.continuum.stages[4]!.stage === 'Culture')
})

test('CR-8 (CR13): Founder Letter evidence register: verbatim quotes, protected letter unchanged, CI12 year correction recorded', () => {
  assert.equal(sha(readFileSync(FOUNDER_LETTER.path)), FOUNDER_LETTER.sha256)
  const v1i = readFileSync(FOUNDER_LETTER.path, 'utf8'), sf = readFileSync('lib/face/v3/editorial/founder-short-form.candidate.md', 'utf8')
  const v1l = (FOUNDER_LETTER_EVIDENCE.letters[1] as any).extractedText as string
  for (const c of FOUNDER_LETTER_EVIDENCE.claims) for (const [k, q] of Object.entries(c.evidence)) if (q !== null) assert.ok((k === 'V1I' ? v1i : k === 'SF' ? sf : v1l).includes(q), `${c.id} ${k}`)
  const e2 = FOUNDER_LETTER_EVIDENCE.claims.find((c) => c.id === 'E-02')!; assert.match(e2.assessment, /CORRECTS CI12 I-5/)
  assert.match(FOUNDER_LETTER_EVIDENCE.claims.find((c) => c.id === 'E-03')!.assessment, /^CONFLICT/)
  assert.deepEqual(FOUNDER_LETTER_EVIDENCE.letters.map((l) => l.standing), ['PROTECTED_SERVED (unchanged)', 'HISTORICAL_NOT_SERVED'])
})

test('CR-9 (CR15): three reading levels per work; only already-served or RELEASED levels render; no new route', () => {
  const f = readingLevels('founder')
  assert.deepEqual(f.map((l) => [l.level, l.state, l.renderable]), [['L1_CONCISE_INTRODUCTION', 'RESTRICTED_LOCAL_REVIEW', false], ['L2_STRUCTURED_READING', 'SERVED_PROTECTED', true], ['L3_COMPLETE_MANUSCRIPT', 'MISSING', false]])
  assert.deepEqual(f[1]!.routes, ['/founder', '/founder/question', '/founder/synthesis', '/founder/future'])
  assert.deepEqual(readingLevels('foundation').map((l) => l.state), ['NOT_DEFINED', 'SERVED_PROTECTED', 'MISSING'])
  assert.deepEqual(readingLevels('canon-sacred-geometry').map((l) => [l.state, l.renderable]), [['SERVED_PROTECTED', true], ['RESTRICTED_LOCAL_REVIEW', false], ['NOT_DEFINED', false]])
  const scope = readFileSync('lib/release/scope.ts', 'utf8')
  for (const w of ['founder', 'foundation', 'canon-sacred-geometry'] as const) for (const l of readingLevels(w)) { for (const r of l.routes) assert.ok(scope.includes(`'${r}'`), `${r} already in release scope`); if (!l.renderable) assert.deepEqual(l.routes, []) }
  assert.deepEqual(readingLevels('nope' as any), [])
})

test('CR-10 (CR16, FI13): Intellectual Register 1.1.0: 6 candidate anchors verbatim (CC-OD04), 7 capabilities and 10 principles labelled verbatim from the intake, no prose', () => {
  assert.deepEqual(intellectualRegisterProblems(), [])
  assert.deepEqual(INTELLECTUAL_REGISTER.anchors.map((a) => [a.label, a.prose, a.state]), CANDIDATE_INTELLECTUAL_ANCHORS.map((l) => [l, null, 'CANDIDATE_LABEL']))
  // 1.0.0 (CR16) is kept as lineage: its anchors stay unlabelled and it no longer satisfies the current invariants.
  assert.ok(INTELLECTUAL_REGISTER_PREVIOUS.anchors.every((a) => a.label === null && a.state === 'MISSING_SOURCE'))
  assert.ok(intellectualRegisterProblems(INTELLECTUAL_REGISTER_PREVIOUS).length > 0)
  assert.deepEqual(INTELLECTUAL_REGISTER.capabilities.map((c) => c.label), ['Observe', 'Represent', 'Investigate', 'Create', 'Participate', 'Remember', 'Adapt'])
  assert.equal(INTELLECTUAL_REGISTER.principles.length, 10); assert.equal(INTELLECTUAL_REGISTER.principles[9]!.label, 'Institutional Accountability')
  const r = receiveIntellectualRegister(); assert.deepEqual([r.accepted, r.codes, r.renderable], [false, ['PAYLOAD_ABSENT'], []]); assert.ok(r.entries.every((e) => e.state === 'MISSING'))
  // synthetic receiving (no real prose): label mismatch, prose = label, unsourced anchor label, positive control
  const mk = (entries: any[]) => { const bytes = JSON.stringify({ contract: INTELLECTUAL_REGISTER_CONTRACT, entries }); return { bytes, sha256: sha(bytes) } }
  const ent = (id: string, label: string, prose = ['SYNTHETIC TEST PROSE ' + id]) => ({ id, label, prose, textSha256: sha([label, ...prose].join('\n\n')) })
  const go = (entries: any[], more: any = {}) => { const i = mk(entries); return receiveIntellectualRegister(i, { pins: [i.sha256], decisions: [], releases: [], ...more }) }
  assert.deepEqual(go([ent('IR-C1', 'Observe')]).entries.find((e) => e.id === 'IR-C1')!.state, 'RECEIVED')
  assert.ok(go([ent('IR-C1', 'Observing')]).entries.find((e) => e.id === 'IR-C1')!.codes.includes('LABEL_MISMATCH'))
  assert.ok(go([ent('IR-C1', 'Observe', ['Observe'])]).entries.find((e) => e.id === 'IR-C1')!.codes.includes('PROSE_IS_LABEL'))
  // FI13: an anchor label must now equal the candidate statement; even then it is flagged as candidate and held at RECEIVED.
  assert.ok(go([ent('IR-A1', 'Some Anchor')]).entries.find((e) => e.id === 'IR-A1')!.codes.includes('LABEL_MISMATCH'))
  const a1 = go([ent('IR-A1', CANDIDATE_INTELLECTUAL_ANCHORS[0]!)]).entries.find((e) => e.id === 'IR-A1')!
  assert.deepEqual([a1.state, a1.codes], ['RECEIVED', ['ANCHOR_LABEL_CANDIDATE']])
  assert.ok(go([ent('IR-X9', 'x')]).codes.includes('ENTRY_UNKNOWN'))
  const i = mk([ent('IR-P1', 'Physical Reality')]); const e = JSON.parse(i.bytes).entries[0]
  assert.deepEqual(receiveIntellectualRegister(i, { pins: [i.sha256], decisions: [{ id: 'OD-SYNTH-1', entry: 'IR-P1', textSha256: e.textSha256 }], releases: [{ id: 'OD-SYNTH-R', payloadSha256: i.sha256, entries: ['IR-P1'] }] }).renderable, ['IR-P1'])
  assert.deepEqual(receiveIntellectualRegister(i).entries.find((x) => x.id === 'IR-P1')!.state, 'MISSING', 'not pinned')
})

test('CR-11 (CR17): WorldK adaptation contract compatibility: fail-closed today; a future projection emitting narrative.adaptation reconciles', () => {
  const proj = JSON.parse(readFileSync('lib/face/v3/receiving/worldk/living-forest-governed-projection.local.0.3.0.json', 'utf8'))
  const nar = proj.worlds[0].narratives[0]
  const pub = { ...nar, editorial: { state: 'PUBLISHED' } }
  assert.ok(classificationCodes(pub, true).length > 0, 'today (adaptation only in governance) a PUBLISHED record is refused')
  const future = { ...pub, adaptation: proj.governance.classification.adaptation }
  assert.deepEqual(classificationCodes(future, true), [], 'with narrative.adaptation emitted as governance records it, classification passes')
  assert.ok(classificationCodes({ ...future, adaptation: { ...future.adaptation, class: 'SOURCE_RETELLING' } }, true).includes('CLASSIFICATION_ADAPTATION_CONFLICT'))
  assert.ok(classificationCodes({ ...future, kind: 'ORIGINAL_PRODUCTION' }, true).includes('CLASSIFICATION_KIND_CONFLICT'))
})

test('CR-12 (CR18): G-3 header and G-4/G-5 preparation do not invent standing, owners or placement', () => {
  const ic = readFileSync('lib/content/institutionalCopy.ts', 'utf8').split('\n').slice(0, 8).join('\n')
  assert.match(ic, /PROPOSED, owner approval pending/, 'G-3: the approval-standing comment is unchanged until the owner states the standing')
  for (const p of ['CODEOWNERS', '.github/CODEOWNERS', 'docs/CODEOWNERS']) assert.equal(spawnSync('git', ['ls-files', '--error-unmatch', p]).status, 1, `${p} not created (no invented owners)`)
  const tpl = readFileSync('governance/CODEOWNERS.template', 'utf8')
  assert.ok(!/^[^#]*@/m.test(tpl), 'template carries no owner handles'); assert.match(tpl, /<OWNER-REQUIRED>/)
  assert.equal(spawnSync('git', ['ls-files', 'public/canon']).stdout.toString(), '', 'G-5: no artwork placed in public/')
})

test('CR-INERT: no page, route or component imports the reconciliation modules or vendored readers', () => {
  const g = spawnSync('git', ['grep', '-lE', 'canon/reconciliation|canon/source/architect|sacredGeometryReader|readingArchitecture|intellectualRegister|canonReconciliation', '--', 'app', 'components', 'proxy.ts'], { encoding: 'utf8' })
  assert.equal(g.status, 1, g.stdout)
})

test('CR-R (env CANON_RECOVERY_DIR + CANON_INTAKE_DIR + CANON_REGISTER_TOOL): regenerating from the recovered sources reproduces every register byte-for-byte', { skip: !(rec && process.env.CANON_INTAKE_DIR && process.env.CANON_REGISTER_TOOL) && 'set CANON_RECOVERY_DIR, CANON_INTAKE_DIR, CANON_REGISTER_TOOL' }, () => {
  const tmp = mkdtempSync(join(tmpdir(), 'cr-r-'))
  try {
    cpSync('lib/face/v3/editorial', join(tmp, 'lib/face/v3/editorial'), { recursive: true })
    const r = spawnSync(process.execPath, [process.env.CANON_REGISTER_TOOL!, rec!, process.env.CANON_INTAKE_DIR!, tmp], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    for (const f of REG_FILES) assert.equal(sha(readFileSync(join(tmp, DIR, `${f}.1.0.0.json`))), sha(readFileSync(join(DIR, `${f}.1.0.0.json`))), f)
    for (const p of SACRED_GEOMETRY_PLATES.plates) assert.equal(sha(readFileSync(join(tmp, SG_READER_SOURCE_DIR, `${p.slug}.md`))), p.reader.sha256)
  } finally { rmSync(tmp, { recursive: true, force: true }) }
})

test('CR-13 (CR17, WorldK F-WI-01 / OD-WI-03): an adaptation with the ruling class but a different basis is refused (fail-closed)', () => {
  const proj = JSON.parse(readFileSync('lib/face/v3/receiving/worldk/living-forest-governed-projection.local.0.3.0.json', 'utf8'))
  const n = { ...proj.worlds[0].narratives[0], editorial: { state: 'PUBLISHED' }, adaptation: proj.governance.classification.adaptation }
  assert.deepEqual(classificationCodes(n, true), [])
  assert.deepEqual(classificationCodes({ ...n, adaptation: { ...n.adaptation, basis: 'A different basis text.' } }, true), ['CLASSIFICATION_ADAPTATION_BASIS_CONFLICT'])
  assert.deepEqual(classificationCodes({ ...n, adaptation: { ...n.adaptation, class: 'SOURCE_RETELLING' } }, true), ['CLASSIFICATION_ADAPTATION_CONFLICT'], 'class conflict reported once, not also as basis conflict')
  assert.deepEqual(classificationCodes({ ...n, adaptation: { ...n.adaptation, basis: 'x' } }, false), [], 'synthetic payloads keep WorldK verdicts (no register rules)')
})

test('CR-WI (env WORLDK_WI_REPORT): the WorldK-emitted projection 0.4.0 (851ef98, C-1) is compatible with Face receiving; a changed basis is refused', { skip: !process.env.WORLDK_WI_REPORT && 'set WORLDK_WI_REPORT' }, () => {
  const f = join(process.env.WORLDK_WI_REPORT!, 'receiving/living-forest-governed-projection.local.0.4.0.json')
  const b = readFileSync(f); assert.equal(sha(b), '0c9e5608e30b136fc58232aad6a8b67ac3674eeb651ced11a56dc5568491d0a9')
  const j = JSON.parse(b.toString()); const n = j.worlds[0].narratives[0]
  assert.deepEqual(n.adaptation, j.governance.classification.adaptation)
  assert.deepEqual(classificationCodes(n, true), [])
  assert.deepEqual(classificationCodes({ ...n, editorial: { state: 'PUBLISHED' } }, true), [])
  assert.deepEqual(classificationCodes({ ...n, adaptation: { ...n.adaptation, basis: 'changed' } }, true), ['CLASSIFICATION_ADAPTATION_BASIS_CONFLICT'])
})
