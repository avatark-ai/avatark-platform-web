// AVK-FACE-V32-HARDENING-01 FH09–FH12 (CC-AM-08): LOCAL integration candidates of the StudioK receiving contracts.
//
// Source (recovered, read-only): AVK-STUDIOK-MANUFACTURING-PREP-01 MP23, doc 08 "Face receiving contracts" and the two
// candidate schemas (EBR studiok.face.editorial-board-receiving.v0.1.0-candidate, PMR
// studiok.face.production-master-receiving.v0.1.0-candidate), pinned below by sha256. CC-AM-08 adopts them as local
// integration candidates; nothing here is wired to a page, and nothing can render:
//   EDITORIAL_BOARD_REFERENCE (EBR): composite boards for owner/editorial review only. Never a placement, never public,
//     never promoted to a master. The best possible verdict is ACCEPTED_FOR_REVIEW.
//   PRODUCTION_MASTER (PMR): standalone, native, text-free masters for one Face requirement and its placements. Verdict
//     ladder RECEIVED -> CONFORMS_NOT_CLEARED (P-1..P-5) -> APPROVED_NOT_CLEARED (+P-6, P-7) -> CLEARED (+P-8..P-10).
//     Only CLEARED could render, and even then only through presentPlacement() (clearance.ts). The owner visual
//     approvals, trusted clearance receipts, reviewed asset commits and trusted media origins are all EMPTY, so the
//     ladder stops at CONFORMS_NOT_CLEARED today.
// Placement requirements come from mediaPlacement.ts (the 8 pinned placements); the hero desktop derivative minimum
// is 2880 px (CC-OD-06), read from the placement, never restated.
// Pure module: node --test safe. Requirement ids, not world slug literals, select per-world rules (R-1).
import { ASSET_REQUIREMENTS } from './assets.ts'
import { MEDIA_PLACEMENTS, placementFor, type Breakpoint } from './mediaPlacement.ts'
import { worldBySlug } from '../registry/catalogue.ts'

export const STUDIOK_RECEIVING_SOURCE = Object.freeze({
  lane: 'AVK-STUDIOK-MANUFACTURING-PREP-01 (MP01–MP24), doc 08 / MP23',
  packageSha256: '5caa01058a949e786687ae3937dbee443fe78d63878404d8eee92dd4a3866247',
  ebrSchemaSha256: '736f0935f2c2be21e39bee87825309a18ad379ebe4f563285ff8a06152196f26',
  pmrSchemaSha256: '59201675ca916d80dd37f83c6542da37a0218294bedbfd7d7a6a6db3cfb4d803',
  receivingManifest266df17Sha256: 'f35a3dfc4c3d20898952fb5fd90090e258ab6858af76cab62ba0ca11655c55a9',
  registrySha256: '66c55d63cbd3a37c0a71a609214199d281a6a903839e581ba20045f2125a4e0a',
  adoption: 'CC-AM-08: local integration candidates; not wired; no rendering',
} as const)

export const EBR_SCHEMA = 'studiok.face.editorial-board-receiving.v0.1.0-candidate'
export const PMR_SCHEMA = 'studiok.face.production-master-receiving.v0.1.0-candidate'
export const EBR_CONTENT_CLASSES = Object.freeze(['COMPOSITE_STORYBOARD', 'COMPOSITE_SHOT_BOARD', 'COMPOSITE_ATLAS_MAP', 'COMPOSITE_EXPERIENCE_DESIGN', 'UI_MOCKUP', 'POSTER_WITH_TYPOGRAPHY', 'PRODUCTION_PLANNING_BOARD', 'CONCEPT_COLLECTION'] as const)
export const EBR_PROVENANCE = Object.freeze(['UNKNOWN', 'DECLARED_UNVERIFIED', 'VERIFIED_UNTRUSTED_SIGNER', 'VERIFIED_TRUSTED'] as const)
export const PMR_C2PA = Object.freeze(['NONE', 'DECLARED_UNVERIFIED', 'VERIFIED_UNTRUSTED_SIGNER', 'VERIFIED_TRUSTED'] as const)
export const RENDITION_FORMATS = Object.freeze(['webp', 'avif'] as const)

