/* eslint-disable @typescript-eslint/no-explicit-any -- free-form JSON fixtures are deep-cloned and mutated in tests */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { WORLDS } from '../registry/catalogue.ts'
import {
  APPROVAL_REF, APPROVAL_REGISTER_SCHEMA, WORLDK_APPROVAL_REGISTER, WORLDK_APPROVAL_REGISTER_PIN, approvalRegisterProblems,
  registerFor, resolveApproval, textSha256, type ApprovalContext, type ApprovalRegister,
} from './approvalResolution.ts'
import { explainProjectionApprovals, resolveWorldNarratives } from './worldNarratives.ts'
import { LIVING_FOREST_APPROVED_CHAPTERS as C, LIVING_FOREST_GOVERNED_PROJECTION } from './livingForestChapters.ts'
import { approveSynthetic } from './testing/syntheticApprovals.ts'

// AVK-FACE-V32-HARDENING-01 FH01–FH04 (G-F6, CC-AM-01). Real-path cases use the pinned WorldK register; every
// synthetic register below declares itself synthetic and is honoured only on the synthetic path.
const ROOT = new URL('../../../', import.meta.url).pathname
const SLUGS = WORLDS.map((w) => w.slug)
const FOREST = 'living-forest', SEA = 'living-sea'
const ch1 = C[0]!
const realCtx: ApprovalContext = { register: WORLDK_APPROVAL_REGISTER, projectionPublishedAt: '2026-12-08T00:00:00Z' }
const subject = (over: Partial<Parameters<typeof resolveApproval>[0]> = {}) => ({
  recordId: ch1.registryChapterId, world: FOREST, state: 'APPROVED', approvalRef: 'OD-WR-04', displayed: { title: ch1.title.text }, ...over,
})
const synthReg = (over: Record<string, unknown> = {}, fields = [{ recordId: 'chp:synthetic/one', field: 'title', sha256: textSha256('SYNTHETIC ONE') }]): ApprovalRegister => ({
  schema: APPROVAL_REGISTER_SCHEMA, version: 'synthetic', synthetic: true,
  decisions: [{ id: 'OD-SYN-01', status: 'IN_FORCE', decision: 'SYNTHETIC', text: 'synthetic', authority: ['EDITORIAL_TEXT', 'PUBLICATION'], world: FOREST, decidedBy: 's', decidedAt: '2026-01-01', recordedFrom: 's', synthetic: true, supersededBy: null, fields, ...over } as never],
})
const synthCtx = (reg: ApprovalRegister): ApprovalContext => ({ register: reg, projectionPublishedAt: '2026-12-08T00:00:00Z', syntheticAllowed: true })
const synthSubject = (over: Partial<Parameters<typeof resolveApproval>[0]> = {}) => ({ recordId: 'chp:synthetic/one', world: FOREST, state: 'PUBLISHED', approvalRef: 'OD-SYN-01', displayed: { title: 'SYNTHETIC ONE' }, ...over })

test('AR-1 (FH01/FH02): the pinned register is the WorldK 8b2a143 register, byte-identical, well formed; it grants no PUBLICATION', () => {
  const raw = readFileSync(join(ROOT, WORLDK_APPROVAL_REGISTER_PIN.path))
  assert.equal(createHash('sha256').update(raw).digest('hex'), WORLDK_APPROVAL_REGISTER_PIN.sha256)
  assert.deepEqual(approvalRegisterProblems(WORLDK_APPROVAL_REGISTER, SLUGS), [])
  assert.equal(WORLDK_APPROVAL_REGISTER.synthetic, undefined)
  const d = WORLDK_APPROVAL_REGISTER.decisions
  assert.deepEqual(d.map((x) => x.id), ['OD-WR-04'])
  assert.deepEqual([d[0]!.status, d[0]!.world, [...d[0]!.authority]], ['IN_FORCE', FOREST, ['EDITORIAL_TEXT']])
  assert.equal(d[0]!.fields.length, 15)
  assert.ok(!d.some((x) => x.authority.includes('PUBLICATION')), 'no decision grants publication')
})

