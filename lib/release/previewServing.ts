// AVK-FACE-V2-C03-1B (OD-C03-1A-R, closes R-PREV-1 / R-PREV-2): fail-closed refusal that keeps a
// 'consumer-v2' build from ever serving as Production.
//
// The Vercel build guards (scripts/vercel-ignore-build.sh, scripts/assert-preview-isolation.sh) only run when
// Vercel builds. Two paths skip them: promoting an already-built Preview deployment to Production, and merging
// the Preview scope commit into a branch whose build the guards admit. This module is the runtime net for both,
// plus a build-time check (scripts/assert-release-target.ts) for the merge path:
//
//   * runtime (proxy.ts, first statement): a consumer-v2 build answers 503 to every request unless the request
//     is for a loopback host or for this project's Face Preview hosts on *.vercel.app, and the runtime is not
//     Production. Production domains (custom domains, the project's production *.vercel.app aliases) are never
//     in the allowlist, so a promoted deployment refuses them whatever its environment variables say.
//   * build time: on Vercel, a consumer-v2 build fails unless it is a Preview build of exactly
//     FACE_PREVIEW_BRANCH. A merge of the scope commit into the Production branch (or any other branch) fails.
//
// Inert in 'institutional' and 'platform': they always get null (V1 parity is unaffected).
//
// AVK-FACE-V3-PRD-READY-02 (OD-PR-1): 'public-discovery' has its OWN admission contract, evaluated by the same two
// functions (so the proxy's first statement is unchanged). It may serve Production, but only on an explicit host
// allowlist, only from the Production branch or the R1 Preview branch, and its build refuses any conflicting
// configuration (fixture identity, broker, account mount, sign-in, secrets) or any malformed Vercel environment.
// Pure module (no next/* imports) so it loads under `node --test` and inside proxy.ts alike.
import type { ReleaseScope } from './scope.ts'
import { SECURITY_HEADERS } from './securityHeaders.ts'

/** The only branch allowed to build and serve the anonymous consumer Preview. */
export const FACE_PREVIEW_BRANCH = 'preview/avk-face-v2-consumer-01'

// Loopback only (local review and certification). Port optional.
const LOOPBACK_HOST = /^(127\.0\.0\.1|localhost|\[::1\])(:\d{1,5})?$/
// Vercel branch alias for FACE_PREVIEW_BRANCH (<project>-git-<branch>-<team>.vercel.app). The full label is 64
// characters and Vercel shortens labels to the 63-character DNS limit without documenting how, so only the
// stable 45-character prefix is pinned (one label: no dots after it). Hosts are assigned by Vercel to this
// project's deployments only; no Production alias or domain starts with this prefix.
const FACE_BRANCH_ALIAS = /^avatark-platform-web-git-preview-avk-face-v2-[a-z0-9-]+\.vercel\.app$/
// Vercel per-deployment URL (<project>-<9-character hash>-<team>.vercel.app). The production URL
// avatark-platform-web-avatark.vercel.app and the alias avatark-platform-web.vercel.app do not match.
const DEPLOYMENT_URL = /^avatark-platform-web-[a-z0-9]{9}-avatark\.vercel\.app$/

export type ServingEnv = Readonly<Record<string, string | undefined>>

// --- public-discovery (Face V3 R1) admission constants. Code constants, never environment variables. ---
/** The Vercel Production branch of this project (unchanged hosted configuration, recorded 2026-11-24). */
export const PUBLIC_DISCOVERY_PRODUCTION_BRANCH = 'platform/foundation-20260714'
/** The only branch whose Vercel Preview may build the public-discovery scope (owner-confirmable name). */
export const PUBLIC_DISCOVERY_PREVIEW_BRANCH = 'release/avatark-face-v3-r1'
/** Custom domains the R1 release may answer on. Indexable: only the apex (see PUBLIC_DISCOVERY_INDEXABLE_HOSTS). */
export const PUBLIC_DISCOVERY_HOSTS: readonly string[] = Object.freeze(['avatark.ai', 'www.avatark.ai', 'next.avatark.ai'])
export const PUBLIC_DISCOVERY_INDEXABLE_HOSTS: readonly string[] = Object.freeze(['avatark.ai'])
// This project's own Vercel hosts (SSO-protected; always noindex): the production aliases, per-deployment URLs and
// the R1 Preview branch alias (stable prefix only, as for FACE_BRANCH_ALIAS below).
const PROJECT_PRODUCTION_ALIASES = new Set(['avatark-platform-web.vercel.app', 'avatark-platform-web-avatark.vercel.app'])
const R1_BRANCH_ALIAS = /^avatark-platform-web-git-release-avatark-face-v3-r1[a-z0-9-]*\.vercel\.app$/
/**
 * AVK-FACE-V3-HOSTED-PREVIEW-02 (HP-F1): Vercel generates per-deployment hostnames for this project with the project
 * name TRUNCATED to `avatark-platform` (observed: avatark-platform-p7fi69pjr-avatark.vercel.app, dpl_Foj4YD9w), which
 * DEPLOYMENT_URL above never matches. This narrow, project- and team-specific form is admitted ONLY as the
 * deployment's own verified identity (isVerifiedOwnDeploymentHost) -- never as a free-standing allowlist entry.
 */
