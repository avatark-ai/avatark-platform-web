// AVK-FACE-V3-FINAL-02A H17-H19: Scientific Intelligence information architecture (owner OA-6, OA-7). Pure.
//
// Five destinations with explicit, honest states. Nothing here binds, runs or claims scientific evidence: the only
// science projection remains resolveScienceView (discoveryContracts.ts), which never binds without a signed
// G-SCIENCE artifact. No destination is a link: none exists as a route in this build.
import { EVIDENCE_NOT_BOUND, PLANNED_CONTENT, UNAVAILABLE } from '../../book/availabilityLabels.ts'
import { V3_EXPLORATIONS } from './copy.ts'
import type { AtlasReferenceDomain } from './discoveryContracts.ts'

export type ScienceDestinationId = 'atlas' | 'explorer' | 'laboratory' | 'evidence' | 'investigations'

export interface ScienceDestination {
  readonly id: ScienceDestinationId
  readonly name: string
  /** Destination existence / future-experience label (one dimension). */
  readonly availability: string
  /** Evidence-binding label (a separate dimension), or null where no evidence is involved. */
  readonly evidence: string | null
}

/** OA-6: the five destinations, in the approved order. */
export const SCIENCE_DESTINATIONS: readonly ScienceDestination[] = Object.freeze([
  { id: 'atlas', name: 'Scientific Atlas', availability: PLANNED_CONTENT, evidence: EVIDENCE_NOT_BOUND },
  { id: 'explorer', name: 'Physical Systems Explorer', availability: UNAVAILABLE, evidence: null },
  { id: 'laboratory', name: 'Computational Laboratory', availability: PLANNED_CONTENT, evidence: EVIDENCE_NOT_BOUND },
  { id: 'evidence', name: 'Evidence Library', availability: UNAVAILABLE, evidence: EVIDENCE_NOT_BOUND },
  { id: 'investigations', name: 'My Investigations', availability: UNAVAILABLE, evidence: null },
])

/** H18: the classes an Applied Exploration can hold. A class is assigned only from an authoritative source. */
export const EXPLORATION_CLASSES = Object.freeze([
  'Research program', 'Illustrative exploration', 'Engineering prototype', 'Qualified scientific evidence', 'Available consumer experience', 'Planned experience',
] as const)
export type ExplorationClass = (typeof EXPLORATION_CLASSES)[number]

export interface ExplorationStatus {
  readonly id: string
  readonly title: string
  /** What a visitor can do today. Every exploration is a planned experience in this build. */
  readonly consumer: Extract<ExplorationClass, 'Planned experience' | 'Available consumer experience'>
  /** Research classification: null until the owner / G-SCIENCE assigns one (no source on this host). */
  readonly research: Extract<ExplorationClass, 'Research program' | 'Illustrative exploration' | 'Engineering prototype'> | null
  /** Never 'Qualified scientific evidence' without a signed G-SCIENCE artifact. */
  readonly evidence: typeof EVIDENCE_NOT_BOUND
}

export const EXPLORATION_STATUS: readonly ExplorationStatus[] = Object.freeze(
  V3_EXPLORATIONS.map((e) => Object.freeze({ id: e.id, title: e.title, consumer: 'Planned experience' as const, research: null, evidence: EVIDENCE_NOT_BOUND })),
)

/** H19 (OA-7): reference-domain descriptors, verbatim from the owner directive, keyed by atlas id. */
export const WATER_DOMAIN_DESCRIPTOR: Readonly<Record<AtlasReferenceDomain['atlasId'], string>> = Object.freeze({
  'ATLAS-WATER-001': 'Existing Netherlands infrastructure.',
  'ATLAS-WATER-002': 'Existing United States basin and infrastructure.',
  'ATLAS-WATER-003': 'Proposed Gulf of Khambhat infrastructure.',
})

/** H19: comparative framing. No partnership, no causal lineage, no completion claim. */
export const WATER_FRAMING =
  'Three water systems, compared side by side as research context. No partnership and no direct historical connection between them is implied.'
