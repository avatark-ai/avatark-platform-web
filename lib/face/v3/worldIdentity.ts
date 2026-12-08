// AVK-FACE-V32-CONTENT-CONVERGENCE-01 FC09/FC10: receiving the ratified WorldK world identity crosswalk (CC-OD-02)
// and gateway identities (CC-OD-03/04/05). Face joins on the stable slug only (crosswalk rule ID-2 / join rule J-1);
// namespaced historical codes are preserved as aliases and never used as a cross-platform key.
export const RATIFIED_CROSSWALK = Object.freeze({
  schema: 'avk-world-identity-crosswalk/1.0.0',
  ratification: 'CC-OD-02',
  sha256: '18cf808e881038b0ee42de4a0d0a5c32646412d393d52f85e04cb1fef02c839f',
  faceGatewayManifestSha256: 'cbc1a94c616c4147a9b1ce4dd97a28ee992041ef410c17ef32bcb3f5102b54b0',
  aliasRegistrySha256: 'e835604332f9d4c2ff9014ed92495de6c649355c3e07f612b696462f447132e5',
  worldRegistrySha256: '435cc8581b3a77be3798b1889117ac26d4c0d1b19a050153fb1506bcee0ae11e',
  joinKey: 'slug',
} as const)

export const IDENTITY_NAMESPACES = Object.freeze(['worldk', 'g05', 'g05-req', 'studiok', 'g02', 'ue', 'gn', 'design', 'g02-legacy'] as const)

export type GatewayDisposition = 'RETAINED_RATIFIED' | 'RETAINED_PENDING_STILLNESS_CANON_REVIEW'
/** CC-OD-03/04/05: the four priority gateway identities. The other eleven remain unresolved (OD-WR-01). */
export const RATIFIED_GATEWAYS: Readonly<Record<string, { readonly gateway: string; readonly disposition: GatewayDisposition; readonly decision: string }>> = Object.freeze({
  'living-forest': { gateway: 'VANAM', disposition: 'RETAINED_RATIFIED', decision: 'CC-OD-03' },
  'living-sea': { gateway: 'SAGARA', disposition: 'RETAINED_RATIFIED', decision: 'CC-OD-03' },
  'living-symphony': { gateway: 'Resonance Pavilion', disposition: 'RETAINED_RATIFIED', decision: 'CC-OD-04' },
  'living-stillness': { gateway: 'Mauna Mandala', disposition: 'RETAINED_PENDING_STILLNESS_CANON_REVIEW', decision: 'CC-OD-05' },
})

/** A gateway identity may be presented as final only when ratified without a pending review. */
export function gatewayPresentable(slug: string): boolean {
  return RATIFIED_GATEWAYS[slug]?.disposition === 'RETAINED_RATIFIED'
}

const SLUG = /^living-[a-z]+$/
/** J-1: join on slug only. A bare or namespaced code (W04, worldk:W04, g05:W07) is refused as a join key. */
export function crossPlatformJoinKey(record: { readonly slug?: unknown; readonly code?: unknown }): string | null {
  return typeof record.slug === 'string' && SLUG.test(record.slug) ? record.slug : null
}
