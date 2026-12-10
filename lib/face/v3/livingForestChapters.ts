// AVK-FACE-V32-CONTENT-CONVERGENCE-01 FC12: local receiving of the five Living Forest chapters (OD-WR-04).
//
// OD-WR-04 (owner, verbatim): "APPROVE_AS_PREPARED. Approve the 15 exact Living Forest chapter text fields in WR11,
// byte-identical, for chapters 1–5. Publication, media and runtime activation remain unauthorized."
//
// The 15 fields are extracted byte-identical from the WR11 package (sha-checked, livingForestChapters.od-wr-04.json).
// Face records the decision in its OWN register; it never fills or signs the WorldK package form, which stays blank.
// Approval of text is not publication: every public surface reads livingForestChapterSurface(), which stays
// `withheld` until a separate publication authority, a WorldK PUBLISHED record with approvalRef (G-W1) and a
// narrative that is itself PUBLISHED (CHAPTER_EXCEEDS_NARRATIVE) all exist. None exists today.
//
// AVK-FACE-V32-HARDENING-01 FH05–FH06: the surface now consumes the ACTUAL governed WorldK projection
// (receiving/worldk/living-forest-governed-projection.local.0.2.0.json, byte copy of the NQ21 artefact, sha-pinned) and
// resolves every approval through approvalResolution.ts (G-F6). A reference string alone never publishes a chapter.
// AVK-FACE-CANON-INSTITUTIONAL-01 CI03: re-pinned to the CLASSIFIED WE15 projection 0.3.0 (kind TRADITIONAL, CC-AM-05;
// schema string unchanged). The 0.2.0 artefact (kind UNCLASSIFIED) is kept for lineage and is now refused outright.
// AVK-FACE-WORLDK-INTEGRATION-01 FI04 (CC-OD05 "Authorize restricted Face integration with WorldK projection 0.4.0, subject to
// regression"): re-pinned to projection 0.4.0 from the immutable AVK-WORLDK-PROJECTION-QUALIFICATION-01 handoff after intake
// verification (projectionIntake.ts: ACCEPT_FOR_REPIN). 0.4.0 carries `narrative.adaptation` (gap C-1 closed); every state is
// unchanged (IN_REVIEW, LOCAL_INTEGRATION_ONLY). 0.3.0 is kept byte-identical as lineage and rollback. 0.5.0 is NOT pinned:
// it is a different version (FI04 rule) and needs its authorization confirmed for this lane (OD-PQ-02).
// AVK-FACE-WORLDK-INTEGRATION-02 FI12 (OD-FI-01 resolved through OD-PQ-02 "Authorize restricted Face re-pin to projection 0.5.0,
// retaining 0.4.0 as rollback and requiring integrated regression"): re-pinned to projection 0.5.0 from the same immutable handoff
// after intake verification (ACCEPT_FOR_REPIN, bound register 1.1.0). 0.5.0 differs from 0.4.0 in governance only (CC-PQ01-WS03
// RULED); the narrative records, adaptation basis, approved text and every state are byte-identical. 0.4.0 is the tested rollback
// (LIVING_FOREST_GOVERNED_PROJECTION_ROLLBACK, register 1.0.0); 0.3.0 and 0.2.0 stay as lineage.
import data from './livingForestChapters.od-wr-04.json' with { type: 'json' }
import governed from './receiving/worldk/living-forest-governed-projection.local.0.5.0.json' with { type: 'json' }
import rollbackGoverned from './receiving/worldk/living-forest-governed-projection.local.0.4.0.json' with { type: 'json' }
import { WORLDK_APPROVAL_REGISTER, textSha256 } from './approvalResolution.ts'
import { explainProjectionApprovals, resolveWorldNarratives, type RecordApproval, type ResolveOptions } from './worldNarratives.ts'

export const OD_WR_04 = Object.freeze({
  decisionId: 'OD-WR-04',
  decision: 'APPROVE_AS_PREPARED',
  scope: 'The 15 exact Living Forest chapter text fields in WR11, byte-identical, chapters 1–5',
  source: 'AVK-FACE-V32-CONTENT-CONVERGENCE-01 directive (Central Command), ratified owner decisions',
  packageSha256: '87ef893bf97a05b0169dd6e5803c75be6d8658babd90b8a37f53ed5cfc84d19d',
} as const)

