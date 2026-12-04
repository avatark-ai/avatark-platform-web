// AVK-FACE-V3-FINAL-02B J19: Living Passport continuity -- ONE continuing journey across four domains.
// Pure model; node --test safe. Nothing here reads or writes storage, calls a network, or persists anything.
// AVK-FACE-V3-FINAL-03 K09 (owner CD-J19-1): presented on My Journey (components/face/passport/Continuity.tsx) with the
// approved copy below. A domain whose source is not connected in this build shows the approved unavailable status for
// every visitor (checked before the principal state: nothing is enabled, so nothing else is true).
//
//   My Worlds          <- Platform Passport summary (PassportSummaryV0: continue + places), via the Identity broker
//   My Reading         <- the Book reader (G-BOOK)                 -- unavailable in Face (bookDiscovery 'my-reading')
//   My Investigations  <- the Scientific Atlas / Laboratory        -- unavailable in Face (scienceDiscovery 'investigations')
//   My Experiences     <- CinemaK / StreamK viewing history         -- no contract exists
//
// Invariants (each is a test in continuity.test.ts):
//   * one journey, four SEPARATE sources: an entry is shown only in the domain whose source supplied it. Nothing is
//     copied, merged or re-homed between domains (no merged store);
//   * no silent capture: anonymous visitors get discovery only, even if a source supplied data; an authenticated
//     visitor without recorded consent gets 'consent-required', never entries;
//   * fail closed: a failed source is 'storage-failed' for that domain only; no fallback to another domain's data
//     or to a local copy;
//   * no silent migration: a saved anchor whose destination is no longer a known Face destination keeps its label
//     with `destination: null` ('unavailable saved destination'); a historical reading anchor stays marked historical
//     and is never re-mapped to a newer edition;
//   * explicit return only: `continueTo` returns a validated Face path for an explicit action; nothing redirects;
//   * no hosted persistence: this module has no storage or fetch; availability comes from build constants.
import { BOOK_DESTINATIONS } from '../v3/bookDiscovery.ts'
import { SCIENCE_DESTINATIONS } from '../v3/scienceDiscovery.ts'
import { UNAVAILABLE } from '../../book/availabilityLabels.ts'
import { faceReturnPath } from '../identity/returnPath.ts'
import type { PassportState } from './model.ts'

export type JourneyDomain = 'worlds' | 'reading' | 'investigations' | 'experiences'

export interface JourneyDomainSpec {
  readonly id: JourneyDomain
  readonly name: string
  /** Owner-approved description (CD-J19-1). */
  readonly description: string
  /** The single system of record for this domain. */
  readonly source: 'platform-passport' | 'book-reader' | 'scientific-atlas' | 'cinemak-streamk-history'
}

export const JOURNEY_DOMAINS: readonly JourneyDomainSpec[] = Object.freeze([
  { id: 'worlds', name: 'My Worlds', description: 'Return to worlds and places that become meaningful to you.', source: 'platform-passport' },
  { id: 'reading', name: 'My Reading', description: 'Continue your intellectual journey through the Book.', source: 'book-reader' },
  { id: 'investigations', name: 'My Investigations', description: 'Revisit scientific questions, discoveries and explorations.', source: 'scientific-atlas' },
  { id: 'experiences', name: 'My Experiences', description: 'Return to cinematic and creative experiences.', source: 'cinemak-streamk-history' },
].map((d) => Object.freeze(d)) as JourneyDomainSpec[])

/** Owner-approved presentation copy (FINAL-03 CD-J19-1). */
export const CONTINUITY_COPY = Object.freeze({
  heading: 'One continuing journey.',
  supporting: 'Your worlds, discoveries, reading and experiences — connected as your journey unfolds.',
  unavailable: 'Personal continuity not yet enabled.',
})

