// AVK-FACE-V3-PRD-READY-02 (PR45): public representation of the 'public-discovery' scope -- canonical origin,
// the indexable canonical URL set (sitemap + HTTP canonical Link header), and OpenGraph defaults.
//
// Canonical tags for the 25 V1-I pages are sent as an HTTP `Link: <…>; rel="canonical"` header (proxy.ts), not
// as <link> elements, so the V1-I HTML stays byte-identical to the owner-accepted 8d61a85 baseline. The Face
// discovery pages also carry OpenGraph metadata (faceOpenGraph below).
//
// Pure module (no next/* imports) so it loads under `node --test` and inside proxy.ts alike.
import { INSTITUTIONAL_URLS, RELEASE_SCOPE, isPublicDiscoveryScope, type ReleaseScope } from './scope.ts'
import { WORLD_SLUGS } from '../face/registry/catalogue.ts'
import { THRESHOLD_WORLD_SLUGS } from '../face/threshold.ts'

/** The R1 canonical origin (the apex after the separately authorised D-B cut-over). Owner-confirmable. */
export const PUBLIC_CANONICAL_ORIGIN = 'https://avatark.ai'

/**
 * Indexable canonical paths: the 25 V1-I URLs and the public discovery pages. Never: /my-journey (personal
 * surface, noindex), /go/{slug} (referral entry, noindex + canonical to the world), /entry (legacy holding page).
 */
export const PUBLIC_DISCOVERY_INDEXABLE_PATHS: readonly string[] = Object.freeze([
  ...INSTITUTIONAL_URLS,
  '/discover',
  '/worlds',
  ...WORLD_SLUGS.map((s) => `/worlds/${s}`),
  ...THRESHOLD_WORLD_SLUGS.map((s) => `/worlds/${s}/threshold`),
  '/watch',
  '/play',
  '/ideas',
  '/platforms',
])
const INDEXABLE = new Set(PUBLIC_DISCOVERY_INDEXABLE_PATHS)

export function isIndexablePublicPath(pathname: string): boolean {
  return INDEXABLE.has(pathname)
}

export function canonicalUrl(pathname: string): string {
  return `${PUBLIC_CANONICAL_ORIGIN}${pathname === '/' ? '/' : pathname}`
}

/** The HTTP canonical Link header value for an indexable path. */
export function canonicalLinkHeader(pathname: string): string | null {
  return isIndexablePublicPath(pathname) ? `<${canonicalUrl(pathname)}>; rel="canonical"` : null
}

/** OpenGraph / Twitter metadata for a Face discovery page (absolute URLs on the canonical origin). */
export function faceOpenGraph(pathname: string, title: string, description?: string) {
  return {
    metadataBase: new URL(PUBLIC_CANONICAL_ORIGIN),
    alternates: { canonical: pathname },
    openGraph: { type: 'website' as const, siteName: 'AvatarK', locale: 'en_US', url: pathname, title, ...(description ? { description } : {}) },
    twitter: { card: 'summary' as const, title, ...(description ? { description } : {}) },
  }
}

/**
 * Adds OpenGraph/Twitter/canonical metadata to a Face discovery page's metadata -- in the public-discovery scope and
 * for indexable paths only. Every other scope (the consumer-v2 protected preview included) gets its metadata back
 * unchanged, so their rendered HTML does not move.
 */
export function withFaceOpenGraph<T extends { title?: unknown; description?: unknown }>(pathname: string, meta: T, scope: ReleaseScope = RELEASE_SCOPE): T {
  if (!isPublicDiscoveryScope(scope) || !isIndexablePublicPath(pathname) || typeof meta.title !== 'string') return meta
  const description = typeof meta.description === 'string' ? meta.description : undefined
  return { ...meta, ...faceOpenGraph(pathname, meta.title, description) }
}
