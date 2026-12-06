// AVK-FACE-V2-C02-1: the Face V2 consumer route inventory (served ONLY in the 'consumer-v2' scope).
//
// Pure module (no next/* imports): loaded by lib/release/scope.ts inside proxy.ts and by node --test.
// Each Face V2 phase (C02-2..C02-8) adds its route patterns and their exact concrete URLs here together
// with the page that serves them; scripts/check-route-inventory.ts refuses a build that has one without
// the other. Dynamic segments are expanded to an exact, closed URL list (never a prefix), so an unknown
// world slug is denied by the proxy before any render.
import { WORLD_SLUGS } from '../face/registry/catalogue.ts'
import { THRESHOLD_WORLD_SLUGS } from '../face/threshold.ts'

/** Route patterns as they appear in app/ (route groups stripped). */
export const CONSUMER_ROUTES: readonly string[] = Object.freeze([
  // C02-4: directory + World Detail
  '/worlds',
  '/worlds/[slug]',
  // C02-5: threshold, Watch, Play, Discover (consumer home is `/`, an ALLOW route that branches on scope)
  '/worlds/[slug]/threshold',
  '/watch',
  '/play',
  '/discover',
  // C02-6: AvatarK Identity broker relying-party handlers (GET only; boundary closed in C02)
  '/auth/broker/start',
  '/auth/broker/callback',
  // C02-7: My Journey (Living Passport)
  '/my-journey',
  // C02-8: social referral entry
  '/go/[slug]',
  // AVK-FACE-V3-ENG-01: Face V3 primary destinations Ideas & Research and Ecosystem
  '/ideas',
  '/platforms',
  // AVK-FACE-V3-PRD-READY-02 PR39: holding representation for legacy printed-code links (/enter/<token>)
  '/entry',
])

/** Every exact consumer URL the proxy may allow in consumer-v2 scope. */
export const CONSUMER_URLS: readonly string[] = Object.freeze([
  '/worlds',
  ...WORLD_SLUGS.map((s) => `/worlds/${s}`),
  ...THRESHOLD_WORLD_SLUGS.map((s) => `/worlds/${s}/threshold`),
  '/watch',
  '/play',
  '/discover',
  '/auth/broker/start',
  '/auth/broker/callback',
  '/my-journey',
  ...WORLD_SLUGS.map((s) => `/go/${s}`),
  '/ideas',
  '/platforms',
  '/entry',
])

/**
 * AVK-FACE-V3-PRD-READY-02: consumer URLs that the public-discovery scope must NOT serve. The Identity broker
 * relying-party handlers stay protected-preview-only (sign-in is not part of R1).
 */
export const PUBLIC_DISCOVERY_EXCLUDED_URLS: readonly string[] = Object.freeze(['/auth/broker/start', '/auth/broker/callback'])

/** Every exact consumer URL the proxy may allow in public-discovery scope (the discovery subset). */
export const PUBLIC_DISCOVERY_URLS: readonly string[] = Object.freeze(CONSUMER_URLS.filter((u) => !PUBLIC_DISCOVERY_EXCLUDED_URLS.includes(u)))

const CONSUMER_URL_SET = new Set<string>(CONSUMER_URLS)

/** AVK-FACE-V2-C02-9: paths that receive the enforced consumer CSP in consumer-v2 scope (`/` is the consumer home there). */
export function isConsumerCspPath(pathname: string): boolean {
  return pathname === '/' || CONSUMER_URL_SET.has(pathname)
}
