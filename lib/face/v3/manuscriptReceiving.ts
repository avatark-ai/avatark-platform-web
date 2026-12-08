// AVK-FACE-CANON-INSTITUTIONAL-01 CI15: versioned receiving architecture for the COMPLETE Founder Journey and Foundation
// manuscripts. It receives nothing today: every slot is MISSING, because the complete FJ01–FJ06 and FD01–FD04
// manuscripts have not been recovered (07-RECOVERY-DISPOSITION: "Existing outlines are not manuscript substitutes").
//
// Layers (each independent; a later layer never implies an earlier one):
//   1. INTEGRITY    the exact payload sha256 is pinned (MANUSCRIPT_INTEGRITY_PINS)            -> RECEIVED
//   2. EDITORIAL    an in-force editorial decision covers this slot's exact text sha256        -> EDITORIALLY_APPROVED
//   3. RELEASE      a separate publication release names the payload sha256 and the slot       -> RELEASED (only this renders)
// Historical and contemporary text stay separate: the historical Founder Letter and the V1-L Foundation corpus are
// never accepted into a contemporary slot, and a RECOVERED_HISTORICAL chapter must cite a pinned historical source.
// Publication identities stay distinct: the six-chapter Founder Journey and the AI x Physics preface share the title
// "From Measurement to Becoming" (07-RECOVERY-DISPOSITION), so a payload must carry the Journey's own identity.
//
// Inert: no page, route or component imports this module (pinned by test). The live /founder page keeps using the
// unchanged v0.1 contract in founderJourney.ts.
import { createHash } from 'node:crypto'
import register from './receiving/manuscripts/manuscript-receiving-register.1.0.0.json' with { type: 'json' }

export const MANUSCRIPT_CONTRACT = 'AVK-FACE-MANUSCRIPT-RECEIVING/1.0.0' as const
export const MAX_MANUSCRIPT_BYTES = 512 * 1024
export const MANUSCRIPT_DECISION_REF = /^(?:OD|CC)-[A-Z0-9]+(?:-[A-Z0-9]+)*$/

export interface SlotDef { readonly slot: string; readonly order: number; readonly outlineTitle: string; readonly outlineNote: string }
export interface WorkDef { readonly work: string; readonly publicationIdentity: string; readonly title: string; readonly titleCollidesWith: readonly string[]; readonly slots: readonly SlotDef[] }
export interface ManuscriptRegister {
  readonly schema: string
  readonly version: string
  readonly works: readonly WorkDef[]
  readonly historicalSources: readonly { readonly id: string; readonly sha256: string; readonly description: string }[]
  readonly outlineSource: { readonly package: string; readonly sha256: string }
}
export const MANUSCRIPT_REGISTER: ManuscriptRegister = register as ManuscriptRegister

/** Exact payload sha256 values accepted for integrity. EMPTY: no manuscript has been delivered. */
export const MANUSCRIPT_INTEGRITY_PINS: readonly string[] = Object.freeze([])
/** Editorial decisions: { id, status, work, slots: { slot, textSha256 }[] }. EMPTY. */
export interface EditorialDecision { readonly id: string; readonly status: 'IN_FORCE' | 'SUPERSEDED' | 'REVOKED'; readonly work: string; readonly slots: readonly { readonly slot: string; readonly textSha256: string }[] }
export const MANUSCRIPT_EDITORIAL_DECISIONS: readonly EditorialDecision[] = Object.freeze([])
/** Publication releases: { id, payloadSha256, slots }. EMPTY and separate from editorial approval. */
export interface PublicationRelease { readonly id: string; readonly payloadSha256: string; readonly slots: readonly string[] }
export const MANUSCRIPT_RELEASES: readonly PublicationRelease[] = Object.freeze([])

