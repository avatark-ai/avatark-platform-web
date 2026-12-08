/* eslint-disable @typescript-eslint/no-explicit-any -- free-form JSON fixtures are deep-cloned and mutated in tests */
// AVK-FACE-V32-HARDENING-01 FH03/FH07: SYNTHETIC approval registers for tests and the protected local demonstration.
// Never imported by app/ or components/ (pinned by approvalResolution.test.ts). A register built here declares
// `synthetic: true`, so resolveWorldNarratives() honours it only for a synthetic payload with allowSynthetic, and the
// real path (pinned WorldK register) refuses its decisions as APPROVAL_REF_SYNTHETIC.
import { WORLDS } from '../../registry/catalogue.ts'
import { APPROVAL_REGISTER_SCHEMA, textSha256, type ApprovalDecision, type ApprovalRegister } from '../approvalResolution.ts'

type Rec = Record<string, any>
export interface SyntheticApprovalOptions {
  /** Authorities granted by every synthetic decision. Default: editorial text AND publication. */
  readonly authority?: readonly ('EDITORIAL_TEXT' | 'PUBLICATION')[]
  readonly decidedAt?: string
  readonly status?: 'IN_FORCE' | 'SUPERSEDED' | 'REVOKED'
}

/**
 * Returns a deep copy of a synthetic projection in which every record that carries an approvalRef gets its own
 * well-formed synthetic decision (record id, primary world and displayed title hash), plus the matching register.
 * Records without an approvalRef stay without one, so "missing reference" cases keep failing.
 */
export function approveSynthetic(payload: unknown, o: SyntheticApprovalOptions = {}): { payload: Rec; approvals: ApprovalRegister } {
  const p: Rec = JSON.parse(JSON.stringify(payload))
  const decisions: ApprovalDecision[] = []
  let i = 0
  const decide = (world: string, recordId: string, title: unknown): string => {
    const id = `OD-SYNTHETIC-${++i}`
    decisions.push({
      id, status: o.status ?? 'IN_FORCE', decision: 'SYNTHETIC', text: 'SYNTHETIC TEST DECISION, NOT AN OWNER DECISION', authority: [...(o.authority ?? ['EDITORIAL_TEXT', 'PUBLICATION'])],
      world, decidedBy: 'synthetic', decidedAt: o.decidedAt ?? '2026-01-01', recordedFrom: 'synthetic', synthetic: true, supersededBy: o.status === 'SUPERSEDED' ? 'OD-SYNTHETIC-SUCCESSOR' : null,
      fields: [{ recordId, field: 'title', sha256: textSha256(typeof title === 'string' ? title : '') }],
    })
    return id
  }
  const has = (e: Rec | undefined) => e && e.approvalRef !== undefined && e.approvalRef !== null && e.approvalRef !== ''
  const byId = new Map<string, Rec>()
  for (const w of p.worlds ?? []) for (const n of w?.narratives ?? []) if (n?.id) byId.set(n.id, n)
  for (const w of p.worlds ?? []) {
    for (const n of w?.narratives ?? []) {
      if (has(n?.editorial)) n.editorial.approvalRef = decide(n.primaryWorld, n.id, n.title)
      for (const c of n?.chapters ?? []) if (has(c?.editorial)) c.editorial.approvalRef = decide(n.primaryWorld, c.id, c.title)
    }
    for (const x of w?.secondary ?? []) for (const c of x?.chapters ?? []) if (has(c?.editorial)) c.editorial.approvalRef = decide(byId.get(x.narrativeId)?.primaryWorld ?? w.world, c.id, c.title)
    for (const c of w?.collections ?? []) if (has(c?.editorial)) c.editorial.approvalRef = decide(w.world, c.id, c.title)
  }
  if (p.source) {
    const world = typeof p.worlds?.[0]?.world === 'string' && WORLDS.some((x) => x.slug === p.worlds[0].world) ? p.worlds[0].world : WORLDS[0]!.slug
    p.source.approvalRef = 'OD-SYNTHETIC-SOURCE'
    decisions.push({ id: 'OD-SYNTHETIC-SOURCE', status: 'IN_FORCE', decision: 'SYNTHETIC', text: 'SYNTHETIC PROJECTION BATCH', authority: ['EDITORIAL_TEXT'], world, decidedBy: 'synthetic', decidedAt: o.decidedAt ?? '2026-01-01', recordedFrom: 'synthetic', synthetic: true, supersededBy: null, fields: [{ recordId: 'source', field: 'batch', sha256: '0'.repeat(64) }] })
  }
  return { payload: p, approvals: { schema: APPROVAL_REGISTER_SCHEMA, version: 'synthetic', synthetic: true, decisions } }
}