test('AR-2 (FH04): editorial approval is not publication authorization', () => {
  const approved = resolveApproval(subject(), realCtx)
  assert.equal(approved.editoriallyApproved, true, 'OD-WR-04 approves chapter 1 title byte-identical')
  assert.equal(approved.publishable, false)
  assert.deepEqual(approved.codes, ['RECORD_NOT_PUBLISHED', 'APPROVAL_REF_NOT_PUBLICATION_AUTHORITY'])
  const published = resolveApproval(subject({ state: 'PUBLISHED' }), realCtx)
  assert.equal(published.editoriallyApproved, true)
  assert.deepEqual([published.publishable, published.codes], [false, ['APPROVAL_REF_NOT_PUBLICATION_AUTHORITY']], 'PUBLISHED under EDITORIAL_TEXT only is refused')
  for (const c of C) for (const k of ['title', 'hook', 'intro'] as const) assert.equal(resolveApproval(subject({ recordId: c.registryChapterId, displayed: { [k]: c[k].text } }), realCtx).editoriallyApproved, true, `${c.registryChapterId} ${k}`)
})

test('AR-3 (FH04): missing, fabricated, malformed, stale, revoked, mismatched and wrong-world references all refuse', () => {
  const code = (s: object, ctx: ApprovalContext = realCtx) => resolveApproval({ ...subject(), ...s } as never, ctx).codes
  // missing
  for (const r of [undefined, null, '']) assert.deepEqual(code({ approvalRef: r }), ['APPROVAL_REF_MISSING'])
  // malformed (WorldK grammar: bare OD-* id; nothing else)
  for (const r of ['X', 'od-wr-04', 'OD-WR-04 ', 'OD_WR_04', 'CC-SYNTHETIC-1', 'OD-WR-04/approved', 42, {}, ['OD-WR-04']]) assert.deepEqual(code({ approvalRef: r }), ['APPROVAL_REF_MALFORMED'], String(r))
  // fabricated: grammatical but not in the register
  for (const r of ['OD-WR-99', 'OD-FAKE-01', 'OD-WR-04-B']) assert.deepEqual(code({ approvalRef: r }), ['APPROVAL_REF_UNKNOWN'], r)
  // register unavailable
  assert.deepEqual(code({}, { ...realCtx, register: null }), ['APPROVAL_REGISTER_UNAVAILABLE'])
  // wrong world: OD-WR-04 is a living-forest decision
  assert.ok(code({ world: SEA }).includes('APPROVAL_REF_WRONG_WORLD'))
  // record mismatch: the decision does not cover the record (the narrative itself is not covered by OD-WR-04)
  assert.ok(code({ recordId: 'nar:ramayana', displayed: { title: 'The Ramayana' } }).includes('APPROVAL_REF_RECORD_MISMATCH'))
  assert.ok(code({ recordId: 'chp:ramayana/coronation' }).includes('APPROVAL_REF_RECORD_MISMATCH'))
  // text mismatch: one byte; title of another chapter; trailing space
  assert.ok(code({ displayed: { title: ch1.title.text + ' ' } }).includes('APPROVAL_REF_TEXT_MISMATCH'))
  assert.ok(code({ displayed: { title: C[1]!.title.text } }).includes('APPROVAL_REF_TEXT_MISMATCH'))
  assert.ok(code({ displayed: { title: ch1.title.text.replace('F', 'f') } }).includes('APPROVAL_REF_TEXT_MISMATCH'))
  // a displayed field the decision does not cover
  assert.ok(code({ displayed: { title: ch1.title.text, subtitle: 'x' } }).includes('APPROVAL_REF_TEXT_UNCOVERED'))
  // validity: a projection cannot cite a decision taken after it was emitted
  assert.ok(code({}, { ...realCtx, projectionPublishedAt: '2026-12-07T23:59:59Z' }).includes('APPROVAL_REF_POSTDATES_PROJECTION'))
  assert.ok(code({}, { ...realCtx, projectionPublishedAt: 'not-a-date' }).includes('APPROVAL_REF_POSTDATES_PROJECTION'))
  // stale and revoked (synthetic registers, synthetic path)
  assert.ok(resolveApproval(synthSubject(), synthCtx(synthReg({ status: 'SUPERSEDED', supersededBy: 'OD-SYN-02' }))).codes.includes('APPROVAL_REF_STALE'))
  assert.ok(resolveApproval(synthSubject(), synthCtx(synthReg({ status: 'REVOKED' }))).codes.includes('APPROVAL_REF_REVOKED'))
  // the positive synthetic control: in force, covered, publication granted
  assert.deepEqual(resolveApproval(synthSubject(), synthCtx(synthReg())), { editoriallyApproved: true, publishable: true, decisionId: 'OD-SYN-01', codes: [] })
  // a synthetic decision never satisfies the real path
  assert.ok(resolveApproval(synthSubject(), { ...synthCtx(synthReg()), syntheticAllowed: false }).codes.includes('APPROVAL_REF_SYNTHETIC'))
})

