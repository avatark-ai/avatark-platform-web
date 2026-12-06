// AVK-FACE-V2-C02-3 / AVK-FACE-V3-ENG-01: consumer navigation (pure; node --test safe).
//
// Face V3 (G05 §1.2 item 2, frozen): exactly five primary destinations, in this order:
//   Discover | Living Worlds | Ideas & Research | Ecosystem | My Journey
// Watch and Play are no longer primary: they stay as contextual pathways (routes unchanged, linked from
// Discover, the home page and World Detail). Account is deliberately NOT a primary destination: it links out
// to AvatarK Identity (C01-E §4). "About AvatarK" reuses the V1-I institutional navigation (labels from the
// sha-pinned V1 registers), so every protected V1 route stays reachable, unchanged.
// `/ecosystem` is a protected V1-I page (byte-identical parity), so the consumer Ecosystem destination is
// `/platforms` and links onward to it (owner decision V3-OD-03).
import { primaryNavItems } from '../../components/foundation/institutionalNav.ts'

export type PrimaryNavId = 'discover' | 'worlds' | 'ideas' | 'ecosystem' | 'journey'

export interface PrimaryNavItem {
  readonly id: PrimaryNavId
  readonly label: string
  /** FINAL-02A H07: concise mobile bottom-bar label; always a word of `label`, so the accessible name (the full
   *  label) contains the visible text (WCAG 2.5.3 Label in Name). */
  readonly shortLabel: string
  readonly href: string
  /** Paths that mark this item as the current page. */
  readonly match: (pathname: string) => boolean
}

const under = (base: string) => (p: string) => p === base || p.startsWith(`${base}/`)

export const PRIMARY_NAV: readonly PrimaryNavItem[] = Object.freeze([
  { id: 'discover', label: 'Discover', shortLabel: 'Discover', href: '/', match: (p: string) => p === '/' || under('/discover')(p) },
  { id: 'worlds', label: 'Living Worlds', shortLabel: 'Worlds', href: '/worlds', match: (p: string) => under('/worlds')(p) || under('/go')(p) },
  { id: 'ideas', label: 'Ideas & Research', shortLabel: 'Research', href: '/ideas', match: under('/ideas') },
  { id: 'ecosystem', label: 'Ecosystem', shortLabel: 'Ecosystem', href: '/platforms', match: under('/platforms') },
  { id: 'journey', label: 'My Journey', shortLabel: 'Journey', href: '/my-journey', match: under('/my-journey') },
])

/** Contextual pathways (G05: retained, not primary). */
export const CONTEXTUAL_PATHWAYS: readonly { readonly label: string; readonly href: string }[] = Object.freeze([
  { label: 'Watch', href: '/watch' },
  { label: 'Play', href: '/play' },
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
  // `/` is excluded: in every scope but consumer it is the V1-I home, and the consumer home renders its own shell.
  if (pathname === '/') return false
  return (
    PRIMARY_NAV.some((i) => i.match(pathname)) ||
    CONTEXTUAL_PATHWAYS.some((c) => under(c.href)(pathname)) ||
    under('/auth/broker')(pathname) ||
    // AVK-FACE-V3-PRD-READY-02 (R4 finding): the /entry holding page is a Face consumer page. Without this the root
    // EchoShell wrapped it in the legacy Echo header (links to /today, /auth/sign-in, /start, ...).
    pathname === '/entry'
  )
}
