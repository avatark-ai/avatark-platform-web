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
import data from './livingForestChapters.od-wr-04.json' with { type: 'json' }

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
  | { readonly kind: 'withheld'; readonly reason: 'publication-not-authorized' | 'no-published-worldk-record' }
  | { readonly kind: 'publishable'; readonly chapters: readonly ApprovedChapter[] }

/**
 * The only way a public surface may obtain these chapters. Fail-closed: publication authority (code constant, false)
 * AND a WorldK record where the narrative and each chapter are PUBLISHED with an approvalRef.
 */
export function livingForestChapterSurface(
  worldkRecord: { readonly narrative: { readonly state: string; readonly approvalRef?: string }; readonly chapters: readonly { readonly id: string; readonly state: string; readonly approvalRef?: string }[] } | null = null,
  activation: { readonly publication: boolean } = LIVING_FOREST_ACTIVATION,
): ChapterSurface {
  if (!activation.publication) return { kind: 'withheld', reason: 'publication-not-authorized' }
  if (!worldkRecord || worldkRecord.narrative.state !== 'PUBLISHED' || !worldkRecord.narrative.approvalRef) return { kind: 'withheld', reason: 'no-published-worldk-record' }
  const published = new Set(worldkRecord.chapters.filter((c) => c.state === 'PUBLISHED' && c.approvalRef).map((c) => c.id))
  const chapters = LIVING_FOREST_APPROVED_CHAPTERS.filter((c) => published.has(c.registryChapterId))
  return chapters.length === 0 ? { kind: 'withheld', reason: 'no-published-worldk-record' } : { kind: 'publishable', chapters }
}
