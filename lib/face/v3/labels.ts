// AVK-FACE-V3-ENG-01: plain explanations of the four G05 availability labels (CPY-BADGE-01).
// ENGINEERING-PROPOSED wording (not in the G05 copy register), deliberately minimal; owner decision V3-OD-06.
import type { V3AvailabilityLabel } from './copy.ts'

export const LABEL_EXPLANATIONS: Readonly<Record<V3AvailabilityLabel, string>> = Object.freeze({
  'Public Discovery': 'Open to visitors now.',
  'Protected Preview': 'In private preview. Not open to visitors yet.',
  'Planned Content': 'Planned. Not open to visitors yet.',
  'Illustrative Demonstration': 'An illustration of how something could work. It is not a live result.',
})

export const LABEL_EXPLANATION_STATUS = 'ENGINEERING_PROPOSED_PENDING_OWNER_APPROVAL' as const