/** Whether each domain's source is connected in this build. Derived from build constants, never from data. */
export function buildDomainAvailability(brokerConnected: boolean): Readonly<Record<JourneyDomain, boolean>> {
  const reading = BOOK_DESTINATIONS.find((d) => d.id === 'my-reading')
  const investigations = SCIENCE_DESTINATIONS.find((d) => d.id === 'investigations')
  return Object.freeze({
    worlds: brokerConnected,
    reading: Boolean(reading) && reading!.label !== UNAVAILABLE,
    investigations: Boolean(investigations) && investigations!.availability !== UNAVAILABLE,
    experiences: false, // no CinemaK/StreamK viewing-history contract exists
  })
}

export interface JourneyAnchor {
  readonly domain: JourneyDomain
  /** Opaque reference owned by the source system (never a URL, never personal data). */
  readonly ref: string
  readonly label: string
  /** Where continuing would lead inside Face, as the source recorded it. */
  readonly destination: string
  /** A reading anchor recorded against an earlier edition; shown as historical, never re-mapped. */
  readonly historical?: boolean
}

export type SourceResult =
  | { readonly kind: 'ok'; readonly anchors: readonly JourneyAnchor[] }
  | { readonly kind: 'failed' }
  | { readonly kind: 'absent' }

export type Consent = 'granted' | 'absent' | 'unknown'

export interface ContinuityContext {
  readonly state: PassportState
  readonly consent: Consent
  readonly available: Readonly<Record<JourneyDomain, boolean>>
  readonly sources: Readonly<Partial<Record<JourneyDomain, SourceResult>>>
}

export interface ResolvedAnchor {
  readonly ref: string
  readonly label: string
  /** Validated Face path, or null when the saved destination is no longer a known Face destination. */
  readonly destination: string | null
  readonly historical: boolean
}

export type DomainView =
  | { readonly domain: JourneyDomain; readonly state: 'discovery' }
  | { readonly domain: JourneyDomain; readonly state: 'expired' | 'restricted' | 'consent-required' | 'unavailable' | 'storage-failed' | 'empty' }
  | { readonly domain: JourneyDomain; readonly state: 'entries'; readonly anchors: readonly ResolvedAnchor[]; readonly rejected: number }

const NOT_A_DESTINATION = '\u0000' // fallback sentinel: faceReturnPath never returns it for a valid path

function resolveAnchor(a: JourneyAnchor): ResolvedAnchor {
  const p = faceReturnPath(a.destination, NOT_A_DESTINATION)
  return Object.freeze({ ref: a.ref, label: a.label, destination: p === NOT_A_DESTINATION ? null : p, historical: a.historical === true })
}

function resolveDomain(spec: JourneyDomainSpec, ctx: ContinuityContext): DomainView {
  const domain = spec.id
  // FINAL-03 K09: a source that is not connected in this build is unavailable for everyone (no data either way).
  if (!ctx.available[domain]) return { domain, state: 'unavailable' }
  if (ctx.state === 'anonymous') return { domain, state: 'discovery' }
  if (ctx.state === 'expired') return { domain, state: 'expired' }
  if (ctx.state === 'not-permitted') return { domain, state: 'restricted' }
  if (ctx.consent !== 'granted') return { domain, state: 'consent-required' }
  if (ctx.state === 'projection-unavailable') return { domain, state: 'storage-failed' }
  const src = ctx.sources[domain]
  if (!src || src.kind === 'absent') return { domain, state: 'empty' }
  if (src.kind === 'failed') return { domain, state: 'storage-failed' }
  const own = src.anchors.filter((a) => a.domain === domain)
  if (own.length === 0) return { domain, state: 'empty' }
  return { domain, state: 'entries', anchors: Object.freeze(own.map(resolveAnchor)), rejected: src.anchors.length - own.length }
}

/** The one continuing journey: four domain views, each from its own source only. */
export function resolveContinuity(ctx: ContinuityContext): readonly DomainView[] {
  return Object.freeze(JOURNEY_DOMAINS.map((d) => Object.freeze(resolveDomain(d, ctx))))
}

/** Explicit continue action: the validated Face path, or null (stay where you are). Never a redirect by itself. */
export function continueTo(anchor: ResolvedAnchor): string | null {
  return anchor.destination
}