/** Separate authorities that OD-WR-04 explicitly did NOT grant. All false; changing one is its own gate. */
export const LIVING_FOREST_ACTIVATION = Object.freeze({ publication: false, media: false, runtime: false } as const)

export interface ApprovedField { readonly textId: string; readonly text: string; readonly sha256: string }
export interface ApprovedChapter {
  readonly number: number
  /** Story Canon id (`ch:` namespace, preserved). */
  readonly canonId: string
  /** WorldK registry chapter id (`chp:` namespace); the join to WorldK records. */
  readonly registryChapterId: string
  readonly title: ApprovedField
  readonly hook: ApprovedField
  readonly intro: ApprovedField
}

export const LIVING_FOREST_WORLD = 'living-forest' as const
export const LIVING_FOREST_APPROVED_CHAPTERS: readonly ApprovedChapter[] = Object.freeze(data.chapters as ApprovedChapter[])

export type ChapterSurface =
  | { readonly kind: 'withheld'; readonly reason: 'publication-not-authorized' | 'no-publishable-worldk-record' | 'approved-text-mismatch' }
  | { readonly kind: 'publishable'; readonly chapters: readonly ApprovedChapter[] }

/** FH05: receiving identity of the governed WorldK projection (NQ21). LOCAL_INTEGRATION_ONLY; bytes pinned by test. */
export const LIVING_FOREST_GOVERNED_PROJECTION_PIN = Object.freeze({
  path: 'lib/face/v3/receiving/worldk/living-forest-governed-projection.local.0.5.0.json',
  sha256: '8969e3d7e242772771dfe60e6959910fd6548fc9f0cd1473e55e606b768c11be',
  bytes: 10437,
  documentVersion: '0.5.0',
  classificationRegister: { version: '1.1.0', sha256: 'a1ea8edda97daa094ec5e80a1e8278020a4b7dc6a7090b3cf28e3df35d9371e6', inForceDecision: 'CC-PQ01-WS03' },
  source: '_handoffs/shared/worldk-to-face/AVK-WORLDK-PROJECTION-QUALIFICATION-01/living-forest-governed-projection.local.0.5.0.json',
  manifest: 'worldk-governed-projection-export-manifest/1.0.0 (producerCommit 1ce68a761a48f348ef77318bab0e7301d49040f4; all activation false)',
  authority: 'OD-PQ-02',
  /** FI12: the tested rollback (previous pin, CC-OD05). Restoring it is a revert of the FI12 commit; bytes kept identical. */
  rollback: {
    path: 'lib/face/v3/receiving/worldk/living-forest-governed-projection.local.0.4.0.json',
    sha256: '0c9e5608e30b136fc58232aad6a8b67ac3674eeb651ced11a56dc5568491d0a9',
    bytes: 10335,
    documentVersion: '0.4.0',
    classificationRegister: { version: '1.0.0', sha256: 'f7a31a67e6f4d315636d1ae4ebeb48c77e6a51d86794c20b51bd83e2827823e7', inForceDecision: 'CC-AM-05' },
    authority: 'CC-OD05',
  },
  supersedes: { path: 'lib/face/v3/receiving/worldk/living-forest-governed-projection.local.0.4.0.json', sha256: '0c9e5608e30b136fc58232aad6a8b67ac3674eeb651ced11a56dc5568491d0a9' },
  lineage: [
    { path: 'lib/face/v3/receiving/worldk/living-forest-governed-projection.local.0.3.0.json', sha256: '4065a53e5170af3494210f44411d1bfff5eb399866ddb4b8200df0e3571eb9b8' },
    { path: 'lib/face/v3/receiving/worldk/living-forest-governed-projection.local.0.2.0.json', sha256: '7c420459dbcb35ef182ad18f2f9eb8153f221e9379087e9b81910590f8f96988' },
  ],
} as const)
export const LIVING_FOREST_GOVERNED_PROJECTION: unknown = governed
/** FI12 rollback projection 0.4.0 (CC-OD05). Not read by any surface; exercised by the rollback tests only. */
export const LIVING_FOREST_GOVERNED_PROJECTION_ROLLBACK: unknown = rollbackGoverned

/**
 * The only way a public surface may obtain these chapters. Fail-closed, in order:
 *   1. publication authority (code constant, false: OD-WR-04 grants none);
 *   2. the WorldK projection resolves (resolveWorldNarratives: envelope, identity, and per-record approval resolution
 *      against the pinned register with PUBLICATION authority, FH03);
 *   3. every chapter Face would list is one of the 5 approved chapters, with its approved title byte-identical.
 */
