// AVK-FACE-V32-HARDENING-01 FH01–FH04: receiving-side approval resolution (corrects Face gap G-F6, CC-AM-01).
//
// G-F6 (WorldK NQ, doc 02 / UP-11): Face rendered a PUBLISHED record whenever it carried ANY approvalRef string, so a
// forged projection with `approvalRef: "OD-WR-04"` would have rendered. Presence of a reference is not approval.
//
// Authority reconciled from WorldK `lib/worldk/narrative/approval.ts` @ 8b2a143 (approval register schema
// worldk-editorial-approval-register/1.0.0; Face holds a byte-identical receiving copy, sha-pinned by test). A record is
// presentable only if its reference resolves, in the pinned register, to a decision that:
//   - exists, is well formed and is IN_FORCE (SUPERSEDED = stale, REVOKED = revoked; both refuse);
//   - is not synthetic (unless the payload itself is synthetic and the caller opted in, tests/demo only);
//   - names the record's world (a narrative's PRIMARY world; chapters inherit their narrative's world);
//   - covers that exact record id (record identity), and every text field Face would display, byte-identical by sha256;
//   - was decided no later than the projection was emitted (validity);
//   - grants PUBLICATION authority, because Face only ever displays PUBLISHED records.
// EDITORIAL_TEXT authority (OD-WR-04) approves exact strings; it is never publication. Face reports the two separately.
//
// Face is stricter than WorldK in two places, both fail-closed: REVOKED gets its own code (WorldK folds it into STALE),
// and a displayed field the decision does not cover is refused (WorldK only compares covered fields).
// Pure module: node --test safe.
import { createHash } from 'node:crypto'
import register from './receiving/worldk/editorial-approval-register.1.0.0.json' with { type: 'json' }

export const APPROVAL_REGISTER_SCHEMA = 'worldk-editorial-approval-register/1.0.0'
/** WorldK reference grammar: a bare owner-decision id, e.g. OD-WR-04. */
export const APPROVAL_REF = /^OD-[A-Z0-9]+(?:-[A-Z0-9]+)*$/
export const APPROVAL_AUTHORITIES = ['EDITORIAL_TEXT', 'PUBLICATION'] as const
export const DECISION_STATUSES = ['IN_FORCE', 'SUPERSEDED', 'REVOKED'] as const

/** Receiving identity of the pinned register (the bytes are verified by approvalResolution.test.ts). */
export const WORLDK_APPROVAL_REGISTER_PIN = Object.freeze({
  path: 'lib/face/v3/receiving/worldk/editorial-approval-register.1.0.0.json',
  sha256: 'c6343e5a0e7b63698666045860beef07163d518defdf99c46af05c32627d7ccc',
  source: 'worldk-web lib/worldk/narrative/approvals.data.json @ 8b2a143 (feature/worldk-narrative-qualification-01, unpushed)',
  authority: 'AVK-WORLDK-NARRATIVE-QUALIFICATION-01 NQ05; worldk-to-face-narrative-receiving-manifest 1.0.0',
} as const)

export interface ApprovedField { readonly recordId: string; readonly field: string; readonly sha256: string; readonly textId?: string; readonly canonRecordId?: string }
export interface ApprovalDecision {
  readonly id: string
  readonly status: (typeof DECISION_STATUSES)[number]
  readonly decision: string
  readonly text: string
  readonly authority: readonly (typeof APPROVAL_AUTHORITIES)[number][]
  readonly world: string
  readonly decidedBy: string
  readonly decidedAt: string
  readonly recordedFrom: string
  readonly synthetic?: boolean
  readonly supersededBy?: string | null
  readonly fields: readonly ApprovedField[]
}
export interface ApprovalRegister { readonly schema: string; readonly version: string; readonly synthetic?: boolean; readonly decisions: readonly ApprovalDecision[] }

export type ApprovalCode =
  | 'APPROVAL_REF_MISSING' | 'APPROVAL_REF_MALFORMED' | 'APPROVAL_REGISTER_UNAVAILABLE' | 'APPROVAL_REF_UNKNOWN'
  | 'APPROVAL_REF_SYNTHETIC' | 'APPROVAL_REF_STALE' | 'APPROVAL_REF_REVOKED' | 'APPROVAL_REF_WRONG_WORLD'
  | 'APPROVAL_REF_RECORD_MISMATCH' | 'APPROVAL_REF_TEXT_MISMATCH' | 'APPROVAL_REF_TEXT_UNCOVERED'
  | 'APPROVAL_REF_POSTDATES_PROJECTION' | 'APPROVAL_REF_NOT_PUBLICATION_AUTHORITY' | 'RECORD_NOT_PUBLISHED'