export type SlotState = 'MISSING' | 'RECEIVED' | 'EDITORIALLY_APPROVED' | 'RELEASED'
export type ManuscriptCode =
  | 'PAYLOAD_ABSENT' | 'PAYLOAD_TOO_LARGE' | 'PAYLOAD_NOT_PINNED' | 'PAYLOAD_SHA_MISMATCH' | 'PAYLOAD_NOT_JSON'
  | 'CONTRACT_MISMATCH' | 'WORK_UNKNOWN' | 'PUBLICATION_IDENTITY_MISMATCH' | 'VERSION_INVALID' | 'VERSION_REGRESSION' | 'PROVENANCE_MISSING'
  | 'SLOT_UNKNOWN' | 'SLOT_DUPLICATE' | 'CHAPTER_BAD_SHAPE' | 'MARKUP_IN_TEXT' | 'TEXT_SHA_MISMATCH' | 'STATUS_INVALID'
  | 'OUTLINE_SUBSTITUTE' | 'HISTORICAL_TEXT_IN_CONTEMPORARY_SLOT' | 'HISTORICAL_SOURCE_UNPINNED'
export interface SlotResult { readonly slot: string; readonly order: number; readonly state: SlotState; readonly codes: readonly ManuscriptCode[] }
export interface WorkResult { readonly work: string; readonly accepted: boolean; readonly codes: readonly ManuscriptCode[]; readonly slots: readonly SlotResult[]; readonly complete: boolean; readonly renderable: readonly string[] }

export interface Gates {
  readonly pins: readonly string[]
  readonly decisions: readonly EditorialDecision[]
  readonly releases: readonly PublicationRelease[]
  /** Last accepted version of this work (version regression is refused). */
  readonly lastAcceptedVersion?: string | null
  /** sha256 of every protected historical paragraph (Founder Letter etc.); a contemporary chapter may not reuse one. */
  readonly historicalParagraphShas?: readonly string[]
}
export const DEFAULT_GATES: Gates = { pins: MANUSCRIPT_INTEGRITY_PINS, decisions: MANUSCRIPT_EDITORIAL_DECISIONS, releases: MANUSCRIPT_RELEASES, lastAcceptedVersion: null, historicalParagraphShas: [] }

const sha256 = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex')
const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/
const cmp = (a: string, b: string) => { const x = SEMVER.exec(a)!.slice(1).map(Number), y = SEMVER.exec(b)!.slice(1).map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i]! - y[i]!; return 0 }
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const isStr = (v: unknown, max: number): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= max
/** The exact text whose sha an editorial decision covers: title + "\n\n" + body paragraphs joined by "\n\n". */
export const chapterTextSha256 = (title: string, body: readonly string[]): string => sha256([title, ...body].join('\n\n'))

const missingAll = (w: WorkDef, codes: ManuscriptCode[]): WorkResult => ({ work: w.work, accepted: false, codes, slots: w.slots.map((s) => ({ slot: s.slot, order: s.order, state: 'MISSING', codes: [] })), complete: false, renderable: [] })

