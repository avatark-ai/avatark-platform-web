// AVK-FACE-V3-FINAL-02B J07 (owner OD-J08): informational capability states. Pure.
//
// An unavailable capability is INFORMATION, never a control: it renders as text (StatusNote), not as a disabled
// or button-shaped element, is not focusable and has no action. The five states are distinct and are never
// collapsed into a generic "coming soon"; a surface names the state its capability is actually in.
export type CapabilityState = 'planned' | 'blocked' | 'unavailable' | 'restricted' | 'withdrawn'

/** Short labels, for surfaces that state the capability state without their own sentence. */
export const CAPABILITY_STATE_LABEL: Readonly<Record<CapabilityState, string>> = Object.freeze({
  planned: 'Planned experience', // designed, not yet built or opened
  blocked: 'Research in progress', // waiting on research or an upstream dependency
  unavailable: 'Not available yet', // the capability does not exist in this build
  restricted: 'Access not enabled', // exists, but access is not open to this visitor
  withdrawn: 'No longer available', // previously offered, now removed
})

/** World entry: Planned Content worlds are planned; every other non-launchable world is restricted (not open to visitors). */
export function worldEntryState(availabilityLabel: string): CapabilityState {
  return availabilityLabel === 'Planned Content' ? 'planned' : 'restricted'
}
