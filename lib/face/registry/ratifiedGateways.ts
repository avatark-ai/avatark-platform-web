// AVK-FACE-V32 FC09/FC10: CC-OD-03/04/05 gateway identities, held in the registry namespace (R-1: the only place
// world slugs may be spelled out). Re-exported by lib/face/v3/worldIdentity.ts.
export type GatewayDisposition = 'RETAINED_RATIFIED' | 'RETAINED_PENDING_STILLNESS_CANON_REVIEW'
/** CC-OD-03/04/05: the four priority gateway identities. The other eleven remain unresolved (OD-WR-01). */
export const RATIFIED_GATEWAYS: Readonly<Record<string, { readonly gateway: string; readonly disposition: GatewayDisposition; readonly decision: string }>> = Object.freeze({
  'living-forest': { gateway: 'VANAM', disposition: 'RETAINED_RATIFIED', decision: 'CC-OD-03' },
  'living-sea': { gateway: 'SAGARA', disposition: 'RETAINED_RATIFIED', decision: 'CC-OD-03' },
  'living-symphony': { gateway: 'Resonance Pavilion', disposition: 'RETAINED_RATIFIED', decision: 'CC-OD-04' },
  'living-stillness': { gateway: 'Mauna Mandala', disposition: 'RETAINED_PENDING_STILLNESS_CANON_REVIEW', decision: 'CC-OD-05' },
})

