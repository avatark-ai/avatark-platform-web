// AVK-FACE-V3-ENG-01 (V09/V12): identity transition, redaction and stale-destination prevention.
//
// Server-side identity authority is UNCHANGED: the principal is resolved per request on the server
// (lib/face/identity/server.ts) and the broker boundary stays closed (BROKER_INTEGRATION_ENABLED = false).
// This module is the presentation-side state model any V3 client island must use when it holds journey
// state across navigations. It reconciles:
//   * CE01 `JourneyState` / navigate / requestEntry / redact / consumeDestination (positional W-ids), and
//   * CE03 `transitionIdentityPresentationState` / `projectPassportSummary` / `createAsyncRequestGuard`.
// Corrections over both candidates:
//   * Destinations are WorldK slugs validated against the catalogue (CE01/CE03 accepted any W01..W15 id,
//     and G05 numbering conflicts with WorldK for six worlds).
//   * An identity SWITCH (subject A -> subject B without an anonymous step) is a transition in its own right:
//     CE03 compared only status, so authenticated-returning -> authenticated-returning for a different person
//     kept the earlier person's continuation intent. Here any subject change drops everything personal.
//   * `unknown` (projection unreadable / not permitted) is explicit and redacts like expiry.
//   * Checkpoints arriving from a request started under an older generation are discarded.
//
// Pure module: node --test safe.
import { worldBySlug } from '../registry/catalogue.ts'

export type V3IdentityStatus = 'anonymous' | 'authenticated-empty' | 'authenticated-returning' | 'session-expired' | 'unknown'

/** Minimal, already-authorised checkpoint summary (Platform visitor projection; never ids or coordinates). */
export interface CheckpointSummary {
  readonly worldSlug: string
  readonly placeLabel: string
  readonly savedAtIso: string
}

export interface JourneyPresentationState {
  readonly status: V3IdentityStatus
  /** Opaque, server-issued pseudonymous subject handle; null when not authenticated. Never rendered. */
  readonly subject: string | null
  readonly generation: number
  /** A destination the visitor asked for in THIS flow; consumed once, cleared on navigation. */
  readonly pendingDestination: string | null
  readonly checkpoints: readonly CheckpointSummary[]
}

export const INITIAL_JOURNEY_STATE: JourneyPresentationState = Object.freeze({
  status: 'anonymous',
  subject: null,
  generation: 0,
  pendingDestination: null,
  checkpoints: Object.freeze([]) as readonly CheckpointSummary[],
})

const isAuthenticated = (s: V3IdentityStatus) => s === 'authenticated-empty' || s === 'authenticated-returning'

/** A slug the catalogue knows, or null. Never falls back to the flagship (G05 X-5 / G04 W99 rule). */
export function validDestination(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 64) return null
  if (!/^[a-z0-9-]+$/.test(raw)) return null
  return worldBySlug(raw)?.slug ?? null
}

export type DestinationRequest = { readonly ok: true; readonly state: JourneyPresentationState } | { readonly ok: false; readonly state: JourneyPresentationState; readonly message: string }

/** ENG-FACE-03: an unknown destination is rejected with an explicit message AND clears any older one. */
export function requestDestination(s: JourneyPresentationState, raw: unknown): DestinationRequest {
  const slug = validDestination(raw)
  if (slug === null) {
    return { ok: false, state: { ...s, pendingDestination: null }, message: 'That world is not one of the fifteen Living Worlds.' }
  }
  return { ok: true, state: { ...s, pendingDestination: slug } }
}

/** ENG-FACE-02 / ENG-FACE-06: ordinary navigation drops the pending destination and keeps checkpoints. */
export function navigateAway(s: JourneyPresentationState): JourneyPresentationState {
  return s.pendingDestination === null ? s : { ...s, pendingDestination: null }
}

/** Consume the destination once. Only an authenticated visitor's destination is returned. */
export function consumeDestination(s: JourneyPresentationState): { destination: string | null; state: JourneyPresentationState } {
  const destination = isAuthenticated(s.status) ? validDestination(s.pendingDestination) : null
  return { destination, state: { ...s, pendingDestination: null } }
}

export interface TransitionInput {
  readonly status: V3IdentityStatus
  readonly subject?: string | null
  readonly checkpoints?: readonly CheckpointSummary[]
}

/**
 * Every identity transition bumps the generation. Personal data (checkpoints, pending destination) survives
 * only a refresh of the SAME authenticated subject; logout, expiry, unknown and any subject change clear it.
 */
export function transitionIdentity(prev: JourneyPresentationState, next: TransitionInput): JourneyPresentationState {
  const generation = prev.generation + 1
  if (!isAuthenticated(next.status)) {
    return { status: next.status, subject: null, generation, pendingDestination: null, checkpoints: [] }
  }
  const subject = typeof next.subject === 'string' && next.subject.length > 0 ? next.subject : null
  if (subject === null) {
    // An "authenticated" claim without a subject is not trusted: treat as unknown.
    return { status: 'unknown', subject: null, generation, pendingDestination: null, checkpoints: [] }
  }
  const sameSubject = isAuthenticated(prev.status) && prev.subject === subject
  const checkpoints = next.status === 'authenticated-returning' ? sanitiseCheckpoints(next.checkpoints ?? []) : []
  return {
    status: checkpoints.length > 0 ? 'authenticated-returning' : 'authenticated-empty',
    subject,
    generation,
    pendingDestination: sameSubject ? validDestination(prev.pendingDestination) : null,
    checkpoints,
  }
}

/** Apply checkpoints fetched by a request; discarded unless issued in the current generation for the same subject. */
export function applyCheckpoints(s: JourneyPresentationState, issuedGeneration: number, subject: string | null, checkpoints: readonly CheckpointSummary[]): JourneyPresentationState {
  if (issuedGeneration !== s.generation || !isAuthenticated(s.status) || subject === null || subject !== s.subject) return s
  const clean = sanitiseCheckpoints(checkpoints)
  return { ...s, status: clean.length > 0 ? 'authenticated-returning' : 'authenticated-empty', checkpoints: clean }
}

/** What My Journey may show. Expired and unknown sessions show nothing personal. */
export function visibleCheckpoints(s: JourneyPresentationState): readonly CheckpointSummary[] {
  return s.status === 'authenticated-returning' ? s.checkpoints : []
}

function sanitiseCheckpoints(items: readonly CheckpointSummary[]): CheckpointSummary[] {
  const out: CheckpointSummary[] = []
  for (const c of items) {
    if (!c || validDestination(c.worldSlug) === null) continue
    if (typeof c.placeLabel !== 'string' || c.placeLabel.length === 0 || c.placeLabel.length > 120) continue
    if (typeof c.savedAtIso !== 'string' || Number.isNaN(Date.parse(c.savedAtIso))) continue
    out.push({ worldSlug: c.worldSlug, placeLabel: c.placeLabel, savedAtIso: c.savedAtIso })
  }
  return out
}