export const textSha256 = (text: string): string => createHash('sha256').update(text, 'utf8').digest('hex')

type Rec = Record<string, unknown>
const isRec = (x: unknown): x is Rec => typeof x === 'object' && x !== null && !Array.isArray(x)
const DATE = /^\d{4}-\d{2}-\d{2}$/

/** Structural problems of a register (mirrors WorldK approvalRegisterProblems, plus a date check). Any problem = no register. */
export function approvalRegisterProblems(reg: unknown, worldSlugs: readonly string[]): string[] {
  if (!isRec(reg) || reg.schema !== APPROVAL_REGISTER_SCHEMA || typeof reg.version !== 'string' || !Array.isArray(reg.decisions)) return ['APPROVAL_REGISTER_BAD_SHAPE']
  const out: string[] = []
  const ids = new Set<string>()
  for (const d of reg.decisions as unknown[]) {
    if (!isRec(d) || typeof d.id !== 'string' || !APPROVAL_REF.test(d.id)) { out.push('APPROVAL_DECISION_BAD_ID'); continue }
    if (ids.has(d.id)) out.push(`APPROVAL_DECISION_DUPLICATE ${d.id}`)
    ids.add(d.id)
    if (!(DECISION_STATUSES as readonly unknown[]).includes(d.status)) out.push(`APPROVAL_DECISION_BAD_STATUS ${d.id}`)
    if (!Array.isArray(d.authority) || d.authority.length === 0 || d.authority.some((a) => !(APPROVAL_AUTHORITIES as readonly unknown[]).includes(a))) out.push(`APPROVAL_DECISION_BAD_AUTHORITY ${d.id}`)
    if (typeof d.world !== 'string' || !worldSlugs.includes(d.world)) out.push(`APPROVAL_DECISION_UNKNOWN_WORLD ${d.id}`)
    for (const k of ['decision', 'text', 'decidedBy', 'decidedAt', 'recordedFrom']) if (typeof d[k] !== 'string' || !d[k]) out.push(`APPROVAL_DECISION_MISSING_${k.toUpperCase()} ${d.id}`)
    if (typeof d.decidedAt === 'string' && (!DATE.test(d.decidedAt) || Number.isNaN(Date.parse(d.decidedAt)))) out.push(`APPROVAL_DECISION_BAD_DATE ${d.id}`)
    if (d.status === 'SUPERSEDED' && (typeof d.supersededBy !== 'string' || !APPROVAL_REF.test(d.supersededBy))) out.push(`APPROVAL_DECISION_SUPERSEDED_WITHOUT_SUCCESSOR ${d.id}`)
    if (!Array.isArray(d.fields) || d.fields.length === 0) out.push(`APPROVAL_DECISION_NO_FIELDS ${d.id}`)
    else for (const f of d.fields as unknown[]) if (!isRec(f) || typeof f.recordId !== 'string' || typeof f.field !== 'string' || typeof f.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(f.sha256)) out.push(`APPROVAL_FIELD_BAD_SHAPE ${d.id}`)
  }
  return out
}

/** The pinned WorldK register as received. Never synthetic; nothing in it grants PUBLICATION today. */
export const WORLDK_APPROVAL_REGISTER: ApprovalRegister = register as ApprovalRegister

export interface ApprovalSubject {
  /** Registry record id: nar:, chp: or col:. */
  readonly recordId: string
  /** The record's world: a narrative's PRIMARY world (also for its chapters), or the collection's world. */
  readonly world: string
  readonly state: unknown
  readonly approvalRef: unknown
  /** Every text field Face would DISPLAY for this record, by field name. Each must be covered and byte-identical. */
  readonly displayed: Readonly<Record<string, string>>
}

export interface ApprovalContext {
  readonly register: ApprovalRegister | null
  /** The projection's emission time (source.publishedAt). A decision dated after it cannot support it. */
  readonly projectionPublishedAt: string
  /** True only for a synthetic payload the caller explicitly opted in to (tests and the protected demonstration). */
  readonly syntheticAllowed?: boolean
}