export function livingForestChapterSurface(
  projection: unknown = LIVING_FOREST_GOVERNED_PROJECTION,
  activation: { readonly publication: boolean } = LIVING_FOREST_ACTIVATION,
  opts: ResolveOptions = {},
): ChapterSurface {
  if (!activation.publication) return { kind: 'withheld', reason: 'publication-not-authorized' }
  const v = resolveWorldNarratives(projection, opts).get(LIVING_FOREST_WORLD)
  if (!v || v.kind !== 'bound') return { kind: 'withheld', reason: 'no-publishable-worldk-record' }
  const listed = v.narratives.filter((n) => n.role === 'PRIMARY').flatMap((n) => n.chapters)
  const byId = new Map(LIVING_FOREST_APPROVED_CHAPTERS.map((c) => [c.registryChapterId, c]))
  const chapters: ApprovedChapter[] = []
  for (const l of listed) {
    const a = byId.get(l.id)
    if (!a) continue
    if (Buffer.compare(Buffer.from(l.title, 'utf8'), Buffer.from(a.title.text, 'utf8')) !== 0) return { kind: 'withheld', reason: 'approved-text-mismatch' }
    chapters.push(a)
  }
  return chapters.length === 0 ? { kind: 'withheld', reason: 'no-publishable-worldk-record' } : { kind: 'publishable', chapters }
}

/** FH05 evidence: how each record of the governed projection resolves today (nothing is publishable). */
export function livingForestApprovalStatus(): readonly RecordApproval[] | null {
  return explainProjectionApprovals(LIVING_FOREST_GOVERNED_PROJECTION)
}

/**
 * FH06: the 15 approved fields must agree byte-for-byte across three independent sources: the WR11 extraction
 * (livingForestChapters.od-wr-04.json, per-field sha from the WR11 package), the OD-WR-04 decision in the pinned WorldK
 * register, and the governed projection's approvedText and chapter titles. Returns the disagreements (empty = agreed).
 */
export function verifyApprovedFields(projection: unknown = LIVING_FOREST_GOVERNED_PROJECTION): string[] {
  const out: string[] = []
  const d = WORLDK_APPROVAL_REGISTER.decisions.find((x) => x.id === OD_WR_04.decisionId)
  if (!d) return ['OD-WR-04 absent from register']
  if (d.status !== 'IN_FORCE' || d.world !== LIVING_FOREST_WORLD || d.authority.join() !== 'EDITORIAL_TEXT') out.push('OD-WR-04 decision is not the in-force editorial-text decision for living-forest')
  if (d.fields.length !== 15) out.push(`register lists ${d.fields.length} fields, expected 15`)
  const p = projection as { approvedText?: { registryChapterId: string; field: string; textId: string; text: string; sha256: string }[]; worlds?: { narratives?: { chapters?: { id: string; title: string }[] }[] }[] }
  const approvedText = Array.isArray(p?.approvedText) ? p.approvedText : []
  if (approvedText.length !== 15) out.push(`projection approvedText lists ${approvedText.length} fields, expected 15`)
  const titles = new Map((p?.worlds ?? []).flatMap((w) => (w.narratives ?? []).flatMap((n) => n.chapters ?? [])).map((c) => [c.id, c.title]))
  for (const c of LIVING_FOREST_APPROVED_CHAPTERS) for (const k of ['title', 'hook', 'intro'] as const) {
    const f = c[k]
    const tag = `${c.registryChapterId} ${k} ${f.textId}`
    if (textSha256(f.text) !== f.sha256) out.push(`${tag}: WR11 extraction text does not match its WR11 sha256`)
    const r = d.fields.find((x) => x.recordId === c.registryChapterId && x.field === k)
    if (!r || r.sha256 !== f.sha256 || (r.textId !== undefined && r.textId !== f.textId)) out.push(`${tag}: OD-WR-04 register disagrees`)
    const a = approvedText.find((x) => x.registryChapterId === c.registryChapterId && x.field === k)
    if (!a || a.text !== f.text || a.sha256 !== f.sha256 || a.textId !== f.textId) out.push(`${tag}: governed projection approvedText disagrees`)
    if (k === 'title' && titles.get(c.registryChapterId) !== f.text) out.push(`${tag}: governed projection chapter title disagrees`)
  }
  return out
}
