import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { placementFor } from './mediaPlacement.ts'
import { BOARD_CLASSES } from './creativeBoards.ts'
import {
  EBR_CONTENT_CLASSES, EBR_PROVENANCE, EBR_SCHEMA, PMR_AUTHORITIES, PMR_C2PA, PMR_SCHEMA, RECEIVABLE_PLACEMENTS, STUDIOK_RECEIVING_SOURCE,
  editorialBoardPublicDecision, productionMasterMayRender, validateEditorialBoardPackage, validateProductionMaster, validateProductionMasterPackage,
  type PmrAuthorities, type RecoveredReferenceRegistry,
} from './studiokReceiving.ts'

// AVK-FACE-V32-HARDENING-01 FH10–FH12. Every package, master and registry here is SYNTHETIC unless env-gated (SR-R).
const FOREST = 'living-forest', SEA = 'living-sea'
const h = (s: string) => createHash('sha256').update(s).digest('hex')
const B1 = h('synthetic board one'), B2 = h('synthetic board two'), B3 = h('synthetic board three')
const REG: RecoveredReferenceRegistry = {
  schema: 'studiok.recovered-reference-registry.v1', registry_version: 'synthetic',
  entries: [
    { registry_id: `rref:${FOREST}/${B1.slice(0, 12)}`, world_slug: FOREST, content_class: 'COMPOSITE_STORYBOARD', file: { sha256: B1 }, rgb_pixel_sha256: h('pixels one'), provenance: { c2pa: { status: 'DECLARED_UNVERIFIED' } } },
    { registry_id: `rref:${FOREST}/${B2.slice(0, 12)}`, world_slug: FOREST, content_class: 'UI_MOCKUP', file: { sha256: B2 }, provenance: { c2pa: null } },
    { registry_id: `rref:${SEA}/${B3.slice(0, 12)}`, world_slug: SEA, content_class: 'COMPOSITE_ATLAS_MAP', file: { sha256: B3 }, provenance: { c2pa: { status: 'DECLARED_UNVERIFIED' } } },
  ],
}
const item = (e: RecoveredReferenceRegistry['entries'][number], over: Record<string, unknown> = {}) => ({
  registry_id: e.registry_id, sha256: e.file.sha256, world_slug: e.world_slug, content_class: e.content_class,
  provenance_status: e.provenance?.c2pa?.status ?? 'UNKNOWN', cultural_flags: [], placement_ids: [], clearance_receipt: null, watermark_for_review: true, ...over,
})
const ebr = (items: unknown[] = REG.entries.map((e) => item(e)), over: Record<string, unknown> = {}) => ({ schema: EBR_SCHEMA, package_id: 'SYN-EBR-1', asset_class: 'EDITORIAL_BOARD_REFERENCE', review_route: 'OWNER_REVIEW_ONLY', public_rendering: false, items, ...over })

