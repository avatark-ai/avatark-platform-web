// AVK-FACE-V3-FINAL-02A (owner decision OA-3): the approved taxonomy lines that distinguish Living Symphony
// (human life), Living Orchestra (music learning and participation) and Living Stage (performance).
// Keyed by stable WorldK slug (never a positional code). Lives in lib/face/registry because slug-keyed data is
// registry data (catalogue.test.ts R-1). Text is verbatim from the owner directive; engineering authors none of it.
// Pure module: node --test safe.
export const WORLD_TAXONOMY: Readonly<Record<string, string>> = Object.freeze({
  'living-symphony': 'Human life, relationships, memory and renewal.',
  'living-orchestra': 'Discover, learn, compose and participate in music.',
  'living-stage': 'Experience the art of performance.',
})
