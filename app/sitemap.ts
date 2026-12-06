import type { MetadataRoute } from 'next'
import { isPublicDiscoveryScope } from '@/lib/release/scope'
import { PUBLIC_DISCOVERY_INDEXABLE_PATHS, canonicalUrl } from '@/lib/release/publicDiscovery'

// AVK-FACE-V3-PRD-READY-02 (PR45): the R1 sitemap -- only the indexable canonical URLs (lib/release/publicDiscovery.ts).
// L1: /sitemap.xml is on the proxy allowlist in public-discovery only (404 everywhere else). L2: outside
// public-discovery this returns an empty sitemap. No lastModified (no truthful per-page date exists).
export default function sitemap(): MetadataRoute.Sitemap {
  if (!isPublicDiscoveryScope()) return []
  return PUBLIC_DISCOVERY_INDEXABLE_PATHS.map((p) => ({ url: canonicalUrl(p) }))
}
