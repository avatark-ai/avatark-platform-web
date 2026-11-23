// AVK-FACE-V2-C02-2: the Face V2 view of the ratified WorldK 15-world catalogue.
//
// Ownership (C01-D §6, owner OD-08 recommendation): WorldK owns the catalogue (codes, slugs, names,
// gateway names, publication); the AvatarK Platform owns world identity (only Living Forest has a
// platformWorldId); StudioK owns canon and rights inputs. Face V2 owns NO world list: everything here is
// read from a generated, sha-pinned snapshot (scripts/face/extract-worldk-catalogue.mjs). To change a
// world, change WorldK and regenerate -- never edit the snapshot or add an entry by hand.
//
// Pure module: safe in Server Components, client islands, proxy.ts and node --test.
import snapshot from './worldkCatalogue.snapshot.json' with { type: 'json' }

export type WorldCode =
  | 'W01' | 'W02' | 'W03' | 'W04' | 'W05' | 'W06' | 'W07' | 'W08'
  | 'W09' | 'W10' | 'W11' | 'W12' | 'W13' | 'W14' | 'W15'

/** WorldK's own publication enum, kept verbatim. NOT a consumer label -- see availability.ts. */
export type WorldKPublication = 'AVAILABLE' | 'PREVIEW' | 'COMING_SOON'

export interface CatalogueWorld {
  readonly code: WorldCode
  /** WorldK registry id (equals the Platform worldId only for Living Forest). */
  readonly id: string
  readonly slug: string
  /** Owner-ratified presentation name (WORLDK-CC-03). */
  readonly name: string
  /** WorldK presentation gateway name (WORLDK-PORTAL-01 brief). Not displayed as Face copy in C02. */
  readonly gatewayName: string
  readonly publication: WorldKPublication
  /** Only Living Forest is a Platform world; null means nothing can be entered or remembered there. */
  readonly platformWorldId: string | null
  readonly identitySource: 'WORLDK_PORTAL_01_BRIEF' | 'GEMINI_G02_OWNER_RATIFIED'
}

export interface CatalogueProvenance {
  readonly repo: string
  readonly branch: string
  readonly commit: string
  readonly ratifiedBy: string
  readonly files: Readonly<Record<string, string>>
  readonly deployment: string
}

export const CATALOGUE_PROVENANCE: CatalogueProvenance = Object.freeze(snapshot.provenance)

export const WORLDS: readonly CatalogueWorld[] = Object.freeze(
  (snapshot.worlds as CatalogueWorld[]).map((w) => Object.freeze({ ...w })),
)

const BY_SLUG = new Map(WORLDS.map((w) => [w.slug, w]))
const BY_CODE = new Map(WORLDS.map((w) => [w.code, w]))

/** Exact lookup. Unknown slugs return null -- callers must 404 (never fall back to W01; G05 defect X-5). */
export function worldBySlug(slug: string): CatalogueWorld | null {
  return BY_SLUG.get(slug) ?? null
}

export function worldByCode(code: string): CatalogueWorld | null {
  return BY_CODE.get(code as WorldCode) ?? null
}

export const WORLD_SLUGS: readonly string[] = WORLDS.map((w) => w.slug)