/**
 * P-3 native master sizes per Face requirement (doc 08 §3/§4): the hero needs a landscape AND a separate portrait
 * camera; card and spotlight masters are 3840x2160; the Symphony spotlight may add a 2400x3000 portrait.
 */
export const MASTER_SIZES: Readonly<Record<string, readonly (readonly [number, number])[]>> = Object.freeze({
  'AVK-FACE-REQ-W01': [[3840, 2160], [2160, 3840]],
  'AVK-FACE-REQ-W03': [[3840, 2160]],
  'AVK-FACE-REQ-W05': [[3840, 2160], [2400, 3000]],
  'AVK-FACE-REQ-W07': [[3840, 2160]],
})
/** P-7: subjects that are SACRED / LIVING_TRADITION (doc 08: Forest, the Sea Ramayana family, Stillness). */
export const CULTURAL_REVIEW_REQUIREMENTS: readonly string[] = Object.freeze(['AVK-FACE-REQ-W01', 'AVK-FACE-REQ-W03', 'AVK-FACE-REQ-W07'])

/** Authorities that would move a master past CONFORMS_NOT_CLEARED. All EMPTY in this build (owner decisions). */
export interface PmrAuthorities {
  readonly visualApprovals: readonly string[]
  readonly culturalReviews: readonly string[]
  readonly trustedReceipts: readonly string[]
  readonly reviewedAssetCommits: readonly string[]
  readonly trustedMediaOrigins: readonly string[]
}
export const PMR_AUTHORITIES: PmrAuthorities = Object.freeze({ visualApprovals: [], culturalReviews: [], trustedReceipts: [], reviewedAssetCommits: [], trustedMediaOrigins: [] })

/** The recovered-reference registry (studiok.recovered-reference-registry.v1), supplied by the caller. */
export interface RecoveredReferenceEntry {
  readonly registry_id: string
  readonly world_slug: string
  readonly content_class: string
  readonly file: { readonly sha256: string; readonly width?: number; readonly height?: number }
  readonly rgb_pixel_sha256?: string
  readonly provenance?: { readonly c2pa?: { readonly status?: string } | null }
}
export interface RecoveredReferenceRegistry { readonly schema: string; readonly registry_version: string; readonly entries: readonly RecoveredReferenceEntry[] }

type Rec = Record<string, unknown>
const isRec = (x: unknown): x is Rec => typeof x === 'object' && x !== null && !Array.isArray(x)
const str = (v: unknown, max = 400): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= max
const SHA = /^[0-9a-f]{64}$/
const RREF = /^rref:([a-z-]+)\/([0-9a-f]{12})$/

// ---------------------------------------------------------------------------------------------------------------- EBR
export type EbrVerdict = 'ACCEPTED_FOR_REVIEW' | 'REJECTED'
export interface EbrItemResult { readonly registryId: string | null; readonly verdict: EbrVerdict; readonly codes: readonly string[] }
export interface EbrResult { readonly verdict: EbrVerdict; readonly codes: readonly string[]; readonly items: readonly EbrItemResult[]; readonly publicRendering: false }

const registryProvenance = (e: RecoveredReferenceEntry): string => e.provenance?.c2pa?.status ?? 'UNKNOWN'

