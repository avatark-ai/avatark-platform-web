// AVK-FACE-V2-C02-2: the ONLY descriptive world copy Face V2 may show (owner OD-05).
//
// Every entry references an owner-approved, sha-pinned V1-I copy id. The text is read from the V1-I
// register at render time, so lib/content/institutionalCopy.test.ts / unificationCopy.test.ts stay the
// single authority. A world without an entry shows its verified name and availability only. Gemini
// premises, regions, quotes and titles are never used.
import { APPROVED_COPY, type ApprovedCopyId } from '../../content/institutionalCopy.ts'
import type { WorldCode } from '../registry/catalogue.ts'

export interface ApprovedWorldCopy {
  /** One-line summary (cards). */
  readonly summaryId: ApprovedCopyId
  /** Longer description (detail page). */
  readonly descriptionId?: ApprovedCopyId
}

export const APPROVED_WORLD_COPY: Readonly<Partial<Record<WorldCode, ApprovedWorldCopy>>> = Object.freeze({
  // "A forested river valley, being built as the first Persistent Living World."
  // "Living Forest is the first world in development for WorldK. It is being designed around a forested
  //  river valley, its waters and seasons, and the life that depends on them."
  W01: { summaryId: 'AVK-FR-022', descriptionId: 'AVK-FR-023' },
})

/** "No Living World is open to visitors yet." (V1-I AVK-FR-026) */
export const NO_WORLD_OPEN_ID: ApprovedCopyId = 'AVK-FR-026'

export function worldSummary(code: WorldCode): string | null {
  const c = APPROVED_WORLD_COPY[code]
  return c ? APPROVED_COPY[c.summaryId] : null
}

export function worldDescription(code: WorldCode): string | null {
  const c = APPROVED_WORLD_COPY[code]
  return c?.descriptionId ? APPROVED_COPY[c.descriptionId] : null
}

export function approvedCopy(id: ApprovedCopyId): string {
  return APPROVED_COPY[id]
}