// A conforming synthetic hero master: 3840x2160 native, text-free, WebP + AVIF for every breakpoint at the placement minima.
const ratioWH = (aspect: string, width: number) => { const [a, b] = aspect.split('/').map((x) => Number(x.trim())); return Math.round((width * b!) / a!) }
const renditionsFor = (placementId: string, scale: Partial<Record<'desktop' | 'tablet' | 'mobile', number>> = {}) => {
  const pl = placementFor(placementId)!
  return (['desktop', 'tablet', 'mobile'] as const).flatMap((bp) => ['webp', 'avif'].map((format) => {
    const width = scale[bp] ?? pl.crops[bp].minRenditionWidth
    return { placement_id: placementId, breakpoint: bp, format, width, height: ratioWH(pl.crops[bp].aspect, width), sha256: h(`${placementId}-${bp}-${format}-${width}`) }
  }))
}
const master = (over: Record<string, unknown> = {}) => ({
  asset_version_id: 'SYN-MASTER-W01-v1', sha256: h('synthetic master'), width: 3840, height: 2160, native_resolution: true, text_free: true,
  world_slug: FOREST, face_requirement_id: 'AVK-FACE-REQ-W01', placement_ids: ['PL-HOME-HERO-W01'], derived_from_recovered_reference: false,
  provenance: { generator_or_tool: 'SYNTHETIC-TOOL 1.0', prompt_record: 'NOT_RETAINED', terms_version: 'SYN-TERMS-1', reference_inputs: [REG.entries[0]!.registry_id], human_review: 'SYN-REVIEW-1', c2pa_status: 'NONE' },
  editorial_approval_ref: null, cultural_review_ref: null, derivative_manifest: 'SYN-DERIV-1', alt_text: 'Synthetic test master.', clearance_receipt_id: null, delivery_origin: null,
  renditions: renditionsFor('PL-HOME-HERO-W01'), ...over,
})
const FULL: PmrAuthorities = { visualApprovals: ['OD-SYN-VIS-1'], culturalReviews: ['CR-SYN-1'], trustedReceipts: ['RCPT-SYN-1'], reviewedAssetCommits: ['abc1234'], trustedMediaOrigins: [] }
const cleared = { editorial_approval_ref: 'OD-SYN-VIS-1', cultural_review_ref: 'CR-SYN-1', clearance_receipt_id: 'RCPT-SYN-1', delivery_origin: 'FACE_ASSETS_REVIEWED_COMMIT', rights_evidence: ['R-R1 SYN'] }
const codes = (m: unknown, reg: RecoveredReferenceRegistry | null = REG, auth?: PmrAuthorities) => validateProductionMaster(m, reg, auth).codes

test('SR-1 (FH09/FH11): contracts pinned; the 4 world placements are receivable; the hero desktop minimum is 2880 from the placement; board classes reconcile', () => {
  assert.equal(STUDIOK_RECEIVING_SOURCE.packageSha256, '5caa01058a949e786687ae3937dbee443fe78d63878404d8eee92dd4a3866247')
  assert.deepEqual(RECEIVABLE_PLACEMENTS, ['PL-HOME-HERO-W01', 'PL-HOME-SPOTLIGHT-W05', 'PL-CARD-W03', 'PL-CARD-W07'])
  assert.equal(placementFor('PL-HOME-HERO-W01')!.crops.desktop.minRenditionWidth, 2880)
  assert.deepEqual([...EBR_CONTENT_CLASSES].sort(), [...BOARD_CLASSES].sort(), 'FC15 board classes = MP EBR content classes')
  for (const a of Object.values(PMR_AUTHORITIES)) assert.deepEqual(a, [], 'every clearing authority is empty in this build')
  assert.deepEqual(editorialBoardPublicDecision(), { render: false, reason: 'editorial-board-review-only' })
})

test('SR-2 (FH10): a conforming synthetic editorial-board package is accepted for review only', () => {
  const r = validateEditorialBoardPackage(ebr(), REG)
  assert.deepEqual([r.verdict, r.codes, r.publicRendering], ['ACCEPTED_FOR_REVIEW', [], false])
  assert.equal(validateEditorialBoardPackage(ebr(undefined, { review_route: 'PROTECTED_PREVIEW_REVIEW_ONLY' }), REG).verdict, 'ACCEPTED_FOR_REVIEW')
})

