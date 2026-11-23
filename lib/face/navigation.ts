// AVK-FACE-V2-C02-3: Face V2 consumer navigation (pure; node --test safe).
//
// Exactly five primary destinations, in this order (G05 D-1, owner-approved C02 §7):
//   Worlds | Watch | Play | Discover | My Journey
// Account is deliberately NOT a primary destination: it links out to AvatarK Identity (C01-E §4).
// "About AvatarK" reuses the V1-I institutional navigation (labels from the sha-pinned V1 registers),
// so every protected V1 route stays reachable, unchanged, from the consumer experience.
import { primaryNavItems } from '../../components/foundation/institutionalNav.ts'

export type PrimaryNavId = 'worlds' | 'watch' | 'play' | 'discover' | 'journey'

export interface PrimaryNavItem {
  readonly id: PrimaryNavId
  readonly label: string
  readonly href: string
  /** Paths that mark this item as the current page. */
  readonly match: (pathname: string) => boolean
}

const under = (base: string) => (p: string) => p === base || p.startsWith(`${base}/`)

export const PRIMARY_NAV: readonly PrimaryNavItem[] = Object.freeze([
  { id: 'worlds', label: 'Worlds', href: '/worlds', match: (p: string) => under('/worlds')(p) || under('/go')(p) },
  { id: 'watch', label: 'Watch', href: '/watch', match: under('/watch') },
  { id: 'play', label: 'Play', href: '/play', match: under('/play') },
  { id: 'discover', label: 'Discover', href: '/discover', match: under('/discover') },
  { id: 'journey', label: 'My Journey', href: '/my-journey', match: under('/my-journey') },
])

export function currentNavId(pathname: string): PrimaryNavId | null {
  return PRIMARY_NAV.find((i) => i.match(pathname))?.id ?? null
}

/** The protected V1-I pages, linked from "About AvatarK" exactly as the institutional header links them. */
export function aboutNavItems(): { label: string; href: string }[] {
  return primaryNavItems()
}

/** True for every path rendered by the Face V2 consumer shell (used by the Echo shell to step aside). */
export function isFaceConsumerPath(pathname: string): boolean {
  return PRIMARY_NAV.some((i) => i.match(pathname)) || under('/auth/broker')(pathname)
}
