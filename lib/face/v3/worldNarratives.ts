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
// AVK-FACE-WORLD-STORIES-01 (FS03/FS09) reconciliation with the ACTUAL WorldK output (GS21–GS52, b8ed920):
//   - the card projection may name registry schema 0.1.0 or the 0.2.0 superset;
//   - a projection marked `synthetic: true` is refused unless the caller explicitly opts in (tests and the
//     protected synthetic demonstration only). No page passes that option, so synthetic records can never render;
//   - WorldK's per-world ASSOCIATION projection (`face-receiving-contract`, refs only, no titles) is validated by
//     reconcileAssociationProjection(). While its editorial cap is not PUBLISHED it is never renderable, and when
//     supplied to resolveWorldNarratives() it bounds which narrative ids may bind under which world.
//
// Pure module: node --test safe.
import { WORLDS, worldBySlug } from '../registry/catalogue.ts'

export const NARRATIVE_PROJECTION_SCHEMA = 'worldk-face-narrative-projection/0.1.0'
/** AVK-FACE-WORLD-STORIES-01: 0.2.0 adds per-world SECONDARY entries (WorldK NARRATIVE / CHAPTERS scope, e.g.
 *  the Ramayana chapter set shown in Living Sea). 0.1.0 payloads stay valid but may not carry `secondary`. */
export const NARRATIVE_PROJECTION_SCHEMA_V2 = 'worldk-face-narrative-projection/0.2.0'
/** Registry schemas a projection may be derived from (0.2.0 is the GS21–GS52 superset of 0.1.0). */
export const ACCEPTED_REGISTRY_SCHEMAS: readonly string[] = Object.freeze(['worldk-narrative-registry/0.1.0', 'worldk-narrative-registry/0.2.0'])
/** sha256 of the 15 WorldK slugs, in catalogue order, newline-joined with a trailing newline (WorldK C-2 pin).
 *  Equal to WorldK's `worldRegistrySha256`; worldNarratives.test.ts recomputes it from WORLDS. */
export const WORLDK_WORLD_SLUG_DIGEST = '435cc8581b3a77be3798b1889117ac26d4c0d1b19a050153fb1506bcee0ae11e'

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
  /**
   * AVK-FACE-V32 FC11 (G-F5, OD-WR-08): 0.2.0 only. The narrative's own chapters, listed on its PRIMARY card. Before
   * FC11 a PRIMARY card always rendered an empty chapter list. A chapter renders only when it is PUBLISHED and carries
   * its own approvalRef (G-W1: Face refuses PUBLISHED without approval, even though the WorldK validator does not),
   * and only under a showable (PUBLISHED, approved) narrative, so a chapter can never exceed its narrative
   * (WorldK CHAPTER_EXCEEDS_NARRATIVE).
   */
  readonly chapters?: readonly ProjectedChapter[]
}

export interface ProjectedCollection {
  readonly id: string
  readonly title: string
  readonly flagship: boolean
  readonly editorial: { readonly state: EditorialState }
  readonly memberNarrativeIds: readonly string[]
}

export interface ProjectedChapter {
  readonly id: string
  readonly order: number
  readonly title: string
  readonly editorial: { readonly state: EditorialState; readonly approvalRef?: string }
}

/** 0.2.0: a narrative whose PRIMARY world is elsewhere, shown in this world whole or as a chapter set. */
export interface ProjectedSecondary {
  readonly narrativeId: string
  readonly scope: 'NARRATIVE' | 'CHAPTERS'
  readonly chapters?: readonly ProjectedChapter[]
}

