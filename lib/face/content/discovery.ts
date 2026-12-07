// AVK-FACE-V2-C02-2: Face V2 discovery layout and interest taxonomy (keyed by WorldK world code).
//
// This is AvatarK Face's OWN editorial navigation layer -- which worlds are featured and which interest
// filters a world appears under. It is not a world registry: names, slugs and status always come from
// lib/face/registry/catalogue.ts.
//
// Status of each input:
// - FEATURED_WORLDS / SPOTLIGHT_WORLD: approved by the C02 Owner authorisation §7 (G05 baseline).
// - INTEREST_TAGS: the Gemini G05 design taxonomy (avk-face-v2-g05.html l.695-703 and per-world
//   `interests`). They are navigation aids, not descriptions; they remain PROPOSED until the owner
//   approves them (C02-J OD-C02-2). No premise, region or quote from G05 is used anywhere.
import type { WorldCode } from '../registry/catalogue.ts'
import { OWNER_FEATURED_CODES } from '../registry/ownerPriorities.ts'

// AVK-FACE-V3-ENG-01 used G05 §1.2 item 5 (five featured worlds; register kept in lib/face/registry/g05Design.ts).
// AVK-FACE-V31-OWNER-REVIEW-01 OR09 (owner approved 2026-12-07) supersedes it for editorial prominence, in priority
// order (register: lib/face/registry/ownerPriorities.ts): Living Forest (primary flagship), Living Sea (continuing narrative and exploration), Living Symphony
// (Between Heartbeats), Living Stillness (owner development target). Bound BY SLUG (V3-OD-01: WorldK codes are
// preserved; the owner brief's "W07 Living Stillness" is WorldK W04). All fifteen worlds remain in the catalogue.
// Prominence confers no runtime, release or publication readiness: availability still comes from WorldK.
export const FEATURED_WORLDS: readonly WorldCode[] = OWNER_FEATURED_CODES
export const SPOTLIGHT_WORLD: WorldCode = 'W11'
export const FLAGSHIP_WORLD: WorldCode = 'W01'

export const INTERESTS = Object.freeze([
  { id: 'nature', label: 'Nature & Ecology' },
  { id: 'music', label: 'Music & Performance' },
  { id: 'exploration', label: 'Exploration & Adventure' },
  { id: 'science', label: 'Science & Invention' },
  { id: 'connection', label: 'Human Connection' },
  { id: 'reflection', label: 'Reflection & Wellbeing' },
] as const)

export type InterestId = (typeof INTERESTS)[number]['id']

export const INTEREST_TAXONOMY_STATUS = 'PROPOSED_G05_TAXONOMY_PENDING_OWNER_APPROVAL' as const

export const INTEREST_TAGS: Readonly<Record<WorldCode, readonly InterestId[]>> = Object.freeze({
  W01: ['nature', 'reflection', 'exploration'],
  W02: ['music', 'connection', 'nature'],
  W03: ['exploration', 'nature'],
  W04: ['reflection', 'nature'],
  W05: ['music', 'connection', 'reflection'],
  W06: ['music', 'connection'],
  W07: ['science', 'exploration'],
  W08: ['exploration', 'nature'],
  W09: ['music', 'connection'],
  W10: ['reflection', 'nature', 'exploration'],
  W11: ['science', 'nature', 'connection'],
  W12: ['connection', 'nature', 'reflection'],
  W13: ['science', 'exploration'],
  W14: ['reflection', 'connection'],
  W15: ['science', 'nature', 'reflection'],
})

/** G05 "related worlds" are design suggestions only; Face computes relatedness from shared interests instead. */
export function relatedWorlds(code: WorldCode, all: readonly WorldCode[], limit = 4): WorldCode[] {
  const mine = new Set(INTEREST_TAGS[code])
  return all
    .filter((c) => c !== code)
    .map((c, i) => ({ c, i, score: INTEREST_TAGS[c].filter((t) => mine.has(t)).length }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, limit)
    .map((x) => x.c)
}

export function isInterestId(v: string): v is InterestId {
  return INTERESTS.some((i) => i.id === v)
}
