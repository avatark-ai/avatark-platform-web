import type { MetadataRoute } from 'next'
import { isPublicDiscoveryScope } from '@/lib/release/scope'
import { PUBLIC_CANONICAL_ORIGIN } from '@/lib/release/publicDiscovery'

// AVK-PROD-03A (C6, I-1): interim-host robots policy. Crawling is allowed so crawlers can see the
// X-Robots-Tag: noindex header on next.avatark.ai; no sitemap until the separately authorized apex
// cut-over (a sitemap of noindex pages would contradict itself).
// AVK-FACE-V3-PRD-READY-02 (PR45): the public-discovery scope (R1, intended for the apex) names its sitemap; every
// non-apex host still answers noindex (proxy.ts), so the sitemap only takes effect on avatark.ai.
export default function robots(): MetadataRoute.Robots {
  if (isPublicDiscoveryScope()) {
    return { rules: { userAgent: '*', allow: '/' }, sitemap: `${PUBLIC_CANONICAL_ORIGIN}/sitemap.xml` }
  }
  return {
    rules: { userAgent: '*', allow: '/' },
  }
}
