// AVK-FACE-V3-ENG-01 (V11/V12): StudioK asset approval presentation.
//
// AvatarK Face does NOT keep a competing StudioK registry (G05 §2.1). It holds only the ids of the eighteen
// G05 consumer-surface requirements and a STRICT gate deciding whether a host-supplied, host-verified
// projection may render. StudioK reports zero assets cleared for consumer delivery (AVK-STUDIOK-FACE-V3-01),
// so every requirement resolves to an explicitly identified LOCAL PLACEHOLDER in this build.
//
// Reconciles CE01 `AssetReference {assetVersionId, receiptId, src, alt}` and CE03 `VerifiedAssetProjection`
// (+ `isVerifiedRenderableAsset`). Corrections over CE03:
//   * No default trusted origins. CE03 defaulted to https://assets.avatark.ai and https://cdn.avatark.ai,
//     neither of which is an authorised, verified asset origin. Here the allowlist is a code constant and EMPTY.
//   * Relative URLs are accepted only under one fixed local prefix, with no dot segments or encodings
//     (CE03 accepted ANY same-origin path, e.g. /auth/broker/start).
//   * Revocation and a publication-verification flag are required (G05 ENG-FACE-09, StudioK ClearanceReceipt).
//   * Origins are compared after URL parsing; userinfo, ports other than default, fragments and non-https fail.
//
// Pure module: node --test safe.
import { G05_WORLD_DESIGN } from '../registry/g05Design.ts'

export type AssetRequirementTarget = { readonly kind: 'world'; readonly slug: string } | { readonly kind: 'water'; readonly atlasId: string }

export interface AssetRequirement {
  readonly requirementId: string
  readonly priority: 'P0' | 'P1' | 'P2'
  readonly target: AssetRequirementTarget
}

// G05 Deliverable 2 §2.2 (fifteen worlds) + §2.3 (three Water Across Civilizations domains).
export const ASSET_REQUIREMENTS: readonly AssetRequirement[] = Object.freeze([
  ...G05_WORLD_DESIGN.map((d) => ({ requirementId: d.requirementId, priority: d.priority, target: { kind: 'world' as const, slug: d.slug } })),
  { requirementId: 'AVK-FACE-REQ-WATER-001', priority: 'P1', target: { kind: 'water', atlasId: 'ATLAS-WATER-001' } },
  { requirementId: 'AVK-FACE-REQ-WATER-002', priority: 'P1', target: { kind: 'water', atlasId: 'ATLAS-WATER-002' } },
  { requirementId: 'AVK-FACE-REQ-WATER-003', priority: 'P1', target: { kind: 'water', atlasId: 'ATLAS-WATER-003' } },
])

/** The G05 requirement id for a world slug or an atlas domain; null if G05 defines none. */
export function requirementFor(target: { slug: string } | { atlasId: string }): string | null {
  const r = ASSET_REQUIREMENTS.find((x) =>
    'slug' in target ? x.target.kind === 'world' && x.target.slug === target.slug : x.target.kind === 'water' && x.target.atlasId === target.atlasId,
  )
  return r?.requirementId ?? null
}

/** Host-verified StudioK projection (CE03 shape + revocation/publication). Grants nothing by itself. */
export interface VerifiedAssetProjection {
  readonly requirementId: string
  readonly assetVersionId?: string
  readonly clearanceReceiptId?: string
  readonly clearanceReceiptVerified: boolean
  readonly publicWebApproved: boolean
  readonly publicationVerified: boolean
  readonly revoked: boolean
  readonly mediaUrl?: string
  readonly altText: string
  /** FINAL-02A H22: optional responsive renditions. Fail closed: one invalid rendition rejects the projection. */
  readonly renditions?: readonly { readonly width: number; readonly url: string }[]
}

/** Authorised media origins. EMPTY: no StudioK delivery origin is authorised for Face (owner decision). */
export const TRUSTED_MEDIA_ORIGINS: readonly string[] = Object.freeze([])
/** The only same-origin prefix a cleared asset may be served from. Nothing is served there yet. */
export const LOCAL_ASSET_PREFIX = '/face-assets/'

