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
// AVK-FACE-V3-FINAL-02B J10 (convergence with studiok.clearance-receipt.v1, read-only reconciliation; strengthening only):
//   * use: the clearance must grant the StudioK use `consumer` (internal_review / preview never authorise public Face).
//   * receipt: the clearance names its receipt id, which must equal the projection's verified receipt id; a host
//     list of revoked receipt ids is consulted (StudioK revokes receipts, Face also revokes versions).
//   * validity: the receipt's notBefore/notAfter window must contain the evaluation time (StudioK NOT_YET_VALID /
//     EXPIRED). A malformed window is refused. Pages rendered ahead of time are only as fresh as their render.
// Still NOT converged (StudioK authority, recorded in FINAL-02B 07-MEDIA-INTEGRATION-REGISTER): StudioK has no Face
// channel and no placement grant; signer/custodian (OD-8) unratified; per-rendition receipts (rendition_manifest.v1 is
// a DRAFT); publication authorization and delivery origin are separate, unimplemented authorities.
// ENGINEERING-PROPOSED CONTRACT: no StudioK Face channel or receipt exists yet (FACE-FINAL-ASSET-01, routed to
// StudioK Session S under OA-9). Digests are DECLARED values compared here; byte-level verification of fetched
// media is a host responsibility that does not exist in this build. Nothing in this build can pass this gate:
// TRUSTED_MEDIA_ORIGINS is empty.
import { isApprovedAsset, presentAsset, PLACEHOLDER_LABEL, TRUSTED_MEDIA_ORIGINS, type AssetPresentation, type VerifiedAssetProjection } from './assets.ts'
import { placementFor } from './mediaPlacement.ts'

export const FACE_CLEARANCE_CHANNEL = 'avatark-face-public-web' as const
/** Asset versions revoked by the host after projection. EMPTY: nothing has ever been cleared. */
export const REVOKED_ASSET_VERSIONS: readonly string[] = Object.freeze([])
/** Clearance receipts revoked by the host. EMPTY: no receipt has ever been issued for Face. */
export const REVOKED_RECEIPT_IDS: readonly string[] = Object.freeze([])
/** The only StudioK clearance use that authorises public Face presentation. */
export const FACE_CLEARANCE_USE = 'consumer' as const

export interface FaceClearance {
  readonly channel: string
  /** StudioK ClearanceUse granted by the receipt; must be FACE_CLEARANCE_USE. */
  readonly use: string
  /** Receipt id (studiok.clearance-receipt.v1 receiptId); must equal the projection's verified receipt. */
  readonly receiptId: string
  /** ISO-8601 receipt validity window (StudioK validity.notBefore / notAfter). */
  readonly validity: { readonly notBefore: string; readonly notAfter: string }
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
  | 'wrong-use' | 'receipt-mismatch' | 'validity-invalid' | 'not-yet-valid' | 'expired' | 'below-minimum-width'

export type ClearanceDecision = { readonly ok: true } | { readonly ok: false; readonly reason: ClearanceRefusal }

const SHA = /^[0-9a-f]{64}$/
const no = (reason: ClearanceRefusal): ClearanceDecision => ({ ok: false, reason })

/** Largest minimum rendition width over the placement's breakpoints (0 for an unknown placement). */
export function requiredRenditionWidth(placementId: string): number {
  const pl = placementFor(placementId)
  return pl ? Math.max(...Object.values(pl.crops).map((c) => c.minRenditionWidth)) : 0
}

function maxRenditionWidth(p: PlacementProjection): number {
  const ws = (p.renditions ?? []).map((r) => r?.width).filter((w): w is number => Number.isInteger(w))
  return ws.length ? Math.max(...ws) : 0
}

export function evaluatePlacementClearance(
  placementId: string,
  p: PlacementProjection | null | undefined,
  trustedOrigins: readonly string[] = TRUSTED_MEDIA_ORIGINS,
  revoked: readonly string[] = REVOKED_ASSET_VERSIONS,
  opts: { readonly at?: number; readonly revokedReceipts?: readonly string[] } = {},
): ClearanceDecision {
  const at = opts.at ?? Date.now()
  const revokedReceipts = opts.revokedReceipts ?? REVOKED_RECEIPT_IDS
  const placement = placementFor(placementId)
  if (!placement) return no('unknown-placement')
  if (!p) return no('missing')
  if (p.requirementId !== placement.requirementId) return no('wrong-requirement')
  if (!isApprovedAsset(p as VerifiedAssetProjection, trustedOrigins)) return no('base-gate')
  if (typeof p.assetVersionId === 'string' && revoked.includes(p.assetVersionId)) return no('revoked')
  const c = p.clearance
  if (!c || typeof c !== 'object') return no('no-clearance')
  if (c.channel !== FACE_CLEARANCE_CHANNEL) return no('wrong-channel')
  if (c.use !== FACE_CLEARANCE_USE) return no('wrong-use')
  if (typeof c.receiptId !== 'string' || c.receiptId === '' || c.receiptId !== p.clearanceReceiptId) return no('receipt-mismatch')
  if (revokedReceipts.includes(c.receiptId)) return no('revoked')
  const nb = typeof c.validity?.notBefore === 'string' ? Date.parse(c.validity.notBefore) : NaN
  const na = typeof c.validity?.notAfter === 'string' ? Date.parse(c.validity.notAfter) : NaN
  if (!Number.isFinite(nb) || !Number.isFinite(na) || na <= nb || !Number.isFinite(at)) return no('validity-invalid')
  if (at < nb) return no('not-yet-valid')
  if (at >= na) return no('expired')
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
  // FINAL-03 K14 (ED-K14-1, strengthening only): the widest cleared rendition must reach the placement's largest
  // minimum rendition width (mediaPlacement.ts, measured frames; the same minima StudioK FACE-FINAL-ASSET-01 S20
  // measured candidates against). Necessary, not sufficient: crop fit also depends on the master's aspect, which
  // StudioK checks before clearance. Without declared renditions the width is unknown, so the placement is refused.
  if (maxRenditionWidth(p) < requiredRenditionWidth(placementId)) return no('below-minimum-width')
  return { ok: true }
}

/** What a placement may show. Anything short of a full clearance degrades to the labelled placeholder. */
export function presentPlacement(placementId: string, p: PlacementProjection | null = null, trustedOrigins: readonly string[] = TRUSTED_MEDIA_ORIGINS, at: number = Date.now()): AssetPresentation {
  const placement = placementFor(placementId)
  if (!placement) throw new Error(`unknown placement ${placementId}`)
  if (evaluatePlacementClearance(placementId, p, trustedOrigins, REVOKED_ASSET_VERSIONS, { at }).ok) return presentAsset(placement.requirementId, p as VerifiedAssetProjection, trustedOrigins)
  return { kind: 'placeholder', requirementId: placement.requirementId, label: PLACEHOLDER_LABEL }
}
