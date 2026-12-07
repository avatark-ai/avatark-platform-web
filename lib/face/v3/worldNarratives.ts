// AVK-FACE-V31A-CHAIN-01 FA23/FA24: Face RECEIVING SEAM for WorldK world narratives (read-only, fail-closed).
//
// AUTHORITY. WorldK owns the narrative registry (AVK-WORLDK-GLOBAL-STORIES-01, proposed
// `worldk-narrative-registry/0.1.0`; Central Command portfolios enter it through `cc-narrative-portfolio/0.1.0`).
// Face keeps NO narrative registry, invents no title, collection or association, and never decides editorial,
// cultural or rights questions. It only CONSUMES a projection that WorldK publishes for Face, keyed by the 15
// WorldK slugs (lib/face/registry/catalogue.ts), and decides what may be SHOWN.
//
// The projection shape below is Face's REQUIREMENT on WorldK (contract `worldk-face-narrative-projection/0.1.0`,
// PROPOSED in the FA22 handoff); WorldK may rename fields when it adopts it. Nothing is supplied in this build, so
// every world resolves to its truthful unavailable state and no surface renders narrative content.
//
// Four availability states stay independent (FA24) and are never merged into one flag:
//   editorial  DRAFT | IN_REVIEW | APPROVED | PUBLISHED | WITHDRAWN   (only PUBLISHED is shown)
//   media      NONE | IN_PRODUCTION | QUALIFIED                        (QUALIFIED requires a clearance ref)
//   runtime    INACTIVE | ACTIVE                                        (Face never activates a runtime)
//   release    NOT_RELEASED | RELEASED
// A watch/play action needs PUBLISHED + QUALIFIED + RELEASED + an allowlisted destination; the allowlist is empty.
//
// Pure module: node --test safe.
import { WORLDS, worldBySlug } from '../registry/catalogue.ts'

export const NARRATIVE_PROJECTION_SCHEMA = 'worldk-face-narrative-projection/0.1.0'

export type EditorialState = 'DRAFT' | 'IN_REVIEW' | 'APPROVED' | 'PUBLISHED' | 'WITHDRAWN'
export type MediaState = 'NONE' | 'IN_PRODUCTION' | 'QUALIFIED'
export type RuntimeState = 'INACTIVE' | 'ACTIVE'
export type ReleaseState = 'NOT_RELEASED' | 'RELEASED'
export type Sensitivity = 'STANDARD' | 'SACRED' | 'LIVING_TRADITION'

export interface ProjectedExpression {
  readonly product: 'worldk' | 'cinemak' | 'streamk' | 'immersive'
  readonly media: { readonly state: MediaState; readonly clearanceRef?: string }
  readonly runtime: { readonly state: RuntimeState }
  readonly release: { readonly state: ReleaseState }
  readonly destination?: { readonly href: string }
}

export interface ProjectedNarrative {
  readonly id: string
  readonly title: string
  readonly kind: 'TRADITIONAL' | 'ORIGINAL_PRODUCTION' | 'SCIENTIFIC' | 'PARTICIPATORY'
  readonly editorial: { readonly state: EditorialState; readonly approvalRef?: string }
  /** Exactly one PRIMARY world (WorldK rule); it must equal the world this narrative is projected under. */
  readonly primaryWorld: string
  readonly secondaryWorlds?: readonly string[]
  readonly provenance: { readonly traditions: readonly string[]; readonly regions?: readonly string[]; readonly languages?: readonly string[]; readonly sensitivity: Sensitivity; readonly communityReview: 'NOT_APPLICABLE' | 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETE' }
  readonly expressions?: readonly ProjectedExpression[]
}

export interface ProjectedCollection {
  readonly id: string
  readonly title: string
  readonly flagship: boolean
  readonly editorial: { readonly state: EditorialState }
  readonly memberNarrativeIds: readonly string[]
}

export interface ProjectedWorld {
  readonly world: string
  readonly collections: readonly ProjectedCollection[]
  readonly narratives: readonly ProjectedNarrative[]
}

export interface WorldNarrativeProjection {
  readonly schema: string
  readonly synthetic?: boolean
  readonly source: { readonly registrySchema: string; readonly registrySha256: string; readonly publishedAt: string; readonly approvalRef: string }
  readonly worlds: readonly ProjectedWorld[]
}

/** What a Face surface may render for one world. */
export interface NarrativeCardView {
  readonly id: string
  readonly title: string
  readonly kind: ProjectedNarrative['kind']
  readonly traditions: readonly string[]
  readonly regions: readonly string[]
  readonly languages: readonly string[]
  readonly secondaryWorlds: readonly string[]
  /** Independent states, surfaced separately (FA24). */
  readonly states: { readonly editorial: 'PUBLISHED'; readonly media: MediaState; readonly runtime: RuntimeState; readonly release: ReleaseState }
  /** Always null in this build (empty destination allowlist). */
  readonly actionHref: string | null
}

export type WorldNarrativeView =
  | { readonly kind: 'unavailable'; readonly world: string }
  | { readonly kind: 'bound'; readonly world: string; readonly flagshipCollection: { readonly id: string; readonly title: string; readonly narrativeIds: readonly string[] } | null; readonly narratives: readonly NarrativeCardView[] }

/** Approved outbound narrative destinations. EMPTY: no destination is authorised (owner gate, K-XLINK). */
export const NARRATIVE_DESTINATION_ALLOWLIST: readonly string[] = Object.freeze([])

const SHA256 = /^[0-9a-f]{64}$/
const ID = /^[a-z0-9][a-z0-9:/._-]{0,119}$/
const TEMPLATE = /<[^>]*>/
const IDENTITY_PARAM = /[?&](sub|user|uid|email|token|session|avatarkid|anon)=/i
const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= max && !TEMPLATE.test(v)
const isIso = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v) && !Number.isNaN(Date.parse(v))
const labels = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => text(x, 80)).slice(0, 12) : [])

