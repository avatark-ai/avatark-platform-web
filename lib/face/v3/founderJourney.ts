// AVK-FACE-V32-CONTENT-CONVERGENCE-01 FC01–FC03: Founder sources and the separate Founder Journey receiving contract.
//
// RECOVERED (authoritative, approved; rendered as-is):
//   - The Founder Letter, 4 chapters, content/foundation/founder-letter.md, sha256 13da5b0d…e0e5, approved via the
//     FLW-02A register (2e0c002a…) and FS-02 register (e608460b…). Preserved byte-for-byte.
//   - The verified founder timeline (AVK-FS-FT-*, FS-02 copy register), which restates only what the letter says.
// NOT FOUND (searched in OWNER-REVIEW-01 OR05 and again in V32 FC01): any six-chapter "Founder Journey" text, or any
// approved Journey editorial package. A Journey is therefore a NEW editorial work: it may render only from a
// delivered payload whose exact bytes are pinned AND separately released by the founder/editorial authority.
export const FOUNDER_LETTER = Object.freeze({
  path: 'content/foundation/founder-letter.md',
  sha256: '13da5b0d143bc569b598cf91b56fb73f9bde4d85ead4e0fd627ec59cc08ee0e5',
  chapters: ['Introduction', 'The Question', 'The Synthesis', 'The Future'] as const,
  routes: ['/founder', '/founder/question', '/founder/synthesis', '/founder/future'] as const,
  approvals: ['FLW-02A register 2e0c002a…', 'FS-02 register e608460b…'] as const,
})

export const FOUNDER_JOURNEY_CONTRACT = 'AVK-FACE-FOUNDER-JOURNEY-RO-v0.1' as const
export const MAX_JOURNEY_PAYLOAD_BYTES = 128 * 1024
/** Exact payload sha256 pins (integrity). EMPTY: no Journey payload has been delivered. */
export const FOUNDER_JOURNEY_INTEGRITY_PINS: readonly string[] = Object.freeze([])
/** Payload sha256 values released by the founder/editorial authority. EMPTY and separate from integrity. */
export const FOUNDER_JOURNEY_RELEASES: readonly string[] = Object.freeze([])

export interface FounderJourneyChapter { readonly id: string; readonly order: number; readonly title: string; readonly body: readonly string[]; readonly status: 'RECOVERED_HISTORICAL' | 'NEW_EDITORIAL' }
export type FounderJourneyView =
  | { readonly kind: 'in-preparation' }
  | { readonly kind: 'released'; readonly chapters: readonly FounderJourneyChapter[] }

const SHA = /^[0-9a-f]{64}$/
const text = (v: unknown, max: number) => typeof v === 'string' && v.trim().length > 0 && v.length <= max && !/<[^>]*>/.test(v)

/**
 * Fail-closed Journey binding. Never alters the letter: a payload that claims to replace, retitle or renumber the
 * four letter chapters is refused (the Journey is a separate work beside the letter).
 */
export function resolveFounderJourney(
  input: { readonly bytes: string | null; readonly sha256: string | null } = { bytes: null, sha256: null },
  gates: { readonly pins: readonly string[]; readonly releases: readonly string[] } = { pins: FOUNDER_JOURNEY_INTEGRITY_PINS, releases: FOUNDER_JOURNEY_RELEASES },
): FounderJourneyView {
  const none = { kind: 'in-preparation' } as const
  if (input.bytes === null || input.sha256 === null || input.bytes.length > MAX_JOURNEY_PAYLOAD_BYTES) return none
  if (!SHA.test(input.sha256) || !gates.pins.includes(input.sha256) || !gates.releases.includes(input.sha256)) return none
  let p: { contract?: unknown; authority?: unknown; replacesLetter?: unknown; chapters?: unknown }
  try { p = JSON.parse(input.bytes) } catch { return none }
  if (!p || p.contract !== FOUNDER_JOURNEY_CONTRACT || p.authority !== 'Founder / AvatarK editorial' || p.replacesLetter !== false || !Array.isArray(p.chapters) || p.chapters.length === 0) return none
  const chapters: FounderJourneyChapter[] = []
  const ids = new Set<string>()
  for (const c of p.chapters as FounderJourneyChapter[]) {
    if (!c || !/^fj:[a-z0-9-]+$/.test(String(c.id)) || ids.has(c.id) || !Number.isInteger(c.order) || c.order < 1 || !text(c.title, 160)) return none
    if (!Array.isArray(c.body) || c.body.length === 0 || !c.body.every((b) => text(b, 4000))) return none
    if (c.status !== 'RECOVERED_HISTORICAL' && c.status !== 'NEW_EDITORIAL') return none
    if ((FOUNDER_LETTER.chapters as readonly string[]).includes(c.title)) return none
    ids.add(c.id)
    chapters.push(c)
  }
  return { kind: 'released', chapters: chapters.sort((a, b) => a.order - b.order) }
}