test('SR-3 (FH12): editorial-board negatives: placements, clearance, public routes, identity, provenance upgrade, registry', () => {
  const [e1, e2] = REG.entries
  const one = (over: Record<string, unknown>, e = e1!) => validateEditorialBoardPackage(ebr([item(e, over)]), REG).items[0]!.codes
  assert.deepEqual(one({ placement_ids: ['PL-HOME-HERO-W01'] }), ['EBR_PLACEMENT_BINDING_REFUSED'])
  assert.deepEqual(one({ clearance_receipt: 'RCPT-1' }), ['EBR_CLEARANCE_NOT_APPLICABLE'])
  assert.deepEqual(one({ world_slug: SEA }), ['EBR_WORLD_IDENTITY_MISMATCH'], 'board filed under another world')
  assert.deepEqual(one({ world_slug: 'living-atlantis' }), ['EBR_UNKNOWN_WORLD', 'EBR_WORLD_IDENTITY_MISMATCH'])
  assert.deepEqual(one({ provenance_status: 'VERIFIED_TRUSTED' }), ['EBR_PROVENANCE_UPGRADED'])
  assert.deepEqual(one({ provenance_status: 'DECLARED_UNVERIFIED' }, e2), ['EBR_PROVENANCE_REGISTRY_MISMATCH'], 'stripped resave stays UNKNOWN')
  assert.deepEqual(one({ provenance_status: 'TRUST_ME' }), ['EBR_PROVENANCE_INVALID', 'EBR_PROVENANCE_REGISTRY_MISMATCH'])
  assert.deepEqual(one({ sha256: h('other') }), ['EBR_ID_NOT_CONTENT_ADDRESSED', 'EBR_SHA256_REGISTRY_MISMATCH'])
  assert.deepEqual(one({ content_class: 'PRODUCTION_MASTER' }), ['EBR_NOT_A_BOARD_CLASS', 'EBR_CONTENT_CLASS_REGISTRY_MISMATCH'])
  assert.deepEqual(one({ registry_id: `rref:${FOREST}/${'0'.repeat(12)}`, sha256: '0'.repeat(64) }), ['EBR_NOT_IN_REGISTRY'])
  assert.deepEqual(one({ registry_id: 'W01-01' }), ['EBR_REGISTRY_ID_MALFORMED', 'EBR_NOT_IN_REGISTRY'])
  const pkg = (over: Record<string, unknown>) => validateEditorialBoardPackage(ebr(undefined, over), REG)
  assert.ok(pkg({ review_route: 'PUBLIC' }).codes.includes('EBR_PUBLIC_ROUTE_REFUSED'))
  assert.ok(pkg({ public_rendering: true }).codes.includes('EBR_PUBLIC_RENDERING_REFUSED'))
  assert.ok(pkg({ asset_class: 'PRODUCTION_MASTER' }).codes.includes('EBR_WRONG_ASSET_CLASS'))
  assert.ok(pkg({ items: [] }).codes.includes('EBR_NO_ITEMS'))
  assert.ok(validateEditorialBoardPackage(ebr(), null).codes.includes('EBR_REGISTRY_UNAVAILABLE'), 'no registry, no acceptance')
  assert.equal(validateEditorialBoardPackage(ebr([item(e1!), item(e1!)]), REG).items[1]!.codes.includes('EBR_DUPLICATE_ITEM'), true)
})

test('SR-4 (FH11): a conforming synthetic master reaches CONFORMS_NOT_CLEARED and stops: no approval, review, receipt, origin or rights', () => {
  const r = validateProductionMaster(master(), REG)
  assert.equal(r.verdict, 'CONFORMS_NOT_CLEARED')
  assert.deepEqual(r.blockers, ['PMR_EDITORIAL_APPROVAL_MISSING', 'PMR_CULTURAL_REVIEW_MISSING', 'PMR_CLEARANCE_RECEIPT_MISSING', 'PMR_DELIVERY_ORIGIN_UNAUTHORIZED', 'PMR_RIGHTS_EVIDENCE_MISSING'])
  assert.equal(productionMasterMayRender(r), false)
  // the same master with every (synthetic) authority: the ladder is reachable, so the gates are real
  const c = validateProductionMaster(master(cleared), REG, FULL)
  assert.deepEqual([c.verdict, c.blockers, productionMasterMayRender(c)], ['CLEARED', [], true])
  assert.equal(validateProductionMaster(master({ ...cleared, clearance_receipt_id: null }), REG, FULL).verdict, 'APPROVED_NOT_CLEARED')
  // the real (empty) authorities can never clear it, whatever the master claims
  assert.equal(validateProductionMaster(master(cleared), REG).verdict, 'CONFORMS_NOT_CLEARED')
  // the other receivable placements
  const card = master({ face_requirement_id: 'AVK-FACE-REQ-W03', world_slug: SEA, placement_ids: ['PL-CARD-W03'], renditions: renditionsFor('PL-CARD-W03') })
  assert.equal(validateProductionMaster(card, REG).verdict, 'CONFORMS_NOT_CLEARED')
})

