// AVK-FACE-V3-FINAL-02A H14/H15: Book discovery boundary (owner OA-10). Pure: node --test safe.
//
// Decides whether a G-BOOK RO-v1.0 discovery payload may bind, WITHOUT changing the RO-v1.0 contract: the final
// projection is still the unchanged resolveBookView (discoveryContracts.ts). Gates, in order, each fail-closed to
// the frozen `unavailable` view:
//   1. presence and size;   2. integrity pin (exact payload bytes, code-constant allowlist, EMPTY);
//   3. JSON;   4. contract (RO-v1.0 only);   5. artifact pin (no successor without authorisation);
//   6. historical refusals (payloads whose provenance names a refused editorial package);
//   7. editorial release approval (a SEPARATE allowlist, EMPTY): integrity never establishes editorial approval;
//   8. resolveBookView itself (authority, title, summary, excerpt clearance).
// No manuscript, excerpt or restricted registry content exists in Face. Reader, Companion and My Reading stay
// unavailable whatever a payload says (resolveBookView never honours entry_url; companionAvailable is false).
import { BOOK_ARTIFACT_ID, BOOK_TITLE, resolveBookView, type BookView } from './discoveryContracts.ts'
import { PLANNED_CONTENT, UNAVAILABLE } from '../../book/availabilityLabels.ts'

export const BOOK_RO_CONTRACT = 'AVK-FACE-G-BOOK-RO-v1.0' as const
export const MAX_BOOK_PAYLOAD_BYTES = 64 * 1024

/** OA-10 / H15: the Book identity, verbatim (the RO-v1.0 canonical title stays BOOK_TITLE). */
export const BOOK_IDENTITY = Object.freeze({
  series: 'AI × Physics',
  title: BOOK_TITLE,
  subtitle: 'From Scientific Intelligence to Persistent Living Worlds',
} as const)

export type BookDestinationId = 'book' | 'read' | 'companion' | 'learning' | 'my-reading'
/** H15: the five planned Book destinations and their honest states (G-BOOK owner-approved availability wording). */
export const BOOK_DESTINATIONS: readonly { readonly id: BookDestinationId; readonly name: string; readonly label: string }[] = Object.freeze([
  { id: 'book', name: 'The Book', label: 'Manuscript In Development' },
  { id: 'read', name: 'Read', label: UNAVAILABLE },
  { id: 'companion', name: 'Living Companion', label: UNAVAILABLE },
  { id: 'learning', name: 'Learning & Research', label: PLANNED_CONTENT },
  { id: 'my-reading', name: 'My Reading', label: UNAVAILABLE },
])

/** Exact payload-byte sha256 values whose integrity is pinned. EMPTY: no discovery payload has been delivered. */
export const BOOK_DISCOVERY_INTEGRITY_PINS: readonly string[] = Object.freeze([])
/** Payload sha256 values released by the independent editorial authority. EMPTY, and separate from integrity. */
export const BOOK_EDITORIAL_RELEASE_APPROVALS: readonly string[] = Object.freeze([])
/**
 * Editorial packages refused by the G-BOOK admission protocol (digests from the CHAIN-03A / CHAIN-03B reports; the
 * packages themselves are restricted and are not read here). A payload naming one of them as provenance is refused.
 */
export const HISTORICAL_REFUSALS: Readonly<Record<string, string>> = Object.freeze({
  '9b31394cd28a5ef0bc5e5ba1e0ee3ced8b1e18e23f5a1982007c1fdb0d85da70': 'AVK-BOOK-BR-GBOOK-BINDING-HANDOFF-PARTIAL-v0.4.0 (B10 A5 record-schema-unknown)',
  '972cbfdb354b24ed7462a051cdb3191fc523652d6db1548279f8fbc220b10216': 'AVK-BOOK-BR-GBOOK-BINDING-HANDOFF-PARTIAL-v0.5.0 (B10 A5; candidate profile K6)',
})

export type BookDiscoveryStatus =
  | 'absent' | 'oversize' | 'unpinned-digest' | 'malformed' | 'unknown-schema' | 'successor-unauthorized'
  | 'historical-refusal' | 'editorial-release-not-approved' | 'contract-refused' | 'bound'

export interface BookDiscoveryResult {
  readonly status: BookDiscoveryStatus
  readonly view: BookView
  /** Excerpts present in a bound payload but withheld by clearance (never rendered). */
  readonly withheldExcerpts: number
}

export interface BookDiscoveryGates {
  readonly integrityPins: readonly string[]
  readonly editorialApprovals: readonly string[]
}

const DEFAULT_GATES: BookDiscoveryGates = Object.freeze({ integrityPins: BOOK_DISCOVERY_INTEGRITY_PINS, editorialApprovals: BOOK_EDITORIAL_RELEASE_APPROVALS })
const SHA = /^[0-9a-f]{64}$/
const refuse = (status: BookDiscoveryStatus): BookDiscoveryResult => ({ status, view: resolveBookView(null), withheldExcerpts: 0 })

export function evaluateBookDiscovery(
  input: { readonly bytes: string | null; readonly size: number; readonly sha256: string | null },
  gates: BookDiscoveryGates = DEFAULT_GATES,
): BookDiscoveryResult {
  if (input.bytes === null || input.sha256 === null) return refuse('absent')
  if (input.size > MAX_BOOK_PAYLOAD_BYTES) return refuse('oversize')
  if (!SHA.test(input.sha256) || !gates.integrityPins.includes(input.sha256)) return refuse('unpinned-digest')
  let p: unknown
  try { p = JSON.parse(input.bytes) } catch { return refuse('malformed') }
  if (!p || typeof p !== 'object' || Array.isArray(p)) return refuse('malformed')
  const o = p as { contract_version?: unknown; source_artifact_id?: unknown; provenance?: { checksum_sha256?: unknown }; book_metadata?: { approved_excerpts?: unknown } }
  if (o.contract_version !== BOOK_RO_CONTRACT) return refuse('unknown-schema')
  if (o.source_artifact_id !== BOOK_ARTIFACT_ID) return refuse('successor-unauthorized')
  const prov = o.provenance?.checksum_sha256
  if (typeof prov === 'string' && Object.prototype.hasOwnProperty.call(HISTORICAL_REFUSALS, prov)) return refuse('historical-refusal')
  if (!gates.editorialApprovals.includes(input.sha256)) return refuse('editorial-release-not-approved')
  const view = resolveBookView(p)
  if (view.kind !== 'bound') return refuse('contract-refused')
  const supplied = Array.isArray(o.book_metadata?.approved_excerpts) ? (o.book_metadata!.approved_excerpts as unknown[]).length : 0
  return { status: 'bound', view, withheldExcerpts: Math.max(0, supplied - view.excerpts.length) }
}