export interface ProjectedWorld {
  readonly world: string
  readonly collections: readonly ProjectedCollection[]
  readonly narratives: readonly ProjectedNarrative[]
  readonly secondary?: readonly ProjectedSecondary[]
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
  /** PRIMARY under its own world; SECONDARY when shown in another world by a WorldK association. */
  readonly role: 'PRIMARY' | 'SECONDARY'
  /** SECONDARY + CHAPTERS scope: the PUBLISHED chapters shown in this world, in order. Empty otherwise. */
  readonly chapters: readonly { readonly id: string; readonly title: string }[]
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
export interface ResolveOptions {
  /** Honour a projection marked `synthetic: true`. Tests and the protected demonstration only; never a page. */
  readonly allowSynthetic?: boolean
  /** A validated WorldK association projection: a narrative binds under a world only if WorldK lists it as that
   *  world's PRIMARY, and its secondary worlds must match WorldK's secondary associations. */
  readonly associations?: AssociationReconciliation
}

export function resolveWorldNarratives(payload: unknown, opts: ResolveOptions = {}): ReadonlyMap<string, WorldNarrativeView> {
  if (!payload || typeof payload !== 'object') return unavailableAll()
  const p = payload as WorldNarrativeProjection
  if (p.schema !== NARRATIVE_PROJECTION_SCHEMA && p.schema !== NARRATIVE_PROJECTION_SCHEMA_V2) return unavailableAll()
  if (p.synthetic !== undefined && p.synthetic !== false && !(p.synthetic === true && opts.allowSynthetic === true)) return unavailableAll()
  if (opts.associations && !opts.associations.ok) return unavailableAll()
  const assoc = opts.associations?.ok ? opts.associations.worlds : null
  if (!p.source || !ACCEPTED_REGISTRY_SCHEMAS.includes(p.source.registrySchema) || !SHA256.test(String(p.source.registrySha256)) || !isIso(p.source.publishedAt) || !text(p.source.approvalRef, 120)) return unavailableAll()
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
      if (n.chapters !== undefined && (p.schema !== NARRATIVE_PROJECTION_SCHEMA_V2 || !validChapterSet(n.chapters, n.id))) return unavailableAll()
      if (n.secondaryWorlds !== undefined && !Array.isArray(n.secondaryWorlds)) return unavailableAll()
      for (const s of n.secondaryWorlds ?? []) if (!worldBySlug(String(s)) || s === w.world) return unavailableAll()
      if (assoc) {
        // Cross-world leakage guard: WorldK must list this narrative as PRIMARY of exactly this world, and every
        // secondary world claimed here must carry the same narrative as a WorldK secondary association.
        if (!assoc.get(w.world)?.primary.includes(n.id)) return unavailableAll()
        for (const s of n.secondaryWorlds ?? []) if (!assoc.get(s)?.secondary.some((x) => x.narrativeRef === n.id)) return unavailableAll()
      }
    }
    if (w.collections.filter((c: ProjectedCollection) => c && c.flagship === true).length > 1) return unavailableAll()
    for (const c of w.collections) if (!c || !ID.test(String(c.id)) || !Array.isArray(c.memberNarrativeIds)) return unavailableAll()
  }

  // 0.2.0 secondary entries: each must name a narrative projected under ANOTHER world in this payload, which in
  // turn declares this world among its secondaryWorlds (both sides agree, or the whole projection is rejected).
  const byId = new Map<string, ProjectedNarrative>()
  for (const w of p.worlds) for (const n of w.narratives) byId.set(n.id, n)
  for (const w of p.worlds) {
    if (w.secondary === undefined) continue
    if (p.schema !== NARRATIVE_PROJECTION_SCHEMA_V2 || !Array.isArray(w.secondary)) return unavailableAll()
    const seen = new Set<string>()
    for (const x of w.secondary) {
      const n = byId.get(String(x?.narrativeId))
      if (!n || n.primaryWorld === w.world || seen.has(n.id) || !(n.secondaryWorlds ?? []).includes(w.world)) return unavailableAll()
      seen.add(n.id)
      if (assoc) {
        const a = assoc.get(w.world)?.secondary.find((s) => s.narrativeRef === n.id)
        if (!a || a.scope !== x.scope) return unavailableAll()
      }
      if (x.scope === 'NARRATIVE') { if (x.chapters !== undefined && !(Array.isArray(x.chapters) && x.chapters.length === 0)) return unavailableAll() }
      else if (x.scope === 'CHAPTERS') {
        if (!Array.isArray(x.chapters) || x.chapters.length === 0) return unavailableAll()
        const ids = new Set<string>()
        for (const c of x.chapters) {
          const m = c && typeof c.id === 'string' ? /^chp:([a-z0-9-]+)\/[a-z0-9-]+$/.exec(c.id) : null
          if (!m || `nar:${m[1]}` !== n.id || ids.has(c.id) || !Number.isInteger(c.order) || c.order < 1) return unavailableAll()
          ids.add(c.id)
          if (assoc && !assoc.get(w.world)?.secondary.find((s) => s.narrativeRef === n.id)?.chapterRefs.includes(c.id)) return unavailableAll()
        }
      } else return unavailableAll()
    }
  }

  const out = new Map(unavailableAll())
  for (const w of p.worlds) {
    const primary = w.narratives.filter(isShowable).map((n: ProjectedNarrative) => toCard(n, 'PRIMARY', showableChapters(n.chapters)))
    const secondary: NarrativeCardView[] = []
    for (const x of w.secondary ?? []) {
      const n = byId.get(x.narrativeId)
      if (!n || !isShowable(n)) continue
      const chapters = x.scope === 'CHAPTERS'
        ? [...(x.chapters ?? [])].filter((c) => c.editorial?.state === 'PUBLISHED' && text(c.title, 160)).sort((a, b) => a.order - b.order).map((c) => ({ id: c.id, title: c.title }))
        : []
      if (x.scope === 'CHAPTERS' && chapters.length === 0) continue
      secondary.push(toCard(n, 'SECONDARY', chapters))
    }
    const visible = [...primary, ...secondary]
    const visibleIds = new Set(visible.map((v: NarrativeCardView) => v.id))
    const flag = w.collections.find((c: ProjectedCollection) => c.flagship === true && c.editorial?.state === 'PUBLISHED' && text(c.title, 120))
    const flagshipCollection = flag ? { id: flag.id, title: flag.title, narrativeIds: flag.memberNarrativeIds.filter((id: string) => visibleIds.has(id)) } : null
    if (visible.length > 0 || flagshipCollection) out.set(w.world, { kind: 'bound', world: w.world, flagshipCollection, narratives: visible })
  }
  return out
}

