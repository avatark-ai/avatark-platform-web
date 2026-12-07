// AVK-FACE-V31-OWNER-REVIEW-01 OR09 (owner approved 2026-12-07): featured-world editorial priorities, by slug.
// Lives in lib/face/registry with the other slug-keyed registers (catalogue.test R-1). Prominence only: it
// confers no runtime, release or publication readiness. The owner brief's "W07 Living Stillness" is WorldK W04
// (V3-OD-01: slugs govern, WorldK codes preserved).
import { worldBySlug, type WorldCode } from './catalogue.ts'

export const OWNER_FEATURED_SLUGS: readonly string[] = Object.freeze(['living-forest', 'living-sea', 'living-symphony', 'living-stillness'])

export const OWNER_FEATURED_CODES: readonly WorldCode[] = Object.freeze(
  OWNER_FEATURED_SLUGS.map((s) => {
    const w = worldBySlug(s)
    if (!w) throw new Error(`featured world ${s} is not in the WorldK catalogue`)
    return w.code
  }),
)
