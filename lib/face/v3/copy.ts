// AVK-FACE-V3-ENG-01: frozen V3 consumer copy, VERBATIM from the G05 Creative Design Freeze.
//   CPY-* : G05 Deliverable 6 (Consumer Editorial Copy Register, frozen from G04)
//   pillars / explorations / water : G05 Deliverable 1 §1.2 items 3, 9, 10
//   FINAL-02A : owner-approved consumer convergence copy (AVK-FACE-V3-FINAL-02A §3 decisions 2-7), verbatim;
//               each entry is traced in _claude_reports/AVK-FACE-V3-FINAL-02A/06-EDITORIAL-TRACEABILITY.json
// Nothing here is authored by engineering. CPY-PROTECT-01 text (Founder's Letter, Four Canon Axes, book
// chapters) is deliberately absent: it loads only from its authoritative sources.
// Source: avk_face_v3_g05_creative_design_freeze_cross_lane_integration_readiness.md
//         sha256 5ec3085f669637d5800fd91f8872cc529907b824eef352e48e37718e058f3fca

export const V3_COPY = Object.freeze({
  'CPY-HERO-01': 'The Architecture of Adaptive Becoming',
  'CPY-HERO-02': 'The world is not finished. Neither are we.',
  // FINAL-02A (OA-2): supporting copy replaces the G05 text.
  'CPY-HERO-03': 'Explore worlds that remember. Understand the intelligence of nature. Discover new possibilities for human becoming.',
  // FINAL-02A (OA-2): world entry is not authorised, so the flagship CTA is "Discover", never "Enter".
  'CPY-HERO-04': 'Discover Living Forest',
  'CPY-BRAND-01': 'AvatarK — The Architecture of Adaptive Becoming',
  'CPY-W01-HEADLINE': 'The forest calls. The forest remembers. The forest changes.',
  'CPY-W01-THRESHOLD': 'Explore the story and landscape. World entry is not open to visitors yet.',
  'CPY-W01-01': 'Follow the journey of Rama, Sita and Lakshmana through ancient forests, living rivers and landscapes shaped by time.',
  'CPY-W05-01': 'Living Symphony — Between Heartbeats portrays human life itself across birth, childhood, relationships, love, separation, loss, memory, renewal, and becoming—with music as an expressive emotional medium.',
  'CPY-WATER-01-TITLE': 'Water Across Civilizations',
  'CPY-WATER-01-TAGLINE': 'A Century of Engineering. A New Century of Intelligence.',
} as const)

/** CPY-PATH-01: the four visitor pathways. */
export const V3_PATHWAYS: readonly { readonly label: string; readonly description: string }[] = Object.freeze([
  { label: 'Explore', description: 'Persistent Living Worlds' },
  { label: 'Understand', description: 'Ideas, research, science and the book' },
  { label: 'Create', description: 'StudioK, CinemaK, StreamK, music and artistic participation' },
  { label: 'Participate', description: 'DT4C, ArenaK and collective modeling' },
])

/** CPY-BADGE-01: the only consumer availability labels. */
export const V3_AVAILABILITY_LABELS = Object.freeze(['Public Discovery', 'Protected Preview', 'Planned Content', 'Illustrative Demonstration'] as const)
export type V3AvailabilityLabel = (typeof V3_AVAILABILITY_LABELS)[number]

/** G05 §1.2 item 3: the four DT4 pillars, exact. */
export const V3_PILLARS: readonly { readonly code: string; readonly name: string; readonly summary: string; readonly platforms: readonly string[] }[] = Object.freeze([
  // FINAL-02A (OA-4): consumer pillar names; Continuum joins ArenaK under DT4C. Summaries remain the G05 text.
  { code: 'DT4H', name: 'Human Becoming', summary: 'Human-centered intelligence and adaptation', platforms: ['SETPOINT'] },
  { code: 'DT4I', name: 'Scientific Intelligence', summary: 'Intelligence, AI × Physics, scientific computation', platforms: ['AtlasK', 'Navigator', 'StateK'] },
  { code: 'DT4M', name: 'Media & Experiences', summary: 'Media and creative manufacturing', platforms: ['StudioK', 'CinemaK', 'StreamK'] },
  { code: 'DT4C', name: 'Collective Becoming', summary: 'Collective intelligence and modeling', platforms: ['ArenaK', 'Continuum'] },
])

/** FINAL-02A (OA-4, OA-5): the Ecosystem presentation, verbatim. */
export const ECOSYSTEM_COPY = Object.freeze({
  headline: 'One architecture. Four pillars.',
  supporting: 'AvatarK brings together human intelligence, scientific understanding, creative expression and collective participation.',
  worldkTitle: 'WorldK',
  worldkHeadline: 'Where the four pillars converge.',
  worldkBody: 'Persistent Living Worlds that connect understanding, creation and experience.',
} as const)

/** FINAL-02A (OA-3): world taxonomy lines keyed by stable WorldK slug (never by a positional code). */
export const WORLD_TAXONOMY: Readonly<Record<string, string>> = Object.freeze({
  'living-symphony': 'Human life, relationships, memory and renewal.',
  'living-orchestra': 'Discover, learn, compose and participate in music.',
  'living-stage': 'Experience the art of performance.',
})

/** G05 §1.2 item 9: the seven Applied Explorations (titles only; no summaries are frozen). */
export const V3_EXPLORATIONS: readonly { readonly id: string; readonly title: string }[] = Object.freeze([
  { id: 'EXP-01', title: 'The Future of Water' },
  { id: 'EXP-02', title: 'Energy Beneath Our Feet' },
  { id: 'EXP-03', title: 'The Living Dairy' },
  { id: 'EXP-04', title: 'The Physics of Music' },
  { id: 'EXP-05', title: 'The Cost of an Answer' },
  { id: 'EXP-06', title: 'Human Becoming' },
  { id: 'EXP-07', title: 'Collective Futures' },
])

/**
 * AVK-FACE-V3-ENG-02 / E02-02 owner ruling: the W05 canonical display name stays "Living Symphony" (WorldK);
 * "Between Heartbeats" may be presented as its approved EXPERIENCE SUBTITLE, never as a replacement identity.
 * (Text from G05 §1.2 item 7 / CPY-W05-01.)
 */
export const W05_EXPERIENCE_SUBTITLE = 'Between Heartbeats'

/** Split a two-sentence headline at its first sentence boundary (presentation only; text unchanged). */
export function splitHeadline(text: string): [string, string | null] {
  const i = text.indexOf('. ')
  return i === -1 ? [text, null] : [text.slice(0, i + 1), text.slice(i + 2)]
}