/** Fail-closed receiving of one work's manuscript payload. With no input (today) every slot is MISSING. */
export function receiveManuscript(work: string, input: { readonly bytes: string | null; readonly sha256: string | null } = { bytes: null, sha256: null }, gates: Gates = DEFAULT_GATES, reg: ManuscriptRegister = MANUSCRIPT_REGISTER): WorkResult {
  const w = reg.works.find((x) => x.work === work)
  if (!w) return { work, accepted: false, codes: ['WORK_UNKNOWN'], slots: [], complete: false, renderable: [] }
  if (input.bytes === null || input.sha256 === null) return missingAll(w, ['PAYLOAD_ABSENT'])
  if (typeof input.bytes !== 'string' || input.bytes.length > MAX_MANUSCRIPT_BYTES) return missingAll(w, ['PAYLOAD_TOO_LARGE'])
  if (sha256(input.bytes) !== input.sha256) return missingAll(w, ['PAYLOAD_SHA_MISMATCH'])
  if (!gates.pins.includes(input.sha256)) return missingAll(w, ['PAYLOAD_NOT_PINNED'])
  let p: Record<string, unknown>
  try { p = JSON.parse(input.bytes) } catch { return missingAll(w, ['PAYLOAD_NOT_JSON']) }
  const codes: ManuscriptCode[] = []
  if (!p || typeof p !== 'object' || p.contract !== MANUSCRIPT_CONTRACT) codes.push('CONTRACT_MISMATCH')
  if (p?.work !== w.work) codes.push('WORK_UNKNOWN')
  if (p?.publicationIdentity !== w.publicationIdentity) codes.push('PUBLICATION_IDENTITY_MISMATCH')
  if (typeof p?.version !== 'string' || !SEMVER.test(p.version)) codes.push('VERSION_INVALID')
  else if (gates.lastAcceptedVersion && SEMVER.test(gates.lastAcceptedVersion) && cmp(p.version, gates.lastAcceptedVersion) <= 0) codes.push('VERSION_REGRESSION')
  const prov = p?.provenance as Record<string, unknown> | undefined
  if (!prov || !isStr(prov.package, 200) || typeof prov.packageSha256 !== 'string' || !/^[0-9a-f]{64}$/.test(prov.packageSha256)) codes.push('PROVENANCE_MISSING')
  if (codes.length || !Array.isArray(p.chapters)) return missingAll(w, codes.length ? codes : ['CHAPTER_BAD_SHAPE'])
  const histShas = new Set(gates.historicalParagraphShas ?? [])
  const seen = new Set<string>()
  const results = new Map<string, SlotResult>()
  for (const raw of p.chapters as unknown[]) {
    const c = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
    const def = w.slots.find((s) => s.slot === c.slot)
    if (!def) { codes.push('SLOT_UNKNOWN'); continue }
    if (seen.has(def.slot)) { codes.push('SLOT_DUPLICATE'); continue }
    seen.add(def.slot)
    const sc: ManuscriptCode[] = []
    const body = Array.isArray(c.body) ? c.body : null
    if (!isStr(c.title, 200) || !body || body.length === 0 || !body.every((b) => isStr(b, 8000))) sc.push('CHAPTER_BAD_SHAPE')
    else {
      const all = [c.title as string, ...(body as string[])]
      if (all.some((t) => /<[^>]+>/.test(t))) sc.push('MARKUP_IN_TEXT')
      if (c.textSha256 !== chapterTextSha256(c.title as string, body as string[])) sc.push('TEXT_SHA_MISMATCH')
      // An outline restated is not a manuscript: the body must be more than the outline line, and not equal to it.
      const joined = norm((body as string[]).join(' '))
      if (joined === norm(def.outlineNote) || joined === norm(`${def.outlineTitle} ${def.outlineNote}`) || joined.length < 600) sc.push('OUTLINE_SUBSTITUTE')
      if (c.status === 'NEW_EDITORIAL' && (body as string[]).some((b) => histShas.has(sha256(b.trim())))) sc.push('HISTORICAL_TEXT_IN_CONTEMPORARY_SLOT')
      if (c.status === 'RECOVERED_HISTORICAL' && !reg.historicalSources.some((h) => h.id === c.historicalSource)) sc.push('HISTORICAL_SOURCE_UNPINNED')
    }
    if (c.status !== 'NEW_EDITORIAL' && c.status !== 'RECOVERED_HISTORICAL') sc.push('STATUS_INVALID')
    let state: SlotState = sc.length ? 'MISSING' : 'RECEIVED'
    if (state === 'RECEIVED' && gates.decisions.some((d) => d.status === 'IN_FORCE' && MANUSCRIPT_DECISION_REF.test(d.id) && d.work === w.work && d.slots.some((s) => s.slot === def.slot && s.textSha256 === c.textSha256))) state = 'EDITORIALLY_APPROVED'
    if (state === 'EDITORIALLY_APPROVED' && gates.releases.some((r) => r.payloadSha256 === input.sha256 && r.slots.includes(def.slot))) state = 'RELEASED'
    results.set(def.slot, { slot: def.slot, order: def.order, state, codes: sc })
  }
  const slots = w.slots.map((s) => results.get(s.slot) ?? { slot: s.slot, order: s.order, state: 'MISSING' as const, codes: [] })
  const accepted = codes.length === 0
  return { work: w.work, accepted, codes, slots: accepted ? slots : slots.map((s) => ({ ...s, state: 'MISSING' as const })), complete: accepted && slots.every((s) => s.state === 'RELEASED'), renderable: accepted ? slots.filter((s) => s.state === 'RELEASED').map((s) => s.slot) : [] }
}