test('SR-5 (FH12): composite boards are never masters', () => {
  assert.ok(codes(master({ sha256: B1 })).includes('PMR_COMPOSITE_BOARD_AS_MASTER'), 'a registered board file')
  assert.ok(codes(master({ sha256: h('pixels one') })).includes('PMR_COMPOSITE_BOARD_AS_MASTER'), 'a re-encoded board (pixel hash)')
  assert.ok(codes(master({ content_class: 'COMPOSITE_SHOT_BOARD' })).includes('PMR_COMPOSITE_BOARD_AS_MASTER'))
  assert.ok(codes(master({ derived_from_recovered_reference: true })).includes('PMR_DERIVED_FROM_BOARD_OR_UNDECLARED'), 'a crop / panel cut of a board')
  assert.ok(codes(master({ derived_from_recovered_reference: undefined })).includes('PMR_DERIVED_FROM_BOARD_OR_UNDECLARED'), 'undeclared derivation')
  assert.ok(codes(master({ asset_class: 'EDITORIAL_BOARD_REFERENCE' })).includes('PMR_WRONG_ASSET_CLASS'))
  assert.ok(codes(master({ text_free: false })).includes('PMR_TEXT_ON_MASTER'), 'typography on the master')
  const asPkg = validateProductionMasterPackage({ ...ebr(), schema: PMR_SCHEMA, sidecar_sha256: h('s'), masters: [master()] }, REG)
  assert.ok(asPkg.codes.includes('PMR_EDITORIAL_BOARD_PACKAGE_REFUSED'))
})

test('SR-6 (FH12): inadequate dimensions, including the 2880 px hero derivative minimum', () => {
  assert.ok(codes(master({ width: 1920, height: 1080 })).includes('PMR_INADEQUATE_DIMENSIONS'), '1920x1080 hero')
  assert.ok(codes(master({ width: 3840, height: 2000 })).includes('PMR_INADEQUATE_DIMENSIONS'), 'wrong aspect')
  assert.ok(codes(master({ width: 1024, height: 576 })).includes('PMR_INADEQUATE_DIMENSIONS'))
  assert.ok(codes(master({ native_resolution: false })).includes('PMR_NOT_NATIVE'), 'upscale presented as native')
  assert.deepEqual(codes(master({ renditions: renditionsFor('PL-HOME-HERO-W01', { desktop: 2560 }) })), ['PMR_HERO_DERIVATIVE_BELOW_2880'])
  assert.deepEqual(codes(master({ renditions: renditionsFor('PL-HOME-HERO-W01', { desktop: 2879 }) })), ['PMR_HERO_DERIVATIVE_BELOW_2880'])
  assert.equal(validateProductionMaster(master({ renditions: renditionsFor('PL-HOME-HERO-W01', { desktop: 2880 }) }), REG).verdict, 'CONFORMS_NOT_CLEARED', 'exactly 2880 conforms')
  assert.deepEqual(codes(master({ renditions: renditionsFor('PL-HOME-HERO-W01').filter((r) => r.format !== 'avif') })), ['PMR_HERO_DERIVATIVE_BELOW_2880', 'PMR_RENDITION_MISSING_OR_UNDERSIZED'], 'AVIF missing')
  assert.deepEqual(codes(master({ renditions: renditionsFor('PL-HOME-HERO-W01', { tablet: 1200 }) })), ['PMR_RENDITION_MISSING_OR_UNDERSIZED'])
  assert.ok(codes(master({ width: 2160, height: 3840, renditions: renditionsFor('PL-HOME-HERO-W01', { desktop: 3000 }) })).includes('PMR_RENDITION_UPSCALED'))
  const wrongAspect = renditionsFor('PL-HOME-HERO-W01').map((r) => (r.breakpoint === 'mobile' ? { ...r, height: r.width } : r))
  assert.deepEqual(codes(master({ renditions: wrongAspect })), ['PMR_RENDITION_MISSING_OR_UNDERSIZED'], 'rendition in the wrong crop aspect')
})