const unavailableAll = (): ReadonlyMap<string, WorldNarrativeView> => new Map(WORLDS.map((w) => [w.slug, { kind: 'unavailable', world: w.slug } as const]))

/**
 * Validate the whole envelope first; ANY structural or identity defect rejects the projection as a whole
 * (every world unavailable), so a partly wrong projection can never leak a wrong association.
 */
export function resolveWorldNarratives(payload: unknown): ReadonlyMap<string, WorldNarrativeView> {
  if (!payload || typeof payload !== 'object') return unavailableAll()
  const p = payload as WorldNarrativeProjection
  if (p.schema !== NARRATIVE_PROJECTION_SCHEMA) return unavailableAll()
  if (!p.source || p.source.registrySchema !== 'worldk-narrative-registry/0.1.0' || !SHA256.test(String(p.source.registrySha256)) || !isIso(p.source.publishedAt) || !text(p.source.approvalRef, 120)) return unavailableAll()
  if (!Array.isArray(p.worlds) || p.worlds.length > WORLDS.length) return unavailableAll()

  const seenWorlds = new Set<string>()
  const seenNarratives = new Set<string>()
  for (const w of p.worlds) {
    if (!w || !worldBySlug(String(w.world)) || seenWorlds.has(w.world)) return unavailableAll()
    seenWorlds.add(w.world)
    if (!Array.isArray(w.narratives) || !Array.isArray(w.collections)) return unavailableAll()
    for (const n of w.narratives) {
      if (!n || !ID.test(String(n.id)) || seenNarratives.has(n.id)) return unavailableAll()
      seenNarratives.add(n.id)
      if (n.primaryWorld !== w.world) return unavailableAll()
      for (const s of n.secondaryWorlds ?? []) if (!worldBySlug(String(s)) || s === w.world) return unavailableAll()
    }
    if (w.collections.filter((c: ProjectedCollection) => c && c.flagship === true).length > 1) return unavailableAll()
    for (const c of w.collections) if (!c || !ID.test(String(c.id)) || !Array.isArray(c.memberNarrativeIds)) return unavailableAll()
  }

  const out = new Map(unavailableAll())
  for (const w of p.worlds) {
    const visible = w.narratives.filter(isShowable).map(toCard)
    const visibleIds = new Set(visible.map((v: NarrativeCardView) => v.id))
    const flag = w.collections.find((c: ProjectedCollection) => c.flagship === true && c.editorial?.state === 'PUBLISHED' && text(c.title, 120))
    const flagshipCollection = flag ? { id: flag.id, title: flag.title, narrativeIds: flag.memberNarrativeIds.filter((id: string) => visibleIds.has(id)) } : null
    if (visible.length > 0 || flagshipCollection) out.set(w.world, { kind: 'bound', world: w.world, flagshipCollection, narratives: visible })
  }
  return out
}

/** Only PUBLISHED, titled narratives with cultural review complete where the tradition requires it. */
function isShowable(n: ProjectedNarrative): boolean {
  if (n.editorial?.state !== 'PUBLISHED' || !text(n.editorial.approvalRef, 120)) return false
  if (!text(n.title, 160)) return false
  const prov = n.provenance
  if (!prov || labels(prov.traditions).length === 0) return false
  if ((prov.sensitivity === 'SACRED' || prov.sensitivity === 'LIVING_TRADITION') && prov.communityReview !== 'COMPLETE') return false
  return true
}

function toCard(n: ProjectedNarrative): NarrativeCardView {
  const exprs = Array.isArray(n.expressions) ? n.expressions : []
  // States are summarised per narrative, most-restrictive-wins: QUALIFIED media requires a clearance ref.
  const media: MediaState = exprs.some((e) => e?.media?.state === 'QUALIFIED' && text(e.media.clearanceRef, 120)) ? 'QUALIFIED' : exprs.some((e) => e?.media?.state === 'IN_PRODUCTION') ? 'IN_PRODUCTION' : 'NONE'
  const runtime: RuntimeState = exprs.some((e) => e?.runtime?.state === 'ACTIVE') ? 'ACTIVE' : 'INACTIVE'
  const release: ReleaseState = exprs.some((e) => e?.release?.state === 'RELEASED') ? 'RELEASED' : 'NOT_RELEASED'
  return {
    id: n.id,
    title: n.title,
    kind: n.kind,
    traditions: labels(n.provenance.traditions),
    regions: labels(n.provenance.regions),
    languages: labels(n.provenance.languages),
    secondaryWorlds: [...(n.secondaryWorlds ?? [])],
    states: { editorial: 'PUBLISHED', media, runtime, release },
    actionHref: actionFor(exprs),
  }
}

/** A destination is honoured only if published, cleared, released AND exactly allowlisted. Never in this build. */
function actionFor(exprs: readonly ProjectedExpression[]): string | null {
  for (const e of exprs) {
    if (e?.media?.state !== 'QUALIFIED' || !text(e.media.clearanceRef, 120) || e.release?.state !== 'RELEASED') continue
    const href = e.destination?.href
    if (typeof href !== 'string' || IDENTITY_PARAM.test(href)) continue
    if (NARRATIVE_DESTINATION_ALLOWLIST.includes(href)) return href
  }
  return null
}
