// AVK-FACE-WORLDK-INTEGRATION-01 FI06: restricted receiving compatibility for separate Traditional Narratives and
// Contemporary Stories.
//
// Mirrors WorldK `worldk-stories-receiving/1.0.0` (851ef98 lib/worldk/narrative/storiesReceiving.ts, WI08):
//   TRADITIONAL                                        -> Traditional Narratives
//   ORIGINAL_PRODUCTION | SCIENTIFIC | PARTICIPATORY   -> Contemporary Stories
//   anything else (UNCLASSIFIED, unknown)              -> never listed
// The two sections are never merged, re-ordered across sections or relabelled. Only cards that the existing
// fail-closed resolver (worldNarratives.resolveWorldNarratives: approvals, classification, synthetic refusal) already
// returns can appear. A section with nothing authoritative is MISSING_CONTENT; nothing is invented to fill it.
// Section values are codes, not visitor copy. Restricted: purpose RESTRICTED_LOCAL_REVIEW only; not imported by any page.
import { WORLDS } from '../../registry/catalogue.ts'
import { resolveWorldNarratives, type NarrativeCardView, type ResolveOptions } from '../worldNarratives.ts'

export const STORIES_SECTIONS_CONTRACT = 'avk-face-stories-sections/1.0.0'
export const WORLDK_STORIES_RECEIVING_CONTRACT = 'worldk-stories-receiving/1.0.0'
export const TRADITIONAL_KINDS: readonly string[] = Object.freeze(['TRADITIONAL'])
export const CONTEMPORARY_KINDS: readonly string[] = Object.freeze(['ORIGINAL_PRODUCTION', 'SCIENTIFIC', 'PARTICIPATORY'])

export type Section =
  | { readonly state: 'BOUND'; readonly cards: readonly NarrativeCardView[] }
  | { readonly state: 'MISSING_CONTENT' }

export type StoriesSections =
  | { readonly state: 'WITHHELD'; readonly reason: 'not-local-review' | 'unknown-world' }
  | { readonly state: 'RESOLVED'; readonly world: string; readonly traditional: Section; readonly contemporary: Section; readonly publishable: false }

export function sectionOf(kind: unknown): 'TRADITIONAL' | 'CONTEMPORARY' | 'UNLISTED' {
  if (typeof kind !== 'string') return 'UNLISTED'
  if (TRADITIONAL_KINDS.includes(kind)) return 'TRADITIONAL'
  return CONTEMPORARY_KINDS.includes(kind) ? 'CONTEMPORARY' : 'UNLISTED'
}

const section = (cards: readonly NarrativeCardView[]): Section => (cards.length ? { state: 'BOUND', cards } : { state: 'MISSING_CONTENT' })

/** Separate sections for one world. `payload` null (nothing wired, as in every build today) -> both MISSING_CONTENT. */
export function worldStoriesSections(payload: unknown, world: string, purpose: unknown, opts: ResolveOptions = {}): StoriesSections {
  if (purpose !== 'RESTRICTED_LOCAL_REVIEW') return { state: 'WITHHELD', reason: 'not-local-review' }
  if (!WORLDS.some((w) => w.slug === world)) return { state: 'WITHHELD', reason: 'unknown-world' }
  const view = payload === null ? undefined : resolveWorldNarratives(payload, opts).get(world)
  const cards = view && view.kind === 'bound' ? view.narratives : []
  return {
    state: 'RESOLVED',
    world,
    traditional: section(cards.filter((c) => sectionOf(c.kind) === 'TRADITIONAL')),
    contemporary: section(cards.filter((c) => sectionOf(c.kind) === 'CONTEMPORARY')),
    publishable: false,
  }
}
