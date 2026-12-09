// AVK-FACE-CANON-RECONCILIATION-01 CR16: Intellectual Register receiving schema — six anchors, seven architectural
// capabilities, ten institutional principles. Capability and principle LABELS are verbatim from the intake synthesis
// (03-FOUNDATION.md FD02/FD04); anchor labels are unknown (null). All prose is MISSING. Prose is received only as an
// exact, integrity-pinned payload, then needs a signed editorial decision and a separate release; nothing is authored.
// Inert: no page, route or component imports this module (pinned by test).
import { createHash } from 'node:crypto'
import register from './intellectual-register.1.0.0.json' with { type: 'json' }

export const INTELLECTUAL_REGISTER_CONTRACT = 'AVK-FACE-INTELLECTUAL-REGISTER/1.0.0' as const
export interface RegisterEntry { readonly id: string; readonly order: number; readonly label: string | null; readonly prose: string | null; readonly state: 'MISSING_SOURCE' | 'LABEL_ONLY' }
export interface IntellectualRegister { readonly schema: string; readonly status: string; readonly publicationAuthorized: boolean; readonly labelSource: { readonly memberSha256: string }; readonly anchors: readonly RegisterEntry[]; readonly capabilities: readonly RegisterEntry[]; readonly principles: readonly RegisterEntry[] }
export const INTELLECTUAL_REGISTER = register as IntellectualRegister

/** Exact prose payload sha256 values accepted for integrity. EMPTY. */
export const INTELLECTUAL_REGISTER_INTEGRITY_PINS: readonly string[] = Object.freeze([])
/** Signed editorial decisions per entry text sha256. EMPTY. */
export const INTELLECTUAL_REGISTER_DECISIONS: readonly { readonly id: string; readonly entry: string; readonly textSha256: string }[] = Object.freeze([])
/** Publication releases. EMPTY. */
export const INTELLECTUAL_REGISTER_RELEASES: readonly { readonly id: string; readonly payloadSha256: string; readonly entries: readonly string[] }[] = Object.freeze([])

export type EntryState = 'MISSING' | 'RECEIVED' | 'EDITORIALLY_APPROVED' | 'RELEASED'
export type IRCode = 'PAYLOAD_ABSENT' | 'PAYLOAD_NOT_PINNED' | 'PAYLOAD_SHA_MISMATCH' | 'PAYLOAD_NOT_JSON' | 'PAYLOAD_TOO_LARGE' | 'CONTRACT_MISMATCH' | 'ENTRY_UNKNOWN' | 'ENTRY_DUPLICATE' | 'LABEL_MISMATCH' | 'ANCHOR_LABEL_UNSOURCED' | 'PROSE_BAD_SHAPE' | 'PROSE_IS_LABEL' | 'MARKUP_IN_TEXT' | 'TEXT_SHA_MISMATCH'
const sha = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex')
const all = (r: IntellectualRegister) => [...r.anchors, ...r.capabilities, ...r.principles]

/** Register invariants: 6 anchors with null labels, 7 capabilities and 10 principles with labels, no prose anywhere. */
export function intellectualRegisterProblems(r: IntellectualRegister = INTELLECTUAL_REGISTER): string[] {
  const p: string[] = []
  if (r.schema !== 'avk-face-intellectual-register/1.0.0' || r.status !== 'RECEIVING_SCHEMA_ONLY' || r.publicationAuthorized !== false) p.push('header')
  if (r.anchors.length !== 6 || r.anchors.some((a) => a.label !== null || a.state !== 'MISSING_SOURCE')) p.push('anchors: 6 unlabelled MISSING_SOURCE slots expected')
  if (r.capabilities.length !== 7 || r.principles.length !== 10) p.push('counts')
  if ([...r.capabilities, ...r.principles].some((e) => !e.label || e.state !== 'LABEL_ONLY')) p.push('labels')
  if (all(r).some((e) => e.prose !== null)) p.push('prose present')
  if (new Set(all(r).map((e) => e.id)).size !== 23) p.push('ids')
  return p
}

/**
 * Receives prose for register entries. Payload: { contract, entries: [{ id, label, prose: string[], textSha256 }] }.
 * An anchor's label can only arrive with its prose (labels are unsourced today) and is flagged for owner confirmation.
 */
