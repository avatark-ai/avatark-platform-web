// AVK-FACE-V3-ENG-01 (V04/V08): G05 design register reconciled onto the WorldK-ratified catalogue.
//
// AUTHORITY: WorldK owns world identity -- code, slug, name, publication (lib/face/registry/catalogue.ts,
// sha-pinned snapshot, WORLDK-CC-03). The G05 Creative Design Freeze numbers the fifteen worlds in its own
// order, and six of those numbers differ from WorldK's (see G05_CODE_CONFLICTS). This module therefore keys
// every G05 design attribute by SLUG, never by code, and a G05 code is kept only as a design-document
// reference (e.g. to find `AVK-FACE-REQ-W04` in the G05 asset register). No G05 code is ever rendered as a
// world identifier, and no G05 name replaces a ratified WorldK name.
//
// CE01 (src/contracts.ts) and CE03 (src/contracts.ts) both modelled worlds as positional W01..W15 ids with
// their own name lists. Both are superseded here by the WorldK catalogue (REUSE existing registry).
//
// Lives in lib/face/registry because it is the only place a slug list may exist (catalogue.test.ts R-1).
// Pure module: node --test safe.
import { WORLDS, worldBySlug, type CatalogueWorld, type WorldCode } from './catalogue.ts'

export type G05Priority = 'P0' | 'P1' | 'P2'
export type G05Role = 'flagship' | 'featured' | 'scientific-demonstrator' | 'canonical'

export interface G05WorldDesign {
  /** WorldK slug: the join key. */
  readonly slug: string
  /** The number G05 gives this world. A design reference only -- NOT the WorldK code. */
  readonly g05Code: WorldCode
  /** The G05 asset requirement id for this world (G05 Deliverable 2). */
  readonly requirementId: string
  readonly priority: G05Priority
  readonly role: G05Role
}

// Verbatim from G05 Deliverable 2 headings (`AVK-FACE-REQ-W01` .. `AVK-FACE-REQ-W15`) and §1.2 items 5-8.
export const G05_WORLD_DESIGN: readonly G05WorldDesign[] = Object.freeze([
  { slug: 'living-forest', g05Code: 'W01', requirementId: 'AVK-FACE-REQ-W01', priority: 'P0', role: 'flagship' },
  { slug: 'living-vrindavan', g05Code: 'W02', requirementId: 'AVK-FACE-REQ-W02', priority: 'P1', role: 'featured' },
  { slug: 'living-sea', g05Code: 'W03', requirementId: 'AVK-FACE-REQ-W03', priority: 'P1', role: 'featured' },
  { slug: 'living-forge', g05Code: 'W04', requirementId: 'AVK-FACE-REQ-W04', priority: 'P2', role: 'canonical' },
  { slug: 'living-symphony', g05Code: 'W05', requirementId: 'AVK-FACE-REQ-W05', priority: 'P1', role: 'featured' },
  { slug: 'living-frontier', g05Code: 'W06', requirementId: 'AVK-FACE-REQ-W06', priority: 'P2', role: 'canonical' },
  { slug: 'living-stillness', g05Code: 'W07', requirementId: 'AVK-FACE-REQ-W07', priority: 'P2', role: 'canonical' },
  { slug: 'living-orchestra', g05Code: 'W08', requirementId: 'AVK-FACE-REQ-W08', priority: 'P2', role: 'canonical' },
  { slug: 'living-oasis', g05Code: 'W09', requirementId: 'AVK-FACE-REQ-W09', priority: 'P2', role: 'canonical' },
  { slug: 'living-stage', g05Code: 'W10', requirementId: 'AVK-FACE-REQ-W10', priority: 'P2', role: 'canonical' },
  { slug: 'living-civilization', g05Code: 'W11', requirementId: 'AVK-FACE-REQ-W11', priority: 'P1', role: 'featured' },
  { slug: 'living-kinship', g05Code: 'W12', requirementId: 'AVK-FACE-REQ-W12', priority: 'P2', role: 'canonical' },
  { slug: 'living-engine', g05Code: 'W13', requirementId: 'AVK-FACE-REQ-W13', priority: 'P1', role: 'scientific-demonstrator' },
  { slug: 'living-way', g05Code: 'W14', requirementId: 'AVK-FACE-REQ-W14', priority: 'P2', role: 'canonical' },
  { slug: 'living-sun', g05Code: 'W15', requirementId: 'AVK-FACE-REQ-W15', priority: 'P2', role: 'canonical' },
])

const DESIGN_BY_SLUG = new Map(G05_WORLD_DESIGN.map((d) => [d.slug, d]))

export function g05DesignFor(slug: string): G05WorldDesign | null {
  return DESIGN_BY_SLUG.get(slug) ?? null
}

const DESIGN_BY_G05_CODE = new Map(G05_WORLD_DESIGN.map((d) => [d.g05Code, d]))

/** Resolve a world number AS USED IN A G05 DOCUMENT to its WorldK slug. Never use for WorldK codes. */
export function slugForG05Code(g05Code: string): string | null {
  return DESIGN_BY_G05_CODE.get(g05Code as WorldCode)?.slug ?? null
}

export interface CodeConflict {
  readonly slug: string
  readonly worldkCode: WorldCode
  readonly g05Code: WorldCode
}

/** Worlds whose G05 number differs from the WorldK-ratified code. Computed, never hand-listed. */
export function computeCodeConflicts(worlds: readonly CatalogueWorld[] = WORLDS): CodeConflict[] {
  const out: CodeConflict[] = []
  for (const w of worlds) {
    const d = DESIGN_BY_SLUG.get(w.slug)
    if (d && d.g05Code !== w.code) out.push({ slug: w.slug, worldkCode: w.code, g05Code: d.g05Code })
  }
  return out
}

export const G05_CODE_CONFLICTS: readonly CodeConflict[] = Object.freeze(computeCodeConflicts())

/** G05 §1.2 item 5: the five featured consumer worlds, by slug, in G05 order (flagship first). */
export const V3_FEATURED_SLUGS: readonly string[] = Object.freeze(
  G05_WORLD_DESIGN.filter((d) => d.role === 'flagship' || d.role === 'featured').map((d) => d.slug),
)

/** G05 §1.2 item 6. */
export const V3_FLAGSHIP_SLUG = 'living-forest'

/** WorldK codes of the featured worlds (resolved through the catalogue, so they are WorldK codes). */
export const V3_FEATURED_CODES: readonly WorldCode[] = Object.freeze(
  V3_FEATURED_SLUGS.map((s) => {
    const w = worldBySlug(s)
    if (!w) throw new Error(`G05 featured world ${s} is not in the WorldK catalogue`)
    return w.code
  }),
)
