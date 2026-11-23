// AVK-FACE-V2-C02-8: social referral routing (C01-G §5, owner C02 §10). Pure; node --test safe.
//
//   /go/<world-slug>?src=<tiktok|youtube|instagram|share>&c=<campaign>
//
// * The world slug must be an exact catalogue slug (unknown -> 404; the proxy allowlist denies it first).
// * `src` is an allowlisted enum; anything else is dropped (shown as "a shared link").
// * `c` must match /^[a-z0-9-]{1,32}$/; anything else is dropped. Neither is stored or forwarded.
// * Every other parameter -- returnTo, next, redirect, url, identity or token keys -- is IGNORED: a referral
//   can never redirect, sign anybody in, or carry identity. Arrival never enters WorldK and never creates
//   an entry record; the visitor lands on an AvatarK page and can always return to discovery.
import { worldBySlug, type CatalogueWorld } from './registry/catalogue.ts'
import { THRESHOLD_WORLD_SLUGS } from './threshold.ts'

export const REFERRAL_SOURCES = Object.freeze({
  tiktok: 'a shared clip on TikTok',
  youtube: 'a video on YouTube',
  instagram: 'a post on Instagram',
  share: 'a shared link',
} as const)

export type ReferralSource = keyof typeof REFERRAL_SOURCES

export interface Referral {
  readonly world: CatalogueWorld
  readonly source: ReferralSource | null
  readonly sourceLabel: string
  readonly campaign: string | null
  /** Where this referral leads inside AvatarK (and where sign-in returns to). */
  readonly destination: string
}

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : Array.isArray(v) && v.length === 1 ? v[0] : undefined)

export function referralDestination(slug: string): string | null {
  const w = worldBySlug(slug)
  if (!w) return null
  return THRESHOLD_WORLD_SLUGS.includes(w.slug) ? `/worlds/${w.slug}/threshold` : `/worlds/${w.slug}`
}

export function parseReferral(slug: string, params: Record<string, string | string[] | undefined>): Referral | null {
  const world = worldBySlug(slug)
  if (!world) return null
  const rawSrc = one(params.src)
  const source = rawSrc && Object.prototype.hasOwnProperty.call(REFERRAL_SOURCES, rawSrc) ? (rawSrc as ReferralSource) : null
  const rawC = one(params.c)
  const campaign = rawC && /^[a-z0-9-]{1,32}$/.test(rawC) ? rawC : null
  return {
    world,
    source,
    sourceLabel: REFERRAL_SOURCES[source ?? 'share'],
    campaign,
    destination: referralDestination(world.slug)!,
  }
}
