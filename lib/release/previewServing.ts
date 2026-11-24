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
// Inert in every other scope: 'institutional' and 'platform' always get null (V1 parity is unaffected).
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

export type RefusalReason =
  | 'production-runtime'
  | 'vercel-non-preview-runtime'
  | 'vercel-wrong-branch'
  | 'host-not-allowed'

export function isAllowedPreviewHost(host: string | null | undefined): boolean {
  if (!host) return false
  const h = host.trim().toLowerCase()
  if (h.length > 253) return false
  if (LOOPBACK_HOST.test(h)) return true
  return FACE_BRANCH_ALIAS.test(h) || DEPLOYMENT_URL.test(h)
}

/**
 * Runtime decision for one request. null = serve normally. Only 'consumer-v2' can ever be refused.
 * `hosts` are the request's Host and, when present, X-Forwarded-Host: every one given must be allowed.
 */
export function consumerServingRefusal(
  scope: ReleaseScope,
  env: ServingEnv,
  hosts: ReadonlyArray<string | null | undefined>,
): RefusalReason | null {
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
export function consumerBuildRefusal(scope: ReleaseScope, env: ServingEnv): string | null {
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
  }
}