test('AR-4 (FH03): malformed registers are treated as absent', () => {
  const bad: unknown[] = [null, {}, { schema: 'x', version: '1', decisions: [] }, synthReg({ id: 'bad id' }), synthReg({ status: 'MAYBE' }), synthReg({ authority: ['ALL'] }), synthReg({ authority: [] }),
    synthReg({ world: 'living-atlantis' }), synthReg({ decidedAt: '8 Dec 2026' }), synthReg({ status: 'SUPERSEDED', supersededBy: null }), synthReg({}, []), synthReg({}, [{ recordId: 'x', field: 'title', sha256: 'nothex' }] as never)]
  for (const r of bad) assert.ok(approvalRegisterProblems(r, SLUGS).length > 0, JSON.stringify(r).slice(0, 80))
  const dup = synthReg(); (dup.decisions as unknown[]).push(dup.decisions[0])
  assert.ok(approvalRegisterProblems(dup, SLUGS).some((x) => x.startsWith('APPROVAL_DECISION_DUPLICATE')))
})

// The G-F6 forgery (WorldK NQ UP-11 analogue): a NON-synthetic projection built from the governed one, with every state
// raised to PUBLISHED, OD-WR-04 on every record and a tradition label. Before FH03 Face rendered it.
const forged = () => {
  const p = JSON.parse(JSON.stringify(LIVING_FOREST_GOVERNED_PROJECTION))
  const n = p.worlds[0].narratives[0]
  n.editorial = { state: 'PUBLISHED', approvalRef: 'OD-WR-04' }
  n.provenance = { traditions: ['TEST-ONLY'], sensitivity: 'STANDARD', communityReview: 'NOT_APPLICABLE' }
  for (const c of n.chapters) c.editorial = { state: 'PUBLISHED', approvalRef: 'OD-WR-04' }
  return p
}

test('AR-5 (FH03/FH05): the forged PUBLISHED + "OD-WR-04" projection renders nothing; the governed projection renders nothing', () => {
  for (const p of [forged(), LIVING_FOREST_GOVERNED_PROJECTION]) for (const v of resolveWorldNarratives(p).values()) assert.equal(v.kind, 'unavailable')
  const why = explainProjectionApprovals(forged())!
  const nar = why.find((r) => r.kind === 'narrative')!
  assert.ok(nar.resolution.codes.includes('APPROVAL_REF_RECORD_MISMATCH') && nar.resolution.codes.includes('APPROVAL_REF_NOT_PUBLICATION_AUTHORITY'))
  for (const c of why.filter((r) => r.kind === 'chapter')) assert.deepEqual([c.resolution.editoriallyApproved, c.resolution.codes], [true, ['APPROVAL_REF_NOT_PUBLICATION_AUTHORITY']], c.recordId)
  // a caller cannot rescue the forgery by passing its own register: real payloads always use the pinned register
  const a = approveSynthetic(forged())
  for (const v of resolveWorldNarratives({ ...a.payload, synthetic: false }, { approvals: a.approvals, allowSynthetic: true }).values()) assert.equal(v.kind, 'unavailable')
})

test('AR-6 (FH03): synthetic registers never reach real data; synthetic payloads need opt-in AND a synthetic register', () => {
  const a = approveSynthetic(forged())
  const synthPayload = { ...a.payload, synthetic: true }
  assert.equal(registerFor(false, true, a.approvals, SLUGS), WORLDK_APPROVAL_REGISTER, 'non-synthetic payload: pinned register only')
  assert.equal(registerFor(true, false, a.approvals, SLUGS), null, 'no opt-in')
  assert.equal(registerFor(true, true, WORLDK_APPROVAL_REGISTER, SLUGS), null, 'synthetic payload + real register refused')
  assert.equal(registerFor(true, true, { ...a.approvals, synthetic: false }, SLUGS), null)
  assert.equal(resolveWorldNarratives(synthPayload, { allowSynthetic: true, approvals: a.approvals }).get(FOREST)?.kind, 'bound', 'positive synthetic control binds')
  assert.equal(resolveWorldNarratives(synthPayload, { allowSynthetic: true }).get(FOREST)?.kind, 'unavailable', 'synthetic without a register')
})