/** E-1..E-8. A registry is REQUIRED: without one no board is accepted (E-1 needs registry_id + sha256 to match it). */
export function validateEditorialBoardPackage(pkg: unknown, registry: RecoveredReferenceRegistry | null): EbrResult {
  const reject = (codes: string[], items: EbrItemResult[] = []): EbrResult => ({ verdict: 'REJECTED', codes, items, publicRendering: false })
  if (!isRec(pkg)) return reject(['EBR_BAD_SHAPE'])
  const codes: string[] = []
  if (pkg.schema !== EBR_SCHEMA) codes.push('EBR_SCHEMA_MISMATCH')
  if (!str(pkg.package_id, 200)) codes.push('EBR_PACKAGE_ID_MISSING')
  if (pkg.asset_class !== 'EDITORIAL_BOARD_REFERENCE') codes.push('EBR_WRONG_ASSET_CLASS')
  if (pkg.review_route !== 'OWNER_REVIEW_ONLY' && pkg.review_route !== 'PROTECTED_PREVIEW_REVIEW_ONLY') codes.push('EBR_PUBLIC_ROUTE_REFUSED')
  if (pkg.public_rendering !== undefined && pkg.public_rendering !== false) codes.push('EBR_PUBLIC_RENDERING_REFUSED')
  if (!registry || registry.schema !== 'studiok.recovered-reference-registry.v1' || !Array.isArray(registry.entries)) codes.push('EBR_REGISTRY_UNAVAILABLE')
  if (!Array.isArray(pkg.items) || pkg.items.length === 0) return reject([...codes, 'EBR_NO_ITEMS'])
  const byId = new Map((registry?.entries ?? []).map((e) => [e.registry_id, e]))
  const seen = new Set<string>()
  const items: EbrItemResult[] = (pkg.items as unknown[]).map((it) => {
    const c: string[] = []
    if (!isRec(it)) return { registryId: null, verdict: 'REJECTED', codes: ['EBR_ITEM_BAD_SHAPE'] }
    const id = typeof it.registry_id === 'string' ? it.registry_id : null
    const m = id ? RREF.exec(id) : null
    if (!m) c.push('EBR_REGISTRY_ID_MALFORMED')
    if (id && seen.has(id)) c.push('EBR_DUPLICATE_ITEM')
    if (id) seen.add(id)
    if (typeof it.sha256 !== 'string' || !SHA.test(it.sha256)) c.push('EBR_SHA256_MALFORMED')
    else if (m && !it.sha256.startsWith(m[2]!)) c.push('EBR_ID_NOT_CONTENT_ADDRESSED')
    if (typeof it.world_slug !== 'string' || !worldBySlug(it.world_slug)) c.push('EBR_UNKNOWN_WORLD')
    else if (m && m[1] !== it.world_slug) c.push('EBR_WORLD_IDENTITY_MISMATCH')
    if (!(EBR_CONTENT_CLASSES as readonly unknown[]).includes(it.content_class)) c.push('EBR_NOT_A_BOARD_CLASS')
    if (!(EBR_PROVENANCE as readonly unknown[]).includes(it.provenance_status)) c.push('EBR_PROVENANCE_INVALID')
    if (!Array.isArray(it.cultural_flags) || it.cultural_flags.some((f) => !str(f, 120))) c.push('EBR_CULTURAL_FLAGS_INVALID')
    if (!Array.isArray(it.placement_ids) || it.placement_ids.length !== 0) c.push('EBR_PLACEMENT_BINDING_REFUSED')
    if (it.clearance_receipt !== undefined && it.clearance_receipt !== null) c.push('EBR_CLEARANCE_NOT_APPLICABLE')
    const e = id ? byId.get(id) : undefined
    if (registry && id && !e) c.push('EBR_NOT_IN_REGISTRY')
    if (e) {
      if (e.file.sha256 !== it.sha256) c.push('EBR_SHA256_REGISTRY_MISMATCH')
      if (e.world_slug !== it.world_slug) c.push('EBR_WORLD_IDENTITY_MISMATCH')
      if (e.content_class !== it.content_class) c.push('EBR_CONTENT_CLASS_REGISTRY_MISMATCH')
      // E-3: provenance is copied as recorded, never upgraded without verification.
      if (it.provenance_status !== registryProvenance(e)) c.push(String(it.provenance_status).startsWith('VERIFIED') ? 'EBR_PROVENANCE_UPGRADED' : 'EBR_PROVENANCE_REGISTRY_MISMATCH')
    }
    const uniq = [...new Set(c)]
    return { registryId: id, verdict: uniq.length ? 'REJECTED' : 'ACCEPTED_FOR_REVIEW', codes: uniq }
  })
  const verdict: EbrVerdict = codes.length === 0 && items.every((i) => i.verdict === 'ACCEPTED_FOR_REVIEW') ? 'ACCEPTED_FOR_REVIEW' : 'REJECTED'
  return { verdict, codes, items, publicRendering: false }
}

