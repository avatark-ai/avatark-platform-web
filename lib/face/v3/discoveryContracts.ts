// AVK-FACE-V3-ENG-01 (V10): read-only G-BOOK and G-SCIENCE presentation seams.
//
// Contracts are G05 Deliverable 3 (`AVK-FACE-G-BOOK-RO-v1.0`) and Deliverable 4 (`AVK-FACE-G-SCIENCE-RO-v1.0`).
// Session B owns the book; G-SCIENCE / DT4I own scientific content. Face only DISPLAYS a validated payload,
// and in this build NO payload is supplied, so every view resolves to its truthful unavailable state.
// Nothing here invents a summary, excerpt, chapter, research question, evidence id or result.
//
// Reconciles CE01 `BookDiscovery` / `ScienceDiscovery` and CE03 `BookDiscoveryContract` /
// `ScientificGovernanceQualification` onto the G05 payload shapes (the G05 freeze is the design authority).
//
// Pure module: node --test safe.
import { slugForG05Code } from '../registry/g05Design.ts'

// ---------- G-BOOK ----------

export const BOOK_TITLE = 'The Architecture of Adaptive Becoming'
export const BOOK_ARTIFACT_ID = 'AVK-BOOK-NB-v0.1.0'

export interface BookExcerpt {
  readonly excerpt_id: string
  readonly heading: string
  readonly verbatim_text: string
  readonly clearance_status: string
}

export interface FaceV3BookDiscoveryPayload {
  readonly contract_version: string
  readonly source_lane: string
  readonly source_artifact_id: string
  readonly provenance: { readonly editorial_authority: string; readonly verified_at: string; readonly checksum_sha256: string }
  readonly book_metadata: {
    readonly canonical_title: string
    readonly manuscript_status: string
    readonly public_availability: string
    readonly approved_summary: string
    readonly approved_excerpts: readonly BookExcerpt[]
  }
  readonly living_companion: { readonly enabled: boolean; readonly status: string; readonly entry_url: string | null; readonly limitation_notice: string }
}

export type BookView =
  | { readonly kind: 'unavailable'; readonly title: string; readonly badge: 'Manuscript In Development'; readonly notice: string }
  | { readonly kind: 'bound'; readonly title: string; readonly badge: 'Manuscript In Development'; readonly summary: string; readonly excerpts: readonly { heading: string; text: string }[]; readonly companionAvailable: false }

export const BOOK_SOURCE_NOTICE = 'Book details will appear here once they are released by the book’s editorial team.'

const SHA256 = /^[0-9a-f]{64}$/
const isIso = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v) && !Number.isNaN(Date.parse(v))
const isPlaceholder = (v: string) => /<[^>]*>/.test(v)
const text = (v: unknown, max: number) => typeof v === 'string' && v.trim().length > 0 && v.length <= max && !isPlaceholder(v)

/** G05 §3.3: an absent, unverified or malformed manifest yields the frozen title + badge + notice only. */
export function resolveBookView(payload: unknown): BookView {
  const unavailable: BookView = { kind: 'unavailable', title: BOOK_TITLE, badge: 'Manuscript In Development', notice: BOOK_SOURCE_NOTICE }
  if (!payload || typeof payload !== 'object') return unavailable
  const p = payload as FaceV3BookDiscoveryPayload
  if (p.contract_version !== 'AVK-FACE-G-BOOK-RO-v1.0' || p.source_lane !== 'G-BOOK' || p.source_artifact_id !== BOOK_ARTIFACT_ID) return unavailable
  if (!p.provenance || p.provenance.editorial_authority !== 'Session B / G-BOOK' || !SHA256.test(String(p.provenance.checksum_sha256)) || !isIso(p.provenance.verified_at)) return unavailable
  const m = p.book_metadata
  if (!m || m.canonical_title !== BOOK_TITLE || !text(m.approved_summary, 2000)) return unavailable
  const excerpts = Array.isArray(m.approved_excerpts)
    ? m.approved_excerpts
        .filter((e) => e && e.clearance_status === 'approved_for_public_face' && text(e.excerpt_id, 80) && text(e.heading, 200) && text(e.verbatim_text, 4000))
        .map((e) => ({ heading: e.heading, text: e.verbatim_text }))
    : []
  // The Living Companion stays unavailable until a separately approved destination exists (no entry_url is honoured).
  return { kind: 'bound', title: BOOK_TITLE, badge: 'Manuscript In Development', summary: m.approved_summary, excerpts, companionAvailable: false }
}

