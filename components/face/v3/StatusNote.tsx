import type { ReactNode } from 'react'
import { CAPABILITY_STATE_LABEL, type CapabilityState } from '@/lib/face/v3/capabilityStatus'

// AVK-FACE-V3-FINAL-02B J07 (OD-J08): informational status text for a capability that cannot be used. Not a control:
// a plain paragraph (no role, no tabindex, no aria-disabled, no button styling). The state is exposed as data for
// tests and styling; the visible text is the surface's own accurate sentence, or the state's short label.
export function StatusNote({ state, children }: { state: CapabilityState; children?: ReactNode }) {
  return (
    <p className={`face-v3-status face-v3-status--${state}`} data-capability-state={state}>
      <span className="face-v3-status__mark" aria-hidden="true" />
      <span>{children ?? CAPABILITY_STATE_LABEL[state]}</span>
    </p>
  )
}