test('AR-7 (FH03): the projection source reference must name an in-force decision, or the whole projection is refused', () => {
  const a = approveSynthetic({ ...forged(), synthetic: true })
  const R = (p: unknown, reg: ApprovalRegister = a.approvals) => resolveWorldNarratives(p, { allowSynthetic: true, approvals: reg }).get(FOREST)?.kind
  assert.equal(R(a.payload), 'bound')
  for (const ref of ['OD-UNKNOWN-1', 'not a ref', '']) assert.equal(R({ ...a.payload, source: { ...a.payload.source, approvalRef: ref } }), 'unavailable', ref)
  const revoked = { ...a.approvals, decisions: a.approvals.decisions.map((d) => (d.id === 'OD-SYNTHETIC-SOURCE' ? { ...d, status: 'REVOKED' as const } : d)) }
  assert.equal(R(a.payload, revoked), 'unavailable')
})

test('AR-8 (FH03): every display gate resolves its own record: narrative, PRIMARY chapter, secondary chapter, flagship collection', () => {
  const base = approveSynthetic({ ...forged(), synthetic: true })
  const views = (mutate: (p: any, reg: ApprovalRegister) => void) => {
    const p = JSON.parse(JSON.stringify(base.payload)); const reg = JSON.parse(JSON.stringify(base.approvals)); mutate(p, reg)
    return resolveWorldNarratives(p, { allowSynthetic: true, approvals: reg }).get(FOREST)
  }
  const ok = views(() => {})
  assert.deepEqual(ok?.kind === 'bound' && ok.narratives[0]!.chapters.map((c) => c.id), C.map((c) => c.registryChapterId))
  // a chapter citing ANOTHER record's decision (valid ref, wrong record) is withheld, the rest stay
  const swapped = views((p) => { p.worlds[0].narratives[0].chapters[1].editorial.approvalRef = p.worlds[0].narratives[0].chapters[0].editorial.approvalRef })
  assert.deepEqual(swapped?.kind === 'bound' && swapped.narratives[0]!.chapters.map((c) => c.id), C.filter((_, i) => i !== 1).map((c) => c.registryChapterId))
  // a chapter title edited after approval is withheld
  const edited = views((p) => { p.worlds[0].narratives[0].chapters[2].title += '!' })
  assert.equal(edited?.kind === 'bound' && edited.narratives[0]!.chapters.length, 4)
  // the narrative's decision filed under the wrong world: nothing in the world binds
  assert.equal(views((_, reg) => { (reg.decisions as any[]).find((d) => d.fields[0].recordId === 'nar:ramayana').world = SEA })?.kind, 'unavailable')
  // flagship collection without a resolvable approval is not shown
  const withCol = (approvalRef?: string) => views((p) => { p.worlds[0].collections = [{ id: 'col:synthetic', title: 'SYNTHETIC COLLECTION', flagship: true, editorial: { state: 'PUBLISHED', ...(approvalRef ? { approvalRef } : {}) }, memberNarrativeIds: ['nar:ramayana'] }] })
  for (const r of [undefined, 'OD-SYNTHETIC-1', 'OD-NOPE-1']) { const v = withCol(r); assert.equal(v?.kind === 'bound' && v.flagshipCollection, null, String(r)) }
  // secondary CHAPTERS scope (shown in another world): each chapter resolves its own record under the PRIMARY world
  const sec = (mutate: (p: any) => void) => {
    const raw = { ...forged(), synthetic: true }
    raw.worlds[0].narratives[0].secondaryWorlds = [SEA]
    raw.worlds.push({ world: SEA, narratives: [], collections: [], secondary: [{ narrativeId: 'nar:ramayana', scope: 'CHAPTERS', chapters: raw.worlds[0].narratives[0].chapters.slice(3).map((c: any) => JSON.parse(JSON.stringify(c))) }] })
    const a = approveSynthetic(raw); mutate(a.payload)
    return resolveWorldNarratives(a.payload, { allowSynthetic: true, approvals: a.approvals }).get(SEA)
  }
  const s0 = sec(() => {})
  assert.deepEqual(s0?.kind === 'bound' && s0.narratives[0]!.chapters.map((c) => c.id), C.slice(3).map((c) => c.registryChapterId))
  const s1 = sec((p) => { const x = p.worlds[1].secondary[0].chapters; x[0].editorial.approvalRef = p.worlds[0].narratives[0].chapters[0].editorial.approvalRef })
  assert.deepEqual(s1?.kind === 'bound' && s1.narratives[0]!.chapters.map((c) => c.id), [C[4]!.registryChapterId], 'secondary chapter citing another record is withheld')
  const s2 = sec((p) => { for (const c of p.worlds[1].secondary[0].chapters) delete c.editorial.approvalRef })
  assert.equal(s2?.kind, 'unavailable', 'secondary CHAPTERS with no approved chapter shows no card')
})

