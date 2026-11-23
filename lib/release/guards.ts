// AVK-PROD-03A (C3, L2): secondary guards. Each excluded segment and API handler fails closed by
// itself, so a proxy matcher regression (Next.js 16 proxy docs: matcher changes can silently drop
// coverage) still cannot reach an excluded route or its backend.
import { notFound } from 'next/navigation'
import { excludedInScope } from './denial.ts'
import { isInstitutionalScope } from './scope.ts'

/** Call first in every excluded segment's server layout. */
export function guardExcludedSegment(): void {
  if (isInstitutionalScope()) notFound()
}

/** First statement of every excluded Route Handler: `const blocked = blockExcludedRoute(); if (blocked) return blocked`. */
export function blockExcludedRoute(): Response | null {
  return excludedInScope(isInstitutionalScope())
}

// AVK-FACE-V2-C02-1 (L2 for consumer routes): every Face V2 page, layout and Route Handler fails closed
// unless the build is the 'consumer-v2' scope -- independently of the proxy allowlist (L1).
import { isConsumerV2Scope } from './scope.ts'
import { denialResponse } from './denial.ts'

/** First statement of every consumer page component, generateMetadata and consumer segment layout. */
export function guardConsumerSegment(): void {
  if (!isConsumerV2Scope()) notFound()
}

/** First statement of every consumer Route Handler: `const blocked = blockNonConsumerRoute(); if (blocked) return blocked`. */
export function blockNonConsumerRoute(): Response | null {
  return isConsumerV2Scope() ? null : denialResponse(404)
}
