// AVK-G-BOOK-CHAIN-02 (B03): owner-approved Book availability wording (OWNER-AUTH-01 #4; PREP-01 P04 mapping).
//
// Each label belongs to ONE independent classification dimension and is defined here once. A surface states every
// dimension that applies to it with that dimension's own label, as a separate element; no label is ever used to say
// something about another dimension, and no label upgrades a state.
//
//   relationship availability  -> 'Not yet connected'   (a reader-visible relationship whose source/destination is not connected)
//   synthetic classification   -> 'Internal · synthetic' (loopback harness frames and destinations only; never consumer copy)
//   evidence binding           -> 'Evidence not bound'   (a scientific artifact or its shape is present, but no verified binding)
//   future experience          -> 'Planned Content'      (frozen G05 CPY-BADGE-01 capitalisation, read from the Face contract: C-1)
//   destination existence      -> 'Unavailable'          (the destination does not exist in this build: Q-3)
//
// Pure module. Frozen Face copy and shared availability contracts are read, never changed.
import { V3_AVAILABILITY_LABELS } from '../face/v3/copy.ts'

export const NOT_YET_CONNECTED = 'Not yet connected'
export const INTERNAL_SYNTHETIC = 'Internal · synthetic'
export const EVIDENCE_NOT_BOUND = 'Evidence not bound'
/** C-1: the frozen G05 label, verbatim (never re-cased in the Book). */
export const PLANNED_CONTENT: (typeof V3_AVAILABILITY_LABELS)[2] = V3_AVAILABILITY_LABELS[2]
export const UNAVAILABLE = 'Unavailable'

export type AvailabilityDimension = 'relationship' | 'synthetic' | 'evidence' | 'future' | 'destination'

export const BOOK_AVAILABILITY_LABELS: Readonly<Record<AvailabilityDimension, string>> = Object.freeze({
  relationship: NOT_YET_CONNECTED,
  synthetic: INTERNAL_SYNTHETIC,
  evidence: EVIDENCE_NOT_BOUND,
  future: PLANNED_CONTENT,
  destination: UNAVAILABLE,
})