/** An editorial board never renders on a public Face surface and never satisfies a placement, whatever its verdict. */
export function editorialBoardPublicDecision(): { readonly render: false; readonly reason: 'editorial-board-review-only' } {
  return { render: false, reason: 'editorial-board-review-only' }
}

// ---------------------------------------------------------------------------------------------------------------- PMR
export type PmrVerdict = 'REJECTED' | 'RECEIVED' | 'CONFORMS_NOT_CLEARED' | 'APPROVED_NOT_CLEARED' | 'CLEARED'
export interface PmrMasterResult { readonly assetVersionId: string | null; readonly verdict: PmrVerdict; readonly codes: readonly string[]; readonly blockers: readonly string[] }
export interface PmrResult { readonly verdict: PmrVerdict; readonly codes: readonly string[]; readonly masters: readonly PmrMasterResult[]; readonly blockers?: readonly string[] }

const BREAKPOINTS: readonly Breakpoint[] = ['desktop', 'tablet', 'mobile']
const ratio = (a: string) => { const [w, h] = a.split('/').map((x) => Number(x.trim())); return w! / h! }
const RANK: Record<PmrVerdict, number> = { REJECTED: 0, RECEIVED: 1, CONFORMS_NOT_CLEARED: 2, APPROVED_NOT_CLEARED: 3, CLEARED: 4 }

/**
 * P-1..P-10 for one master. Hard defects (wrong class, composite board, wrong world, inadequate size, invalid
 * provenance, text on the master, upscaled renditions) REJECT. Missing authority leaves the master at the highest rung
 * it reached, with the missing authority listed as a blocker.
 */
export interface PmrOptions {
  /** 'self' (default): this master alone must cover every placement x breakpoint x format. 'package': coverage is
   *  checked across the package (the hero pairs a landscape master with a separate portrait camera, doc 08 P-3). */
  readonly coverage?: 'self' | 'package'
}

/** P-5 coverage: every placement x breakpoint has WebP and AVIF at >= the placement minimum, in the placement aspect. */
function coverageCodes(placements: readonly unknown[], renditions: readonly Rec[]): string[] {
  const out: string[] = []
  for (const p of placements) {
    const pl = typeof p === 'string' ? placementFor(p) : null
    if (!pl) continue
    for (const bp of BREAKPOINTS) for (const fmt of RENDITION_FORMATS) {
      const crop = pl.crops[bp]
      const ok = renditions.some((r) => isRec(r) && r.placement_id === p && r.breakpoint === bp && r.format === fmt && Number(r.width) >= crop.minRenditionWidth
        && Number(r.height) > 0 && Math.abs(Number(r.width) / Number(r.height) - ratio(crop.aspect)) <= 0.01 * ratio(crop.aspect))
      if (!ok) out.push(crop.minRenditionWidth >= 2880 ? 'PMR_HERO_DERIVATIVE_BELOW_2880' : 'PMR_RENDITION_MISSING_OR_UNDERSIZED')
    }
  }
  return out
}

/**
 * P-1..P-10 for one master. Hard defects (wrong class, composite board, wrong world, inadequate size, invalid
 * provenance, text on the master, upscaled renditions) REJECT. Missing authority leaves the master at the highest rung
 * it reached, with the missing authority listed as a blocker.
 */
