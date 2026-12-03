// AVK-FACE-V3-FINAL-02A H23: placement-scoped clearance enforcement for AvatarK Face media. Pure; fail closed.
//
// Layered ON TOP of isApprovedAsset (assets.ts: receipt verified, public-web approved, publication verified, not
// revoked, ids present, known requirement, trusted origin, valid renditions), never instead of it. Adds:
//   * channel: the clearance must name the AvatarK Face public-web channel. CinemaK or StreamK clearance (or any
//     other channel) never authorises Face use.
//   * placement: the clearance must list this exact placement id.
//   * AssetVersion: the clearance must be for the exact asset version the projection carries.
//   * rendition digest: the media URL and every rendition must carry a sha256 that equals the digest the
//     clearance recorded for that URL (an altered rendition, or one the clearance never saw, is refused).
//   * revocation: a host revocation list is consulted in addition to the projection's own flag.
// ENGINEERING-PROPOSED CONTRACT: no StudioK Face channel or receipt exists yet (FACE-FINAL-ASSET-01, routed to
// StudioK Session S under OA-9). Digests are DECLARED values compared here; byte-level verification of fetched
// media is a host responsibility that does not exist in this build. Nothing in this build can pass this gate:
// TRUSTED_MEDIA_ORIGINS is empty.
import { isApprovedAsset, presentAsset, PLACEHOLDER_LABEL, TRUSTED_MEDIA_ORIGINS, type AssetPresentation, type VerifiedAssetProjection } from './assets.ts'
import { placementFor } from './mediaPlacement.ts'

export const FACE_CLEARANCE_CHANNEL = 'avatark-face-public-web' as const
/** Asset versions revoked by the host after projection. EMPTY: nothing has ever been cleared. */
export const REVOKED_ASSET_VERSIONS: readonly string[] = Object.freeze([])

export interface FaceClearance {
  readonly channel: string
  readonly placementIds: readonly string[]
  readonly assetVersionId: string
  /** URL -> sha256 recorded by the clearance receipt for each cleared rendition. */
  readonly renditionDigests: Readonly<Record<string, string>>
}

export interface PlacementProjection extends Omit<VerifiedAssetProjection, 'renditions'> {
  readonly clearance?: FaceClearance
  readonly mediaSha256?: string
  readonly renditions?: readonly { readonly width: number; readonly url: string; readonly sha256?: string }[]
}

export type ClearanceRefusal =
  | 'unknown-placement' | 'missing' | 'wrong-requirement' | 'base-gate' | 'no-clearance' | 'wrong-channel'
  | 'placement-not-cleared' | 'asset-version-mismatch' | 'digest-missing' | 'digest-altered' | 'revoked'

export type ClearanceDecision = { readonly ok: true } | { readonly ok: false; readonly reason: ClearanceRefusal }

const SHA = /^[0-9a-f]{64}$/
const no = (reason: ClearanceRefusal): ClearanceDecision => ({ ok: false, reason })

export function evaluatePlacementClearance(
  placementId: string,
  p: PlacementProjection | null | undefined,
  trustedOrigins: readonly string[] = TRUSTED_MEDIA_ORIGINS,
  revoked: readonly string[] = REVOKED_ASSET_VERSIONS,
): ClearanceDecision {
  const placement = placementFor(placementId)
  if (!placement) return no('unknown-placement')
  if (!p) return no('missing')
  if (p.requirementId !== placement.requirementId) return no('wrong-requirement')
  if (!isApprovedAsset(p as VerifiedAssetProjection, trustedOrigins)) return no('base-gate')
  if (typeof p.assetVersionId === 'string' && revoked.includes(p.assetVersionId)) return no('revoked')
  const c = p.clearance
  if (!c || typeof c !== 'object') return no('no-clearance')
  if (c.channel !== FACE_CLEARANCE_CHANNEL) return no('wrong-channel')
  if (!Array.isArray(c.placementIds) || !c.placementIds.includes(placementId)) return no('placement-not-cleared')
  if (c.assetVersionId !== p.assetVersionId) return no('asset-version-mismatch')
  const digests = c.renditionDigests ?? {}
  const pairs: [string | undefined, string | undefined][] = [[p.mediaUrl, p.mediaSha256], ...(p.renditions ?? []).map((r) => [r.url, r.sha256] as [string, string | undefined])]
  for (const [url, sha] of pairs) {
    if (typeof url !== 'string' || typeof sha !== 'string' || !SHA.test(sha)) return no('digest-missing')
    const recorded = Object.prototype.hasOwnProperty.call(digests, url) ? digests[url] : undefined
    if (typeof recorded !== 'string' || !SHA.test(recorded)) return no('digest-missing')
    if (recorded !== sha) return no('digest-altered')
  }
  return { ok: true }
}

/** What a placement may show. Anything short of a full clearance degrades to the labelled placeholder. */
export function presentPlacement(placementId: string, p: PlacementProjection | null = null, trustedOrigins: readonly string[] = TRUSTED_MEDIA_ORIGINS): AssetPresentation {
  const placement = placementFor(placementId)
  if (!placement) throw new Error(`unknown placement ${placementId}`)
  if (evaluatePlacementClearance(placementId, p, trustedOrigins).ok) return presentAsset(placement.requirementId, p as VerifiedAssetProjection, trustedOrigins)
  return { kind: 'placeholder', requirementId: placement.requirementId, label: PLACEHOLDER_LABEL }
}