const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p] })
test('AR-9 (FH08): no route or component imports synthetic approvals, the Living Forest receiving module or the WorldK receiving copies', () => {
  const files = ['app', 'components'].flatMap((d) => walk(join(ROOT, d))).filter((f) => /\.(t|j)sx?$/.test(f))
  for (const f of files) {
    const s = readFileSync(f, 'utf8')
    for (const banned of ['testing/syntheticApprovals', 'livingForestChapters', 'receiving/worldk/', 'od-wr-04']) assert.ok(!s.includes(banned), `${f.replace(ROOT, '')} imports ${banned}`)
  }
  const importers = walk(join(ROOT, 'lib')).filter((f) => /\.ts$/.test(f) && !f.endsWith('.test.ts') && readFileSync(f, 'utf8').includes('living-forest-governed-projection'))
  assert.deepEqual(importers.map((f) => f.replace(ROOT, '')), ['lib/face/v3/livingForestChapters.ts'])
})

// Env-gated: the WorldK authority itself and the WorldK G-F6 fixtures (read-only; no WorldK file is modified).
const WK = process.env.WORLDK_NQ_WORKTREE
test('AR-R1 (FH01/FH02): Face mirrors the WorldK approval authority (schema, grammar, authorities, statuses; register bytes)', { skip: !WK || !existsSync(String(WK)) }, () => {
  const src = readFileSync(join(String(WK), 'lib/worldk/narrative/approval.ts'), 'utf8')
  assert.ok(src.includes(`APPROVAL_REGISTER_SCHEMA = "${APPROVAL_REGISTER_SCHEMA}"`))
  assert.ok(src.includes(`APPROVAL_REF = ${APPROVAL_REF.source.startsWith('^') ? '/' + APPROVAL_REF.source + '/' : ''}`))
  assert.ok(src.includes('APPROVAL_AUTHORITIES = ["EDITORIAL_TEXT", "PUBLICATION"] as const') && src.includes('DECISION_STATUSES = ["IN_FORCE", "SUPERSEDED", "REVOKED"] as const'))
  const reg = readFileSync(join(String(WK), 'lib/worldk/narrative/approvals.data.json'))
  assert.equal(createHash('sha256').update(reg).digest('hex'), WORLDK_APPROVAL_REGISTER_PIN.sha256)
})
const NQ = process.env.WORLDK_NQ_REPORT
test('AR-R2 (FH04): the actual WorldK G-F6 fixtures (UP-11 forged PUBLISHED, XW-07 wrong-world filing) render nothing', { skip: !NQ || !existsSync(String(NQ)) }, () => {
  for (const f of ['UP-11', 'XW-07']) {
    const p = JSON.parse(readFileSync(join(String(NQ), 'fixtures', `${f}.json`), 'utf8'))
    for (const v of resolveWorldNarratives(p).values()) assert.equal(v.kind, 'unavailable', f)
  }
  const gov = readFileSync(join(String(NQ), 'receiving/living-forest-governed-projection.local.0.2.0.json'))
  assert.equal(createHash('sha256').update(gov).digest('hex'), '7c420459dbcb35ef182ad18f2f9eb8153f221e9379087e9b81910590f8f96988')
})