test('SR-7 (FH12): missing clearance never clears; incorrect world identity rejects', () => {
  for (const receipt of [null, 'RCPT-UNKNOWN']) {
    const r = validateProductionMaster(master({ ...cleared, clearance_receipt_id: receipt }), REG, FULL)
    assert.equal(r.verdict, 'APPROVED_NOT_CLEARED')
    assert.ok(r.blockers.includes(receipt ? 'PMR_CLEARANCE_RECEIPT_UNTRUSTED' : 'PMR_CLEARANCE_RECEIPT_MISSING'))
  }
  assert.equal(validateProductionMaster(master({ ...cleared, cultural_review_ref: null }), REG, FULL).verdict, 'CONFORMS_NOT_CLEARED', 'cultural review required for this subject')
  assert.deepEqual(codes(master({ world_slug: SEA })), ['PMR_WORLD_IDENTITY_MISMATCH'])
  assert.deepEqual(codes(master({ world_slug: 'living-atlantis' })), ['PMR_UNKNOWN_WORLD'])
  assert.ok(codes(master({ placement_ids: ['PL-CARD-W03'] })).includes('PMR_PLACEMENT_REQUIREMENT_MISMATCH'), 'cross-world placement')
  assert.ok(codes(master({ placement_ids: ['PL-NOPE'] })).includes('PMR_UNKNOWN_PLACEMENT'))
  assert.ok(codes(master({ placement_ids: [] })).includes('PMR_NO_PLACEMENT'))
  assert.ok(codes(master({ face_requirement_id: 'AVK-FACE-REQ-W13', placement_ids: ['PL-IDEAS-ENGINE-W13'] })).includes('PMR_REQUIREMENT_NOT_RECEIVABLE'), 'out of MP scope')
})

test('SR-8 (FH12): invalid provenance rejects; UNKNOWN is only a blocker', () => {
  const pv = (over: Record<string, unknown>) => master({ provenance: { ...master().provenance, ...over } })
  for (const o of [{ prompt_record: '' }, { generator_or_tool: undefined }, { c2pa_status: 'VERIFIED' }, { reference_inputs: 'rref:x' }, { human_review: 42 }]) assert.ok(codes(pv(o)).includes('PMR_PROVENANCE_INVALID'), JSON.stringify(o))
  assert.ok(codes(master({ provenance: null })).includes('PMR_PROVENANCE_INVALID'))
  assert.ok(codes(pv({ reference_inputs: [`rref:${FOREST}/${'f'.repeat(12)}`] })).includes('PMR_REFERENCE_INPUT_UNKNOWN'))
  const unknown = validateProductionMaster(pv({ generator_or_tool: 'UNKNOWN' }), REG)
  assert.equal(unknown.verdict, 'RECEIVED')
  assert.ok(unknown.blockers.includes('PMR_PROVENANCE_UNKNOWN_GENERATOR_OR_TOOL'))
  assert.ok(codes(master({ alt_text: 'x'.repeat(161) })).includes('PMR_ALT_TEXT_INVALID'))
})