// ---------- G-SCIENCE ----------

export type InfrastructureClass = 'historical_and_existing' | 'existing_basin' | 'proposed_infrastructure'

export interface AtlasReferenceDomain {
  readonly atlasId: 'ATLAS-WATER-001' | 'ATLAS-WATER-002' | 'ATLAS-WATER-003'
  readonly title: string
  readonly classification: InfrastructureClass
  /** The `connected_worlds` numbers exactly as G05 writes them (G05 numbering, NOT WorldK codes). */
  readonly g05ConnectedWorlds: readonly string[]
  /** Resolved WorldK slugs (via lib/face/registry/g05Design.ts). */
  readonly connectedWorldSlugs: readonly string[]
}

const domain = (atlasId: AtlasReferenceDomain['atlasId'], title: string, classification: InfrastructureClass, g05ConnectedWorlds: string[]): AtlasReferenceDomain => ({
  atlasId, title, classification, g05ConnectedWorlds,
  connectedWorldSlugs: g05ConnectedWorlds.map((c) => {
    const s = slugForG05Code(c)
    if (!s) throw new Error(`G05 world ${c} has no WorldK slug`)
    return s
  }),
})

// G05 Deliverable 4 §4.2 atlas_reference_domains, verbatim ids/titles/classes/connected_worlds. G05 W06 is
// Living Frontier (Colorado / Southwest), which WorldK numbers W08 -- the reason numbers are resolved, not reused.
export const WATER_DOMAINS: readonly AtlasReferenceDomain[] = Object.freeze([
  domain('ATLAS-WATER-001', 'Afsluitdijk, Netherlands', 'historical_and_existing', ['W03', 'W11']),
  domain('ATLAS-WATER-002', 'Colorado River, United States', 'existing_basin', ['W06', 'W11']),
  domain('ATLAS-WATER-003', 'Kalpasar, India', 'proposed_infrastructure', ['W03', 'W11', 'W13']),
])

export const CLASSIFICATION_LABEL: Readonly<Record<InfrastructureClass, string>> = Object.freeze({
  historical_and_existing: 'Historical & Existing Infrastructure',
  existing_basin: 'Existing Basin Infrastructure',
  proposed_infrastructure: 'Proposed Infrastructure',
})

/** G05 §1.2 item 8: the five W13 Living Engine stages. Stages 4 and 5 are INACTIVE until a real solver is bound. */
export const ENGINE_STAGES: readonly { readonly n: number; readonly name: string; readonly state: string }[] = Object.freeze([
  { n: 1, name: 'Physical-Method Qualification', state: 'Declared envelope only' },
  { n: 2, name: 'Learned-Model Qualification', state: 'Declared envelope only' },
  { n: 3, name: 'Candidate Method Selection', state: 'Operator selected, or abstain' },
  { n: 4, name: 'Execution', state: 'Inactive. No live computational solver is attached.' },
  { n: 5, name: 'Independent Evaluation', state: 'Inactive. No independent calculation has been supplied.' },
])

export interface ScienceView {
  readonly bound: false
  readonly notice: string
  readonly domains: readonly AtlasReferenceDomain[]
}

export const SCIENCE_SOURCE_NOTICE = 'Research details will appear here once they are reviewed and released by the AvatarK research team. No results are shown before then.'

/**
 * G05 §4: Face never shows results, residuals or validation claims without a signed G-SCIENCE artifact. No
 * artifact verifier exists on this lineage, so even a well-formed payload is NOT bound in this build.
 */
export function resolveScienceView(payload: unknown): ScienceView {
  void payload // accepted for contract shape only; deliberately never bound in this build
  return { bound: false, notice: SCIENCE_SOURCE_NOTICE, domains: WATER_DOMAINS }
}
