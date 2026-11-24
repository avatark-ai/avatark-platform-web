// AVK-PROD-03A (C1/C2): immutable release scope and deny-by-default request allowlist.
//
// The release scope is a CODE CONSTANT, never an environment variable: a missing, renamed or
// mis-set env can never widen what this build serves. Widening the scope (Scope II) requires a
// code change through its own owner gate.
//
// Pure module (no next/* imports) so it loads under `node --test` and inside proxy.ts alike.
import { APPROVED_LEGAL_PATHS } from './legalGate.ts'
import { CONSUMER_URLS } from './consumerRoutes.ts'

// AVK-FACE-V2-C02-1: a third scope, 'consumer-v2', adds the Face V2 consumer routes
// (lib/release/consumerRoutes.ts) to the SAME deny-by-default allowlist. It is not a widening of the
// institutional build: the default constant below stays 'institutional', and only the explicitly labelled
// local owner-review commit (C02-R) may switch it.
export type ReleaseScope = 'institutional' | 'consumer-v2' | 'platform'

// AVK-FACE-V2-C03-1 ANONYMOUS PREVIEW SCOPE -- ONLY on branch preview/avk-face-v2-consumer-01. Never merge this
// commit into a release or trunk branch: there the default scope stays 'institutional' (guard tests enforce it).
// Fixture identity and the Identity broker stay OFF (asserted in scope.test.ts on this branch).
export const RELEASE_SCOPE: ReleaseScope = 'consumer-v2'

/**
 * True in every deny-by-default public-face scope: 'institutional' and 'consumer-v2'. In both, the V1-I
 * pages render their institutional variants, no Supabase session is created, and every excluded route
 * (auth, account, admin, Echo, ...) fails closed. Keeping V1-I behaviour identical in consumer-v2 is what
 * lets scripts/v1-route-parity.mjs prove the 24 non-home V1-I URLs byte-identical in either scope.
 */
export function isInstitutionalScope(scope: ReleaseScope = RELEASE_SCOPE): boolean {
  return scope === 'institutional' || scope === 'consumer-v2'
}

/** True only in the Face V2 consumer scope: the consumer routes are served and `/` is the consumer home. */
export function isConsumerV2Scope(scope: ReleaseScope = RELEASE_SCOPE): boolean {
  return scope === 'consumer-v2'
}

// The exact 12 Canon plate slugs (AVK-PROD-02R frozen inventory). Pinned here as a closed list;
// lib/release/scope.test.ts cross-checks it against lib/content/canonPlates.ts.
export const CANON_PLATE_SLUGS = [
  'orientation',
  'symmetry',
  'repetition',
  'verticality',
  'threshold',
  'precision',
  'circumambulation',
  'material-logic',
  'fractals',
  'time',
  'erosion',
  'synthesis',
] as const

// The 13 fixed institutional pages; with the 12 plates this is the frozen set of 25 URLs.
export const INSTITUTIONAL_PAGES = [
  '/',
  '/living-worlds',
  '/foundation',
  '/ecosystem',
  '/canon',
  '/canon/alignment',
  '/canon/dynamics',
  '/canon/operators',
  '/canon/sacred-geometry',
  '/founder',
  '/founder/question',
  '/founder/synthesis',
  '/founder/future',
] as const

export const INSTITUTIONAL_URLS: readonly string[] = [
  ...INSTITUTIONAL_PAGES,
  ...CANON_PLATE_SLUGS.map((slug) => `/canon/sacred-geometry/${slug}`),
]

// Framework resources answered by this app itself. /_next/static/* is served before the proxy
// (excluded from its matcher) and is listed here only so the pure decision stays complete.
export const FRAMEWORK_PATHS = ['/favicon.ico', '/robots.txt'] as const
const STATIC_ASSET_PREFIX = '/_next/static/'

// AVK-PROD-03C-02a: a legal route (/privacy, /terms, /contact) joins the allowlist only once its
// document passes lib/release/legalGate.ts. Until then the proxy denies it with 404 like any unknown path.
const ALLOWED = new Set<string>([...INSTITUTIONAL_URLS, ...APPROVED_LEGAL_PATHS, ...FRAMEWORK_PATHS])
// AVK-FACE-V2-C02-1: consumer-v2 adds only exact consumer URLs; GET/HEAD-only applies to them too.
const CONSUMER_ALLOWED = new Set<string>(CONSUMER_URLS)
const ALLOWED_METHODS = new Set(['GET', 'HEAD'])

export type RequestDecision =
  | { kind: 'ALLOW' }
  | { kind: 'DENY'; status: 404 }
  | { kind: 'DENY'; status: 405 }

/**
 * Exact-match decision on the raw request pathname. Anything not byte-identical to an allowed
 * path -- encoded variants, trailing slashes, case changes, dot segments, double slashes,
 * extensions -- is denied, so normalisation tricks cannot reach an excluded route.
 * Path first (404), then method (405): an unsupported method on an excluded path stays 404.
 */
export function decideRequest(method: string, pathname: string, scope: ReleaseScope = RELEASE_SCOPE): RequestDecision {
  if (!isInstitutionalScope(scope)) return { kind: 'ALLOW' }
  const allowedPath =
    ALLOWED.has(pathname) ||
    (isConsumerV2Scope(scope) && CONSUMER_ALLOWED.has(pathname)) ||
    (pathname.startsWith(STATIC_ASSET_PREFIX) && !pathname.includes('..'))
  if (!allowedPath) return { kind: 'DENY', status: 404 }
  if (!ALLOWED_METHODS.has(method.toUpperCase())) return { kind: 'DENY', status: 405 }
  return { kind: 'ALLOW' }
}
