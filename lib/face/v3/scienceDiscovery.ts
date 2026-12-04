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
  /**
   * FINAL-02B J06 (owner OD-J05): subject classification -- what the exploration is ABOUT. Independent of the
   * epistemic class (`research`), scientific evidence, physical-method or learned-model applicability, engineering
   * readiness, operational availability and publication authority; it implies none of them.
   */
  readonly subject: string
  /** What a visitor can do today. Every exploration is a planned experience in this build. */
  readonly consumer: Extract<ExplorationClass, 'Planned experience' | 'Available consumer experience'>
  /** Research classification: null until the owner / G-SCIENCE assigns one (no source on this host). */
  readonly research: Extract<ExplorationClass, 'Research program' | 'Illustrative exploration' | 'Engineering prototype'> | null
  /** Never 'Qualified scientific evidence' without a signed G-SCIENCE artifact. */
  readonly evidence: typeof EVIDENCE_NOT_BOUND
}

/** FINAL-02B J06 (owner OD-J05 / directive section 6): the seven approved subject classifications, verbatim, by id. */
export const EXPLORATION_SUBJECT: Readonly<Record<string, string>> = Object.freeze({
  'EXP-01': 'Hydrology, water infrastructure and civilizational systems.',
  'EXP-02': 'Geothermal energy and coupled physical systems.',
  'EXP-03': 'Agricultural and industrial systems intelligence.',
  'EXP-04': 'Acoustics, physical modeling and human expression.',
  'EXP-05': 'Computational economics and scientific trust.',
  'EXP-06': 'Human-centered intelligence and digital twins.',
  'EXP-07': 'Collective modeling and participatory systems.',
})

export const EXPLORATION_STATUS: readonly ExplorationStatus[] = Object.freeze(
  V3_EXPLORATIONS.map((e) => {
    const subject = EXPLORATION_SUBJECT[e.id]
    if (!subject) throw new Error(`no approved subject classification for ${e.id}`)
    return Object.freeze({ id: e.id, title: e.title, subject, consumer: 'Planned experience' as const, research: null, evidence: EVIDENCE_NOT_BOUND })
  }),
)

/** H19 (OA-7): reference-domain descriptors, verbatim from the owner directive, keyed by atlas id. */
export const WATER_DOMAIN_DESCRIPTOR: Readonly<Record<AtlasReferenceDomain['atlasId'], string>> = Object.freeze({
  'ATLAS-WATER-001': 'Existing Netherlands infrastructure.',
  'ATLAS-WATER-002': 'Existing United States basin and infrastructure.',
  'ATLAS-WATER-003': 'Proposed Gulf of Khambhat infrastructure.',
})

/** FINAL-02B J05 (owner OD-J03, TR-16): Water Across Civilizations introduction, verbatim. */
export const WATER_INTRODUCTION =
  'Three regions. Three approaches to water. Explore how societies understand, manage and reshape their relationship with water across generations.'
/** FINAL-02B J05 (owner OD-J03, TR-16): supporting qualification, verbatim. No partnership, no causal lineage, no completion claim. */
export const WATER_QUALIFICATION =
  'A comparative research exploration of existing and proposed infrastructure. No institutional partnership or direct historical causality is implied.'