/** FC11: a well-formed chapter set for `narrativeId` (ids `chp:<slug>/<part>`, unique, positive integer order). */
function validChapterSet(chapters: unknown, narrativeId: string): boolean {
  if (!Array.isArray(chapters)) return false
  const ids = new Set<string>()
  const orders = new Set<number>()
  for (const c of chapters as ProjectedChapter[]) {
    const m = c && typeof c.id === 'string' ? /^chp:([a-z0-9-]+)\/[a-z0-9]+(?:-[a-z0-9]+)*$/.exec(c.id) : null
    if (!m || `nar:${m[1]}` !== narrativeId || ids.has(c.id) || !Number.isInteger(c.order) || c.order < 1 || orders.has(c.order)) return false
    ids.add(c.id)
    orders.add(c.order)
  }
  return true
}

/** FC11: PRIMARY-card chapters: PUBLISHED with their own approvalRef and a usable title, in reading order. */
function showableChapters(chapters: readonly ProjectedChapter[] | undefined): readonly { readonly id: string; readonly title: string }[] {
  return [...(chapters ?? [])]
    .filter((c) => c.editorial?.state === 'PUBLISHED' && text(c.editorial.approvalRef, 120) && text(c.title, 160))
    .sort((a, b) => a.order - b.order)
    .map((c) => ({ id: c.id, title: c.title }))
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

function toCard(n: ProjectedNarrative, role: 'PRIMARY' | 'SECONDARY', chapters: NarrativeCardView['chapters']): NarrativeCardView {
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
    role,
    chapters,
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

// ---------------------------------------------------------------------------------------------------------------
// FS03: WorldK per-world ASSOCIATION projection (GS51 `contracts/face-receiving-contract.proposed.json` shape).
// Refs only: it carries no titles, provenance or media, so it can never by itself render anything.

export interface WorldAssociation {
  readonly world: string
  readonly primary: readonly string[]
  readonly secondary: readonly { readonly narrativeRef: string; readonly scope: 'NARRATIVE' | 'CHAPTERS'; readonly chapterRefs: readonly string[] }[]
}

export type AssociationReconciliation =
  | { readonly ok: true; readonly renderable: false; readonly editorialCap: string; readonly worlds: ReadonlyMap<string, WorldAssociation> }
  | { readonly ok: false; readonly reason: string }

const NAR = /^nar:[a-z0-9]+(?:-[a-z0-9]+)*$/
const CHP = /^chp:([a-z0-9]+(?:-[a-z0-9]+)*)\/[a-z0-9]+(?:-[a-z0-9]+)*$/

/**
 * Validate WorldK's association projection as a whole. `renderable` is the literal `false`: the only cap WorldK
 * can emit today is IN_REVIEW (intake may not exceed it), and refs alone carry nothing a page may show. Any
 * defect rejects the whole projection.
 */
export function reconcileAssociationProjection(payload: unknown): AssociationReconciliation {
  const bad = (reason: string) => ({ ok: false, reason }) as const
  if (!payload || typeof payload !== 'object') return bad('NO_PROJECTION')
  const p = payload as Record<string, unknown>
  if (p.lane !== 'face') return bad('WRONG_LANE')
  if (p.worldRegistrySha256 !== WORLDK_WORLD_SLUG_DIGEST) return bad('WORLD_DIGEST_MISMATCH')
  if (!Array.isArray(p.worldSlugs) || p.worldSlugs.join('\n') !== WORLDS.map((w) => w.slug).join('\n')) return bad('WORLD_SLUGS_MISMATCH')
  const cap = typeof p.candidateEditorialCap === 'string' ? p.candidateEditorialCap : ''
  if (!['DRAFT', 'IN_REVIEW', 'APPROVED', 'PUBLISHED'].includes(cap)) return bad('UNKNOWN_EDITORIAL_CAP')
  if (!Array.isArray(p.worlds) || p.worlds.length !== WORLDS.length) return bad('WORLD_COUNT')
  const out = new Map<string, WorldAssociation>()
  const primaryOf = new Map<string, string>()
  for (const raw of p.worlds as Record<string, unknown>[]) {
    const world = String(raw?.world)
    if (!worldBySlug(world) || out.has(world)) return bad('UNKNOWN_OR_DUPLICATE_WORLD')
    // Nothing may claim a resolution while the cap is unpublished (WorldK C-5: Stories EMPTY, Watch NONE).
    if (cap !== 'PUBLISHED' && (raw.storiesResolutionToday !== 'EMPTY' || raw.watchResolutionToday !== 'NONE')) return bad('RESOLUTION_BEFORE_PUBLICATION')
    if (!Array.isArray(raw.primaryNarrativeRefs) || !Array.isArray(raw.secondary)) return bad('MALFORMED_WORLD')
    const primary: string[] = []
    for (const r of raw.primaryNarrativeRefs as unknown[]) {
      if (typeof r !== 'string' || !NAR.test(r)) return bad('MALFORMED_NARRATIVE_REF')
      if (primaryOf.has(r)) return bad('NARRATIVE_PRIMARY_IN_TWO_WORLDS')
      primaryOf.set(r, world)
      primary.push(r)
    }
    const secondary: WorldAssociation['secondary'][number][] = []
    for (const sx of raw.secondary as Record<string, unknown>[]) {
      const ref = sx?.narrativeRef
      if (typeof ref !== 'string' || !NAR.test(ref) || primary.includes(ref)) return bad('MALFORMED_SECONDARY')
      if (secondary.some((x) => x.narrativeRef === ref)) return bad('DUPLICATE_SECONDARY')
      const narSlug = ref.slice(4)
      if (sx.scope === 'NARRATIVE') {
        if (sx.chapterRefs !== null && sx.chapterRefs !== undefined && !(Array.isArray(sx.chapterRefs) && sx.chapterRefs.length === 0)) return bad('NARRATIVE_SCOPE_WITH_CHAPTERS')
        secondary.push({ narrativeRef: ref, scope: 'NARRATIVE', chapterRefs: [] })
      } else if (sx.scope === 'CHAPTERS') {
        const ch = sx.chapterRefs
        if (!Array.isArray(ch) || ch.length === 0) return bad('CHAPTER_SCOPE_WITHOUT_CHAPTERS')
        for (const c of ch) { const m = typeof c === 'string' ? CHP.exec(c) : null; if (!m || m[1] !== narSlug) return bad('FOREIGN_OR_MALFORMED_CHAPTER') }
        if (new Set(ch).size !== ch.length) return bad('DUPLICATE_CHAPTER')
        secondary.push({ narrativeRef: ref, scope: 'CHAPTERS', chapterRefs: [...(ch as string[])] })
      } else return bad('UNKNOWN_SCOPE')
    }
    out.set(world, { world, primary, secondary })
  }
  // A secondary association must point at a narrative some other world holds as PRIMARY (WorldK: exactly one primary).
  for (const a of out.values()) for (const sx of a.secondary) if (!primaryOf.has(sx.narrativeRef) || primaryOf.get(sx.narrativeRef) === a.world) return bad('SECONDARY_WITHOUT_PRIMARY')
  return { ok: true, renderable: false, editorialCap: cap, worlds: out }
}
