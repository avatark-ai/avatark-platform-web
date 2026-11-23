// AVK-FACE-V2-C02-7: Living Passport read model (C01-F §2-§5). Pure; node --test safe.
//
// Ownership contract (owner C02 §9):
//   AvatarK Platform owns visitor continuity (migrations 037/039/040, visitor-projection v1).
//   WorldK renders the immersive experience and stores nothing.
//   Face V2 only DISPLAYS minimal authorised summaries -- it writes nothing, persists nothing in the
//   browser, and offers no checkpoint save (no authoritative checkpoint API exists).
import type { WorldCode } from '../registry/catalogue.ts'
import { WORLDS, worldByCode } from '../registry/catalogue.ts'
import { resolveAvailability } from '../registry/availability.ts'
import { FEATURED_WORLDS, relatedWorlds } from '../content/discovery.ts'
import type { FacePrincipal } from '../identity/adapter.ts'

/** PassportSummary v0 (C01-F §2). Never contains an id, journal text, coordinates or other people's data. */
export interface PassportSummaryV0 {
  readonly contract: 'passport-summary/0'
  readonly generatedAt: string
  /** True when this summary is local fixture data, never real visitor data. */
  readonly fixture: boolean
  readonly continue: readonly ContinueEntry[]
  readonly places: readonly PlaceEntry[]
  readonly memories: { readonly available: false; readonly reason: 'NO_STORE' }
}

export interface ContinueEntry {
  readonly worldCode: WorldCode
  readonly lastSeenAt: string | null
  readonly lastPlaceLabel: string | null
  /** Server-computed; null unless an approved public WorldK destination exists. Never from client input. */
  readonly resumeHref: string | null
  readonly resumable: boolean
  readonly notResumableReason: 'WORLD_NOT_OPEN' | 'NOT_PERMITTED' | null
}

export interface PlaceEntry {
  readonly worldCode: WorldCode
  readonly label: string
}

export type SummaryResult =
  | { readonly kind: 'ok'; readonly summary: PassportSummaryV0 }
  | { readonly kind: 'unavailable' }
  | { readonly kind: 'not-permitted' }

export type PassportState = 'anonymous' | 'authenticated-empty' | 'returning' | 'expired' | 'projection-unavailable' | 'not-permitted'

export interface DiscoverNextEntry {
  readonly worldCode: WorldCode
  readonly reason: 'EDITORIAL' | 'RELATED_TO_VISITED'
}

/** What the page may render. `summary` is present ONLY for authenticated, readable states. */
export type PassportView =
  | { readonly state: 'anonymous'; readonly discoverNext: readonly DiscoverNextEntry[] }
  | { readonly state: 'expired' }
  | { readonly state: 'projection-unavailable'; readonly discoverNext: readonly DiscoverNextEntry[] }
  | { readonly state: 'not-permitted'; readonly discoverNext: readonly DiscoverNextEntry[] }
  | { readonly state: 'authenticated-empty'; readonly summary: PassportSummaryV0; readonly discoverNext: readonly DiscoverNextEntry[] }
  | { readonly state: 'returning'; readonly summary: PassportSummaryV0; readonly discoverNext: readonly DiscoverNextEntry[] }

const editorial = (): DiscoverNextEntry[] => FEATURED_WORLDS.map((worldCode) => ({ worldCode, reason: 'EDITORIAL' }))

/** Discover Next is computed from catalogue relatedness only -- no profiling, no behavioural model. */
export function discoverNextFor(summary: PassportSummaryV0 | null, limit = 3): DiscoverNextEntry[] {
  const visited = new Set(summary?.continue.map((c) => c.worldCode) ?? [])
  if (visited.size === 0) return editorial().slice(0, limit + 1)
  const all = WORLDS.map((w) => w.code)
  const out: DiscoverNextEntry[] = []
  for (const v of visited) {
    for (const r of relatedWorlds(v, all, limit + visited.size)) {
      if (!visited.has(r) && !out.some((o) => o.worldCode === r)) out.push({ worldCode: r, reason: 'RELATED_TO_VISITED' })
    }
  }
  return out.slice(0, limit)
}

/**
 * C01-F §3 state model. Expired sessions get NO summary and NO personal data, whatever the adapter
 * returned (fixes G05 defect X-6). Anonymous visitors never trigger a summary read.
 */
export function resolvePassportView(principal: FacePrincipal, result: SummaryResult | null): PassportView {
  if (principal.state === 'expired') return { state: 'expired' }
  if (principal.state === 'anonymous') return { state: 'anonymous', discoverNext: editorial() }
  if (!result || result.kind === 'unavailable') return { state: 'projection-unavailable', discoverNext: editorial() }
  if (result.kind === 'not-permitted') return { state: 'not-permitted', discoverNext: editorial() }
  const summary = sanitiseSummary(result.summary)
  if (summary.continue.length === 0) return { state: 'authenticated-empty', summary, discoverNext: editorial() }
  return { state: 'returning', summary, discoverNext: discoverNextFor(summary) }
}

/**
 * Defensive projection of whatever an adapter returned: unknown worlds dropped, worlds without a Platform
 * identity dropped (nothing can be remembered there), resumability recomputed from the availability
 * resolver (never trusted from input), labels bounded.
 */
export function sanitiseSummary(s: PassportSummaryV0): PassportSummaryV0 {
  const label = (v: string | null) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 80) : null)
  const cont = s.continue
    .map((c) => ({ c, w: worldByCode(c.worldCode) }))
    .filter(({ w }) => w !== null && w.platformWorldId !== null)
    .slice(0, 5)
    .map(({ c, w }) => {
      const a = resolveAvailability(w!)
      const permitted = c.notResumableReason !== 'NOT_PERMITTED'
      const resumable = a.launchable && permitted
      return {
        worldCode: w!.code,
        lastSeenAt: typeof c.lastSeenAt === 'string' && !Number.isNaN(Date.parse(c.lastSeenAt)) ? c.lastSeenAt : null,
        lastPlaceLabel: label(c.lastPlaceLabel),
        resumeHref: resumable ? a.enterHref : null,
        resumable,
        notResumableReason: resumable ? null : permitted ? ('WORLD_NOT_OPEN' as const) : ('NOT_PERMITTED' as const),
      }
    })
  const places = s.places
    .filter((p) => worldByCode(p.worldCode)?.platformWorldId)
    .slice(0, 20)
    .map((p) => ({ worldCode: p.worldCode, label: label(p.label) ?? '' }))
    .filter((p) => p.label)
  return { contract: 'passport-summary/0', generatedAt: s.generatedAt, fixture: s.fixture === true, continue: cont, places, memories: { available: false, reason: 'NO_STORE' } }
}