/** Parsed media-origin validation. Returns the normalised URL to render, or null. */
export function validateMediaUrl(raw: unknown, trustedOrigins: readonly string[] = TRUSTED_MEDIA_ORIGINS): string | null {
  if (typeof raw !== 'string') return null
  const url = raw.trim()
  if (url.length === 0 || url.length > 2048 || url !== raw) return null
  if (/[\\\u0000- \u007f]/.test(url)) return null
  if (url.startsWith('/') && !url.startsWith('//')) {
    if (!url.startsWith(LOCAL_ASSET_PREFIX)) return null
    if (/%|\/\.\.?(\/|$)|[?#]/.test(url)) return null
    return url
  }
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return null
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.port || parsed.hash) return null
  if (!trustedOrigins.includes(parsed.origin)) return null
  return parsed.href
}

const nonEmpty = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0

/** Strict approval: every flag must be literally true, ids present, not revoked, and the URL must validate. */
export function isApprovedAsset(p: VerifiedAssetProjection | null | undefined, trustedOrigins: readonly string[] = TRUSTED_MEDIA_ORIGINS): boolean {
  if (!p) return false
  if (p.clearanceReceiptVerified !== true || p.publicWebApproved !== true || p.publicationVerified !== true) return false
  if (p.revoked !== false) return false
  if (!nonEmpty(p.assetVersionId) || !nonEmpty(p.clearanceReceiptId)) return false
  if (!ASSET_REQUIREMENTS.some((r) => r.requirementId === p.requirementId)) return false
  if (validateMediaUrl(p.mediaUrl, trustedOrigins) === null) return false
  return validRenditions(p.renditions, trustedOrigins) !== null
}

/** Validated `srcset` value, '' when no renditions are supplied, or null if ANY rendition is invalid. */
export function validRenditions(r: VerifiedAssetProjection['renditions'], trustedOrigins: readonly string[] = TRUSTED_MEDIA_ORIGINS): string | null {
  if (r === undefined) return ''
  if (!Array.isArray(r) || r.length === 0 || r.length > 8) return null
  const parts: string[] = []
  const widths = new Set<number>()
  for (const x of r) {
    if (!x || !Number.isInteger(x.width) || x.width < 160 || x.width > 7680 || widths.has(x.width)) return null
    const u = validateMediaUrl(x.url, trustedOrigins)
    if (u === null) return null
    widths.add(x.width); parts.push(`${u} ${x.width}w`)
  }
  return parts.join(', ')
}

export type AssetPresentation =
  | { readonly kind: 'approved'; readonly src: string; readonly alt: string; readonly requirementId: string; readonly srcSet?: string }
  | { readonly kind: 'placeholder'; readonly requirementId: string; readonly label: string }

// ENG-02: no internal process wording on consumer surfaces (C02 N-2 / G05 ENG-FACE-08).
export const PLACEHOLDER_LABEL = 'Illustrative placeholder image.'

/**
 * Decide what a surface may show for a requirement. With no host projection (the state of this build) the
 * answer is always an identified local placeholder; a projection that fails any check also degrades to it.
 */
export function presentAsset(requirementId: string, projection: VerifiedAssetProjection | null = null, trustedOrigins: readonly string[] = TRUSTED_MEDIA_ORIGINS): AssetPresentation {
  if (projection && projection.requirementId === requirementId && isApprovedAsset(projection, trustedOrigins)) {
    const srcSet = validRenditions(projection.renditions, trustedOrigins) as string
    return { kind: 'approved', src: validateMediaUrl(projection.mediaUrl, trustedOrigins) as string, alt: projection.altText, requirementId, ...(srcSet ? { srcSet } : {}) }
  }
  return { kind: 'placeholder', requirementId, label: PLACEHOLDER_LABEL }
}

/** Bounded retry policy for an approved image that fails to load (ENG-FACE-09 graceful fallback). */
export const IMAGE_MAX_ATTEMPTS = 2

export type ImageLoadState = { readonly attempt: number; readonly status: 'loading' | 'loaded' | 'failed' }

export function nextImageState(s: ImageLoadState, event: 'load' | 'error' | 'retry'): ImageLoadState {
  if (event === 'load') return { attempt: s.attempt, status: 'loaded' }
  if (event === 'error') return { attempt: s.attempt, status: 'failed' }
  if (s.status !== 'failed' || s.attempt >= IMAGE_MAX_ATTEMPTS) return s
  return { attempt: s.attempt + 1, status: 'loading' }
}

export function canRetryImage(s: ImageLoadState): boolean {
  return s.status === 'failed' && s.attempt < IMAGE_MAX_ATTEMPTS
}