export function validateProductionMaster(m: unknown, registry: RecoveredReferenceRegistry | null, auth: PmrAuthorities = PMR_AUTHORITIES, opts: PmrOptions = {}): PmrMasterResult {
  if (!isRec(m)) return { assetVersionId: null, verdict: 'REJECTED', codes: ['PMR_MASTER_BAD_SHAPE'], blockers: [] }
  const id = str(m.asset_version_id, 200) ? m.asset_version_id : null
  const hard: string[] = []
  const blockers: string[] = []
  // P-1 identity
  if (!id) hard.push('PMR_ASSET_VERSION_ID_MISSING')
  if (typeof m.sha256 !== 'string' || !SHA.test(m.sha256)) hard.push('PMR_SHA256_MALFORMED')
  // Composite-board guards: a recovered board (by file or pixel hash) or anything derived from one is never a master.
  const boards = registry?.entries ?? []
  if (typeof m.sha256 === 'string' && boards.some((e) => e.file.sha256 === m.sha256 || e.rgb_pixel_sha256 === m.sha256)) hard.push('PMR_COMPOSITE_BOARD_AS_MASTER')
  if (m.derived_from_recovered_reference !== false) hard.push('PMR_DERIVED_FROM_BOARD_OR_UNDECLARED')
  if (m.asset_class !== undefined && m.asset_class !== 'PRODUCTION_MASTER') hard.push('PMR_WRONG_ASSET_CLASS')
  if (typeof m.content_class === 'string' && (EBR_CONTENT_CLASSES as readonly string[]).includes(m.content_class)) hard.push('PMR_COMPOSITE_BOARD_AS_MASTER')
  // P-2 requirement, placements and world identity (crosswalk via the G05 requirement; cross-world refused)
  const reqId = typeof m.face_requirement_id === 'string' ? m.face_requirement_id : ''
  const req = ASSET_REQUIREMENTS.find((r) => r.requirementId === reqId)
  const sizes = MASTER_SIZES[reqId]
  if (!req || !sizes) hard.push('PMR_REQUIREMENT_NOT_RECEIVABLE')
  const reqWorld = req?.target.kind === 'world' ? req.target.slug : null
  if (typeof m.world_slug !== 'string' || !worldBySlug(m.world_slug)) hard.push('PMR_UNKNOWN_WORLD')
  else if (reqWorld && m.world_slug !== reqWorld) hard.push('PMR_WORLD_IDENTITY_MISMATCH')
  const placements = Array.isArray(m.placement_ids) ? (m.placement_ids as unknown[]) : []
  if (placements.length === 0) hard.push('PMR_NO_PLACEMENT')
  for (const p of placements) {
    const pl = typeof p === 'string' ? placementFor(p) : null
    if (!pl) hard.push('PMR_UNKNOWN_PLACEMENT')
    else if (pl.requirementId !== reqId) hard.push('PMR_PLACEMENT_REQUIREMENT_MISMATCH')
  }
  // P-3 native, text-free, spec size
  if (m.native_resolution !== true) hard.push('PMR_NOT_NATIVE')
  if (m.text_free !== true) hard.push('PMR_TEXT_ON_MASTER')
  const w = Number(m.width), h = Number(m.height)
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1280) hard.push('PMR_INADEQUATE_DIMENSIONS')
  else if (sizes && !sizes.some(([sw, sh]) => w >= sw && h >= sh && w * sh === h * sw)) hard.push('PMR_INADEQUATE_DIMENSIONS')
  // P-4 provenance (UNKNOWN only as a blocker; malformed = invalid provenance)
  const pv = m.provenance
  if (!isRec(pv)) hard.push('PMR_PROVENANCE_INVALID')
  else {
    for (const k of ['generator_or_tool', 'prompt_record', 'terms_version', 'human_review']) if (!str(pv[k], 4000)) hard.push('PMR_PROVENANCE_INVALID')
    if (!Array.isArray(pv.reference_inputs) || pv.reference_inputs.some((r) => !str(r, 200))) hard.push('PMR_PROVENANCE_INVALID')
    if (!(PMR_C2PA as readonly unknown[]).includes(pv.c2pa_status)) hard.push('PMR_PROVENANCE_INVALID')
    for (const k of ['generator_or_tool', 'terms_version', 'human_review']) if (pv[k] === 'UNKNOWN') blockers.push(`PMR_PROVENANCE_UNKNOWN_${k.toUpperCase()}`)
    // A reference input may CITE a recovered board (creative reference), but the master itself must not be one.
    for (const r of (Array.isArray(pv.reference_inputs) ? pv.reference_inputs : []) as unknown[]) if (typeof r === 'string' && r.startsWith('rref:') && !boards.some((e) => e.registry_id === r)) hard.push('PMR_REFERENCE_INPUT_UNKNOWN')
  }
  // P-5 derivative manifest + renditions (hero desktop >= 2880, CC-OD-06); never wider than the master (no upscale).
  if (!str(m.derivative_manifest, 200)) hard.push('PMR_DERIVATIVE_MANIFEST_MISSING')
  if (!str(m.alt_text, 160)) hard.push('PMR_ALT_TEXT_INVALID')
  const renditions = Array.isArray(m.renditions) ? (m.renditions as Rec[]) : []
  for (const r of renditions) {
    if (!isRec(r) || typeof r.sha256 !== 'string' || !SHA.test(r.sha256)) hard.push('PMR_RENDITION_BAD_SHAPE')
    else if (Number(r.width) > w) hard.push('PMR_RENDITION_UPSCALED')
  }
  if (renditions.length === 0) hard.push('PMR_RENDITION_MISSING_OR_UNDERSIZED')
  if ((opts.coverage ?? 'self') === 'self') hard.push(...coverageCodes(placements, renditions))
  const codes = [...new Set(hard)]
  if (codes.length) return { assetVersionId: id, verdict: 'REJECTED', codes, blockers }
  let verdict: PmrVerdict = blockers.length ? 'RECEIVED' : 'CONFORMS_NOT_CLEARED'
  // P-6 owner visual approval + P-7 cultural review
  const approval = typeof m.editorial_approval_ref === 'string' && auth.visualApprovals.includes(m.editorial_approval_ref)
  if (!approval) blockers.push(m.editorial_approval_ref ? 'PMR_EDITORIAL_APPROVAL_UNRESOLVED' : 'PMR_EDITORIAL_APPROVAL_MISSING')
  const needsCultural = CULTURAL_REVIEW_REQUIREMENTS.includes(reqId)
  const cultural = !needsCultural || (typeof m.cultural_review_ref === 'string' && auth.culturalReviews.includes(m.cultural_review_ref))
  if (!cultural) blockers.push(m.cultural_review_ref ? 'PMR_CULTURAL_REVIEW_UNRESOLVED' : 'PMR_CULTURAL_REVIEW_MISSING')
  if (verdict === 'CONFORMS_NOT_CLEARED' && approval && cultural) verdict = 'APPROVED_NOT_CLEARED'
  // P-8 trusted clearance receipt, P-9 delivery origin, P-10 rights evidence
  const receipt = typeof m.clearance_receipt_id === 'string' && auth.trustedReceipts.includes(m.clearance_receipt_id)
  if (!receipt) blockers.push(m.clearance_receipt_id ? 'PMR_CLEARANCE_RECEIPT_UNTRUSTED' : 'PMR_CLEARANCE_RECEIPT_MISSING')
  const origin = (m.delivery_origin === 'FACE_ASSETS_REVIEWED_COMMIT' && auth.reviewedAssetCommits.length > 0) || (m.delivery_origin === 'TRUSTED_MEDIA_ORIGIN' && auth.trustedMediaOrigins.length > 0)
  if (!origin) blockers.push('PMR_DELIVERY_ORIGIN_UNAUTHORIZED')
  const rights = Array.isArray(m.rights_evidence) && m.rights_evidence.length > 0 && m.rights_evidence.every((r) => str(r, 200))
  if (!rights) blockers.push('PMR_RIGHTS_EVIDENCE_MISSING')
  if (verdict === 'APPROVED_NOT_CLEARED' && receipt && origin && rights) verdict = 'CLEARED'
  return { assetVersionId: id, verdict, codes: [], blockers }
}