export interface ApprovalResolution {
  /** The reference resolves to an in-force decision approving exactly these bytes for this record and world. */
  readonly editoriallyApproved: boolean
  /** editoriallyApproved AND the record is PUBLISHED AND the decision grants PUBLICATION. Only this renders. */
  readonly publishable: boolean
  readonly decisionId: string | null
  readonly codes: readonly ApprovalCode[]
}

const refuse = (codes: ApprovalCode[], decisionId: string | null = null): ApprovalResolution => ({ editoriallyApproved: false, publishable: false, decisionId, codes })

/** Fail-closed resolution of one record's approval reference. */
export function resolveApproval(s: ApprovalSubject, ctx: ApprovalContext): ApprovalResolution {
  const ref = s.approvalRef
  if (ref === undefined || ref === null || ref === '') return refuse(['APPROVAL_REF_MISSING'])
  if (typeof ref !== 'string' || !APPROVAL_REF.test(ref)) return refuse(['APPROVAL_REF_MALFORMED'])
  const reg = ctx.register
  if (!reg) return refuse(['APPROVAL_REGISTER_UNAVAILABLE'], ref)
  const d = reg.decisions.find((x) => x.id === ref)
  if (!d) return refuse(['APPROVAL_REF_UNKNOWN'], ref)
  const codes: ApprovalCode[] = []
  if ((d.synthetic === true || reg.synthetic === true) && ctx.syntheticAllowed !== true) codes.push('APPROVAL_REF_SYNTHETIC')
  if (d.status === 'SUPERSEDED') codes.push('APPROVAL_REF_STALE')
  else if (d.status !== 'IN_FORCE') codes.push('APPROVAL_REF_REVOKED')
  if (d.world !== s.world) codes.push('APPROVAL_REF_WRONG_WORLD')
  const covered = typeof s.recordId === 'string' ? d.fields.filter((f) => f.recordId === s.recordId) : []
  if (covered.length === 0) codes.push('APPROVAL_REF_RECORD_MISMATCH')
  else {
    // CI04 (F-WE-02, WorldK HASH-05): a displayed value that is not a string (null, number, object, …) is a text
    // mismatch, never an exception; a missing or non-object `displayed` map is refused the same way.
    if (!isRec(s.displayed)) codes.push('APPROVAL_REF_TEXT_MISMATCH')
    else for (const [field, value] of Object.entries(s.displayed as Record<string, unknown>)) {
      const f = covered.find((x) => x.field === field)
      if (!f) { codes.push('APPROVAL_REF_TEXT_UNCOVERED'); break }
      if (typeof value !== 'string' || textSha256(value) !== f.sha256) { codes.push('APPROVAL_REF_TEXT_MISMATCH'); break }
    }
  }
  const pub = Date.parse(ctx.projectionPublishedAt)
  if (Number.isNaN(pub) || d.decidedAt > new Date(pub).toISOString().slice(0, 10)) codes.push('APPROVAL_REF_POSTDATES_PROJECTION')
  const editoriallyApproved = codes.length === 0
  if (s.state !== 'PUBLISHED') codes.push('RECORD_NOT_PUBLISHED')
  if (!d.authority.includes('PUBLICATION')) codes.push('APPROVAL_REF_NOT_PUBLICATION_AUTHORITY')
  return { editoriallyApproved, publishable: codes.length === 0, decisionId: ref, codes }
}

/**
 * The register a projection resolves against. A non-synthetic projection ALWAYS uses the pinned WorldK register:
 * no caller can substitute one. A caller-supplied register is honoured only for a synthetic payload the caller opted
 * in to, and only if that register is itself declared synthetic, so a synthetic approval can never reach real data.
 */
export function registerFor(payloadSynthetic: boolean, allowSynthetic: boolean, supplied: unknown, worldSlugs: readonly string[]): ApprovalRegister | null {
  if (payloadSynthetic) {
    if (!allowSynthetic || !isRec(supplied) || supplied.synthetic !== true) return null
    return approvalRegisterProblems(supplied, worldSlugs).length ? null : (supplied as unknown as ApprovalRegister)
  }
  return approvalRegisterProblems(WORLDK_APPROVAL_REGISTER, worldSlugs).length ? null : WORLDK_APPROVAL_REGISTER
}
