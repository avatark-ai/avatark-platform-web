// AVK-FACE-V32-CONTENT-CONVERGENCE-01 FC15: editorial receiving contract for StudioK creative development boards and
// "Behind the Worlds" content. Source: AVK-STUDIOK-RECOVERY-INTAKE-01 (RI01–RI16, zip sha256 2cfd1379…f6d5): 41
// recovered images, all composite or text-bearing boards, classified RECOVERED_REFERENCE (RI05). CC-OD-07 authorizes
// recovery and STAGING of existing VAC-01 assets only.
//
// A board is never a standalone cinematic master and never satisfies a media placement (VR-1..VR-8): placements
// accept only clean single-frame masters through clearance.ts. Boards may appear only in a separately approved
// editorial "Behind the Worlds" context, labelled as development material, after every gate below. No gate is
// satisfied today, so nothing renders.
export const BOARD_CLASSES = Object.freeze([
  'COMPOSITE_STORYBOARD', 'COMPOSITE_SHOT_BOARD', 'COMPOSITE_ATLAS_MAP', 'COMPOSITE_EXPERIENCE_DESIGN',
  'PRODUCTION_PLANNING_BOARD', 'UI_MOCKUP', 'POSTER_WITH_TYPOGRAPHY', 'CONCEPT_COLLECTION',
] as const)
export type BoardClass = (typeof BOARD_CLASSES)[number]

export interface BoardRecord {
  readonly sha256: string
  readonly world: string
  readonly boardClass: string
  /** StudioK register class; RI05 fixes RECOVERED_REFERENCE with eligible_for_face=false. */
  readonly registerClass: string
  readonly provenance: { readonly status: string; readonly c2pa?: string }
  readonly editorialApprovalRef?: string | null
  readonly culturalReview?: 'NOT_REQUIRED' | 'REQUIRED_PENDING' | 'COMPLETE'
  readonly depictionApproval?: 'NOT_REQUIRED' | 'BLOCKED' | 'APPROVED'
  readonly clearanceReceiptId?: string | null
}

/** Owner-approved Behind-the-Worlds releases (board sha256 -> approval ref). EMPTY: none approved. */
export const BEHIND_THE_WORLDS_APPROVALS: Readonly<Record<string, string>> = Object.freeze({})

export type BoardDecision = { readonly ok: true; readonly context: 'behind-the-worlds' } | { readonly ok: false; readonly reason: string }

/** A board can never be a placement master, whatever its metadata says. */
export function boardAsPlacementMaster(): BoardDecision {
  return { ok: false, reason: 'composite-board-not-a-master' }
}

/** The only context a board may ever render in. Fail-closed at every gate. */
export function boardForBehindTheWorlds(b: BoardRecord | null, approvals: Readonly<Record<string, string>> = BEHIND_THE_WORLDS_APPROVALS): BoardDecision {
  if (!b || !/^[0-9a-f]{64}$/.test(b.sha256)) return { ok: false, reason: 'missing' }
  if (!(BOARD_CLASSES as readonly string[]).includes(b.boardClass)) return { ok: false, reason: 'unknown-class' }
  if (b.provenance.status !== 'VERIFIED') return { ok: false, reason: 'provenance-unverified' }
  if (b.culturalReview === 'REQUIRED_PENDING') return { ok: false, reason: 'cultural-review-pending' }
  if (b.depictionApproval === 'BLOCKED') return { ok: false, reason: 'depiction-blocked' }
  if (!b.editorialApprovalRef || approvals[b.sha256] !== b.editorialApprovalRef) return { ok: false, reason: 'no-editorial-approval' }
  if (!b.clearanceReceiptId) return { ok: false, reason: 'no-clearance' }
  return { ok: true, context: 'behind-the-worlds' }
}
