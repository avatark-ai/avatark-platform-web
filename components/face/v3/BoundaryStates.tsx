// AVK-FACE-V3-ENG-01 (V07): loading / empty / unavailable / error states. Server-safe (no hooks).
// Adapted from CE03 src/components/states/BoundaryStates.tsx onto the existing scoped .face styles.
// Changes vs CE03: no internal jargon ("Source Binding Pending", "read-only discovery data") on consumer
// surfaces (G05 ENG-FACE-08); the unavailable badge uses only the G05 CPY-BADGE-01 vocabulary.
import type { ReactNode } from 'react'
import type { V3AvailabilityLabel } from '@/lib/face/v3/copy'

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="face-panel face-v3-state">
      <p className="face-body">{label}</p>
    </div>
  )
}

export function EmptyState({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="face-panel face-v3-state">
      <h3 className="face-h3">{title}</h3>
      <div className="face-body">{children}</div>
    </div>
  )
}

export function UnavailableState({ title, badge, headingLevel = 3, headingId, children }: { title: string; badge: V3AvailabilityLabel | 'Manuscript In Development'; headingLevel?: 2 | 3; headingId?: string; children: ReactNode }) {
  const H = headingLevel === 2 ? 'h2' : 'h3'
  return (
    <div className="face-panel face-v3-state face-v3-state--unavailable">
      <div className="face-v3-state__head">
        <H id={headingId} className="face-h3">{title}</H>
        <span className="face-v3-badge">{badge}</span>
      </div>
      <div className="face-body">{children}</div>
    </div>
  )
}

export function ErrorState({ title = 'Something went wrong', message }: { title?: string; message: string }) {
  return (
    <div role="alert" className="face-panel face-v3-state face-v3-state--error">
      <strong>{title}</strong>
      <p className="face-body">{message}</p>
    </div>
  )
}