/** Package-level P-1 plus every master. The package verdict is the LOWEST master verdict (one bad master fails it). */
export function validateProductionMasterPackage(pkg: unknown, registry: RecoveredReferenceRegistry | null, auth: PmrAuthorities = PMR_AUTHORITIES): PmrResult {
  if (!isRec(pkg)) return { verdict: 'REJECTED', codes: ['PMR_BAD_SHAPE'], masters: [] }
  const codes: string[] = []
  if (pkg.schema !== PMR_SCHEMA) codes.push('PMR_SCHEMA_MISMATCH')
  if (!str(pkg.package_id, 200)) codes.push('PMR_PACKAGE_ID_MISSING')
  if (pkg.asset_class !== 'PRODUCTION_MASTER') codes.push(pkg.asset_class === 'EDITORIAL_BOARD_REFERENCE' ? 'PMR_EDITORIAL_BOARD_PACKAGE_REFUSED' : 'PMR_WRONG_ASSET_CLASS')
  if (typeof pkg.sidecar_sha256 !== 'string' || !SHA.test(pkg.sidecar_sha256)) codes.push('PMR_SIDECAR_MISSING')
  if (!Array.isArray(pkg.masters) || pkg.masters.length === 0) return { verdict: 'REJECTED', codes: [...codes, 'PMR_NO_MASTERS'], masters: [] }
  const list = (pkg.masters as unknown[]).filter(isRec) as Rec[]
  const masters = (pkg.masters as unknown[]).map((m) => validateProductionMaster(m, registry, auth, { coverage: 'package' }))
  const ids = masters.map((x) => x.assetVersionId).filter(Boolean)
  if (new Set(ids).size !== ids.length) codes.push('PMR_DUPLICATE_ASSET_VERSION')
  // P-5 across the package: every placement any master claims must be fully covered by the package's renditions.
  const placements = [...new Set(list.flatMap((m) => (Array.isArray(m.placement_ids) ? m.placement_ids : [])))]
  const renditions = list.flatMap((m) => (Array.isArray(m.renditions) ? (m.renditions as Rec[]) : []))
  codes.push(...new Set(coverageCodes(placements, renditions)))
  // P-3: the hero is a landscape master plus a separate portrait camera. Missing portrait = blocker (caps at RECEIVED).
  const blockers: string[] = []
  const hero = list.filter((m) => m.face_requirement_id === 'AVK-FACE-REQ-W01')
  if (hero.length && !(hero.some((m) => Number(m.width) > Number(m.height)) && hero.some((m) => Number(m.height) > Number(m.width)))) blockers.push('PMR_HERO_PORTRAIT_CAMERA_MISSING')
  let lowest = masters.reduce<PmrVerdict>((a, x) => (RANK[x.verdict] < RANK[a] ? x.verdict : a), 'CLEARED')
  if (blockers.length && RANK[lowest] > RANK.RECEIVED) lowest = 'RECEIVED'
  return { verdict: codes.length ? 'REJECTED' : lowest, codes: [...new Set(codes)], masters, blockers }
}

/** Only a CLEARED master may ever reach presentPlacement(); nothing is CLEARED while every authority is empty. */
export function productionMasterMayRender(r: PmrMasterResult): boolean {
  return r.verdict === 'CLEARED'
}

/** The 8 pinned placements this contract serves (CC-OD-06 hero minimum read from the placement itself). */
export const RECEIVABLE_PLACEMENTS: readonly string[] = Object.freeze(MEDIA_PLACEMENTS.filter((p) => MASTER_SIZES[p.requirementId]).map((p) => p.placementId))