test('SR-9 (FH11): package verdict is the lowest master verdict; hero = landscape + portrait camera; coverage across masters', () => {
  const pkg = (masters: unknown[], over: Record<string, unknown> = {}) => validateProductionMasterPackage({ schema: PMR_SCHEMA, package_id: 'SYN-PMR-1', asset_class: 'PRODUCTION_MASTER', sidecar_sha256: h('sidecar'), masters, ...over }, REG)
  const all = renditionsFor('PL-HOME-HERO-W01')
  const landscape = master({ renditions: all.filter((r) => r.breakpoint !== 'mobile') })
  const portrait = master({ asset_version_id: 'SYN-MASTER-W01-portrait-v1', sha256: h('portrait'), width: 2160, height: 3840, renditions: all.filter((r) => r.breakpoint === 'mobile') })
  const pair = pkg([landscape, portrait])
  assert.deepEqual([pair.verdict, pair.codes, pair.blockers], ['CONFORMS_NOT_CLEARED', [], []])
  const solo = pkg([master()])
  assert.deepEqual([solo.verdict, solo.blockers], ['RECEIVED', ['PMR_HERO_PORTRAIT_CAMERA_MISSING']])
  assert.deepEqual(pkg([landscape]).codes, ['PMR_RENDITION_MISSING_OR_UNDERSIZED'], 'mobile hero renditions missing across the package')
  assert.ok(pkg([master({ renditions: renditionsFor('PL-HOME-HERO-W01', { desktop: 2560 }) }), portrait]).codes.includes('PMR_HERO_DERIVATIVE_BELOW_2880'))
  assert.equal(validateProductionMaster(portrait, REG).verdict, 'REJECTED', 'alone, a portrait camera cannot cover the hero')
  assert.equal(pkg([master(), master({ asset_version_id: 'SYN-2', sha256: B1 })]).verdict, 'REJECTED')
  assert.ok(pkg([master(), master()]).codes.includes('PMR_DUPLICATE_ASSET_VERSION'))
  assert.ok(pkg([master()], { sidecar_sha256: undefined }).codes.includes('PMR_SIDECAR_MISSING'))
  assert.ok(pkg([master()], { schema: 'x' }).codes.includes('PMR_SCHEMA_MISMATCH'))
})

// SR-R: the actual MP01–MP24 artefacts (env-gated, read-only): schema bytes and enums, and the 41 recovered boards.
const MP = process.env.STUDIOK_MP_DIR
test('SR-R (FH09/FH12): real MP schemas match the pins and Face enums; all 41 recovered boards accept for review and refuse as masters', { skip: !MP || !existsSync(String(MP)) }, () => {
  const read = (p: string) => readFileSync(join(String(MP), p))
  const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex')
  const ebrS = read('schema/face-editorial-board-receiving-v0.1.0.schema.json'), pmrS = read('schema/face-production-master-receiving-v0.1.0.schema.json'), regB = read('registry/recovered-reference-registry-v1.0.0.json')
  assert.deepEqual([sha(ebrS), sha(pmrS), sha(regB), sha(read('schema/face-studiok-receiving-manifest-266df17.json'))],
    [STUDIOK_RECEIVING_SOURCE.ebrSchemaSha256, STUDIOK_RECEIVING_SOURCE.pmrSchemaSha256, STUDIOK_RECEIVING_SOURCE.registrySha256, STUDIOK_RECEIVING_SOURCE.receivingManifest266df17Sha256])
  const e = JSON.parse(ebrS.toString()), p = JSON.parse(pmrS.toString())
  assert.equal(e.properties.schema.const, EBR_SCHEMA)
  assert.equal(p.properties.schema.const, PMR_SCHEMA)
  assert.deepEqual(e.properties.items.items.properties.content_class.enum, [...EBR_CONTENT_CLASSES])
  assert.deepEqual(e.properties.items.items.properties.provenance_status.enum, [...EBR_PROVENANCE])
  assert.deepEqual(p.properties.masters.items.properties.provenance.properties.c2pa_status.enum, [...PMR_C2PA])
  const registry = JSON.parse(regB.toString()) as RecoveredReferenceRegistry
  assert.equal(registry.entries.length, 41)
  const review = validateEditorialBoardPackage(ebr(registry.entries.map((x) => item(x))), registry)
  assert.equal(review.verdict, 'ACCEPTED_FOR_REVIEW', JSON.stringify(review.items.filter((i) => i.codes.length)).slice(0, 300))
  for (const x of registry.entries) {
    const r = validateProductionMaster(master({ sha256: x.file.sha256, world_slug: x.world_slug }), registry, FULL)
    assert.equal(r.verdict, 'REJECTED', x.registry_id)
    assert.ok(r.codes.includes('PMR_COMPOSITE_BOARD_AS_MASTER'), x.registry_id)
  }
})