export const PUBLIC_DISCOVERY_DEPLOYMENT_HOST = /^avatark-platform-[a-z0-9]{9}-avatark\.vercel\.app$/
/** Env that would contradict the R1 contract. Values are never read beyond "unset / 'false'". */
export const PUBLIC_DISCOVERY_MUST_BE_UNSET = Object.freeze(['FACE_FIXTURE_PERSONA', 'SUPABASE_SERVICE_ROLE_KEY', 'ONBOARDING_RECEIPT_SECRET'])
export const PUBLIC_DISCOVERY_MUST_BE_OFF = Object.freeze(['NEXT_PUBLIC_ACCOUNT_MOUNT_ENABLED', 'NEXT_PUBLIC_INSTITUTIONAL_SIGNIN_ENABLED', 'NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED'])

export type RefusalReason =
  | 'production-runtime'
  | 'vercel-non-preview-runtime'
  | 'vercel-wrong-branch'
  | 'host-not-allowed'
  | 'vercel-unsupported-runtime'
  | 'malformed-runtime'

export function isAllowedPreviewHost(host: string | null | undefined): boolean {
  if (!host) return false
  const h = host.trim().toLowerCase()
  if (h.length > 253) return false
  if (LOOPBACK_HOST.test(h)) return true
  return FACE_BRANCH_ALIAS.test(h) || DEPLOYMENT_URL.test(h)
}

const normHost = (host: string | null | undefined): string | null => {
  if (!host) return null
  const h = host.trim().toLowerCase()
  return h.length === 0 || h.length > 253 ? null : h
}

/** public-discovery host allowlist: loopback, the three custom domains, this project's own *.vercel.app hosts. */
export function isAllowedPublicDiscoveryHost(host: string | null | undefined): boolean {
  const h = normHost(host)
  if (!h) return false
  if (LOOPBACK_HOST.test(h)) return true
  if (PUBLIC_DISCOVERY_HOSTS.includes(h)) return true
  return PROJECT_PRODUCTION_ALIASES.has(h) || DEPLOYMENT_URL.test(h) || R1_BRANCH_ALIAS.test(h)
}

/**
 * HOSTED-PREVIEW-02 (HP03): true only when `host` is THIS deployment's own generated URL: `VERCEL=1`, the
 * platform-set system variable `VERCEL_URL` (never request-derived) has the narrow PUBLIC_DISCOVERY_DEPLOYMENT_HOST
 * form, and `host` equals it exactly after the shared normalisation. Another deployment's URL, any other
 * *.vercel.app host, and every host when VERCEL_URL is absent or malformed are refused.
 */
export function isVerifiedOwnDeploymentHost(host: string | null | undefined, env: ServingEnv): boolean {
  if (env.VERCEL !== '1') return false
  const own = normHost(env.VERCEL_URL)
  const h = normHost(host)
  return own !== null && h !== null && PUBLIC_DISCOVERY_DEPLOYMENT_HOST.test(own) && h === own
}

/** True only for the apex: every other admitted host (next.*, www, *.vercel.app, loopback) is served noindex. */
export function isIndexablePublicDiscoveryHost(host: string | null | undefined): boolean {
  const h = normHost(host)
  return h !== null && PUBLIC_DISCOVERY_INDEXABLE_HOSTS.includes(h)
}

/** Shared public-discovery environment rule (runtime and build): null = admissible. */
function publicDiscoveryEnvRefusal(env: ServingEnv): RefusalReason | null {
  if (!env.VERCEL) {
    // Local certification only: a Vercel environment name without VERCEL is a malformed configuration.
    return env.VERCEL_ENV !== undefined || env.VERCEL_TARGET_ENV !== undefined ? 'malformed-runtime' : null
  }
  if (env.VERCEL_TARGET_ENV !== undefined && env.VERCEL_TARGET_ENV !== env.VERCEL_ENV) return 'vercel-unsupported-runtime'
  if (env.VERCEL_ENV === 'production') {
    if (env.VERCEL_GIT_COMMIT_REF !== undefined && env.VERCEL_GIT_COMMIT_REF !== PUBLIC_DISCOVERY_PRODUCTION_BRANCH) return 'vercel-wrong-branch'
    return null
  }
  if (env.VERCEL_ENV === 'preview') {
    if (env.VERCEL_GIT_COMMIT_REF !== undefined && env.VERCEL_GIT_COMMIT_REF !== PUBLIC_DISCOVERY_PREVIEW_BRANCH) return 'vercel-wrong-branch'
    return null
  }
  return 'vercel-unsupported-runtime'
}

/**
 * Runtime decision for one request. null = serve normally. Only 'consumer-v2' and 'public-discovery' can ever be refused.
 * `hosts` are the request's Host and, when present, X-Forwarded-Host: every one given must be allowed.
 */