export function receiveIntellectualRegister(
  input: { readonly bytes: string | null; readonly sha256: string | null } = { bytes: null, sha256: null },
  gates = { pins: INTELLECTUAL_REGISTER_INTEGRITY_PINS, decisions: INTELLECTUAL_REGISTER_DECISIONS, releases: INTELLECTUAL_REGISTER_RELEASES },
): { readonly accepted: boolean; readonly codes: readonly IRCode[]; readonly entries: readonly { readonly id: string; readonly state: EntryState; readonly codes: readonly IRCode[] }[]; readonly renderable: readonly string[] } {
  const missing = (codes: IRCode[]) => ({ accepted: false, codes, entries: all(INTELLECTUAL_REGISTER).map((e) => ({ id: e.id, state: 'MISSING' as const, codes: [] })), renderable: [] })
  if (input.bytes === null || input.sha256 === null) return missing(['PAYLOAD_ABSENT'])
  if (typeof input.bytes !== 'string' || input.bytes.length > 256 * 1024) return missing(['PAYLOAD_TOO_LARGE'])
  if (sha(input.bytes) !== input.sha256) return missing(['PAYLOAD_SHA_MISMATCH'])
  if (!gates.pins.includes(input.sha256)) return missing(['PAYLOAD_NOT_PINNED'])
  let p: { contract?: unknown; entries?: unknown }
  try { p = JSON.parse(input.bytes) } catch { return missing(['PAYLOAD_NOT_JSON']) }
  if (!p || p.contract !== INTELLECTUAL_REGISTER_CONTRACT || !Array.isArray(p.entries)) return missing(['CONTRACT_MISMATCH'])
  const codes: IRCode[] = []; const seen = new Set<string>(); const res = new Map<string, { id: string; state: EntryState; codes: IRCode[] }>()
  for (const raw of p.entries as unknown[]) {
    const e = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
    const def = all(INTELLECTUAL_REGISTER).find((d) => d.id === e.id)
    if (!def) { codes.push('ENTRY_UNKNOWN'); continue }
    if (seen.has(def.id)) { codes.push('ENTRY_DUPLICATE'); continue }
    seen.add(def.id)
    const ec: IRCode[] = []
    if (def.label !== null && e.label !== def.label) ec.push('LABEL_MISMATCH')
    if (def.label === null) ec.push('ANCHOR_LABEL_UNSOURCED')
    const prose = Array.isArray(e.prose) && e.prose.length && e.prose.every((x) => typeof x === 'string' && x.trim().length > 0 && x.length <= 8000) ? (e.prose as string[]) : null
    if (!prose) ec.push('PROSE_BAD_SHAPE')
    else {
      if (prose.some((x) => /<[^>]+>/.test(x))) ec.push('MARKUP_IN_TEXT')
      if (prose.join(' ').trim().toLowerCase() === String(e.label ?? def.label ?? '').trim().toLowerCase()) ec.push('PROSE_IS_LABEL')
      if (e.textSha256 !== sha([String(e.label ?? ''), ...prose].join('\n\n'))) ec.push('TEXT_SHA_MISMATCH')
    }
    // An unsourced anchor label is held at RECEIVED with ANCHOR_LABEL_UNSOURCED until the owner confirms it via decision.
    const hard = ec.filter((c) => c !== 'ANCHOR_LABEL_UNSOURCED')
    let state: EntryState = hard.length ? 'MISSING' : 'RECEIVED'
    if (state === 'RECEIVED' && gates.decisions.some((d) => /^(?:OD|CC)-[A-Z0-9-]+$/.test(d.id) && d.entry === def.id && d.textSha256 === e.textSha256)) state = 'EDITORIALLY_APPROVED'
    if (state === 'EDITORIALLY_APPROVED' && gates.releases.some((r) => r.payloadSha256 === input.sha256 && r.entries.includes(def.id))) state = 'RELEASED'
    res.set(def.id, { id: def.id, state, codes: ec })
  }
  const accepted = codes.length === 0
  const entries = all(INTELLECTUAL_REGISTER).map((d) => (accepted && res.get(d.id)) || { id: d.id, state: 'MISSING' as const, codes: res.get(d.id)?.codes ?? [] })
  return { accepted, codes, entries, renderable: entries.filter((e) => e.state === 'RELEASED').map((e) => e.id) }
}