export function consumerServingRefusal(
  scope: ReleaseScope,
  env: ServingEnv,
  hosts: ReadonlyArray<string | null | undefined>,
): RefusalReason | null {
  if (scope === 'public-discovery') {
    const envRefusal = publicDiscoveryEnvRefusal(env)
    if (envRefusal) return envRefusal
    const givenPd = hosts.filter((h): h is string => h !== null && h !== undefined)
    // HOSTED-PREVIEW-02: a host passes if it is on the public-discovery allowlist OR is this deployment's own verified
    // generated URL. Every given host (Host and X-Forwarded-Host) must pass.
    if (givenPd.length === 0 || !givenPd.every((h) => isAllowedPublicDiscoveryHost(h) || isVerifiedOwnDeploymentHost(h, env))) return 'host-not-allowed'
    return null
  }
  if (scope !== 'consumer-v2') return null
  if (env.VERCEL_ENV === 'production' || env.VERCEL_TARGET_ENV === 'production') return 'production-runtime'
  if (env.VERCEL) {
    if (env.VERCEL_ENV !== 'preview') return 'vercel-non-preview-runtime'
    // Vercel exposes the branch at runtime; when it is present it must be the Face Preview branch.
    if (env.VERCEL_GIT_COMMIT_REF !== undefined && env.VERCEL_GIT_COMMIT_REF !== FACE_PREVIEW_BRANCH) return 'vercel-wrong-branch'
  }
  const given = hosts.filter((h): h is string => h !== null && h !== undefined)
  if (given.length === 0 || !given.every(isAllowedPreviewHost)) return 'host-not-allowed'
  return null
}

/**
 * Build-time decision (scripts/assert-release-target.ts). null = build may proceed. Off Vercel (local
 * certification) a consumer-v2 build is allowed: it can then serve loopback hosts only (runtime rule).
 */
export interface CodeFlags {
  readonly fixtureIdentityEnabled: boolean
  readonly brokerIntegrationEnabled: boolean
}

export function consumerBuildRefusal(scope: ReleaseScope, env: ServingEnv, flags?: CodeFlags): string | null {
  if (scope === 'public-discovery') {
    // Fail closed when the caller cannot vouch for the code constants.
    if (!flags) return 'public-discovery build requires the identity code flags'
    if (flags.fixtureIdentityEnabled) return 'public-discovery never builds with fixture identity enabled'
    if (flags.brokerIntegrationEnabled) return 'public-discovery never builds with the Identity broker enabled'
    for (const k of PUBLIC_DISCOVERY_MUST_BE_UNSET) if (env[k] !== undefined) return `public-discovery conflicting configuration: ${k} must be unset`
    for (const k of PUBLIC_DISCOVERY_MUST_BE_OFF) if (env[k] !== undefined && env[k] !== 'false') return `public-discovery conflicting configuration: ${k} must be unset or false`
    const r = publicDiscoveryEnvRefusal(env)
    if (r === 'malformed-runtime') return 'public-discovery malformed environment: VERCEL_ENV/VERCEL_TARGET_ENV without VERCEL'
    if (r === 'vercel-unsupported-runtime') return 'public-discovery builds on Vercel only for production or preview'
    if (r === 'vercel-wrong-branch') return 'public-discovery builds only on the Production branch (production) or the R1 branch (preview)'
    // Vercel always exposes the branch at build time; a hosted build without it cannot be admitted.
    if (env.VERCEL && env.VERCEL_GIT_COMMIT_REF === undefined) return 'public-discovery hosted build without a branch'
    return null
  }
  if (scope !== 'consumer-v2') return null
  if (env.VERCEL_ENV === 'production' || env.VERCEL_TARGET_ENV === 'production') return 'consumer-v2 scope must never build for Production'
  if (!env.VERCEL) return null
  if (env.VERCEL_ENV !== 'preview') return 'consumer-v2 scope builds on Vercel only as a Preview'
  if (env.VERCEL_GIT_COMMIT_REF !== FACE_PREVIEW_BRANCH) return 'consumer-v2 scope builds only on the Face Preview branch'
  return null
}

/** Fixed, content-free refusal. Never echoes request data or the reason. */
export function refusalResponse(): Response {
  const headers = new Headers({
    'content-type': 'text/plain; charset=utf-8',
    'cache-control': 'private, no-store',
    'x-robots-tag': 'noindex, nofollow',
  })
  for (const h of SECURITY_HEADERS) headers.set(h.key, h.value)
  return new Response('Service Unavailable', { status: 503, headers })
}

/**
 * Reads the serving environment without letting a bundler inline it at build time: a promoted deployment
 * must be judged by the environment it runs in, not the one it was built in.
 */
export function runtimeServingEnv(): ServingEnv {
  const env = process.env
  const pick = (k: string) => env[k]
  return {
    VERCEL: pick('VERCEL'),
    VERCEL_ENV: pick('VERCEL_ENV'),
    VERCEL_TARGET_ENV: pick('VERCEL_TARGET_ENV'),
    VERCEL_GIT_COMMIT_REF: pick('VERCEL_GIT_COMMIT_REF'),
    // HOSTED-PREVIEW-02: the deployment's own generated hostname (Vercel system variable), used only by
    // isVerifiedOwnDeploymentHost for the public-discovery scope.
    VERCEL_URL: pick('VERCEL_URL'),
  }
}
