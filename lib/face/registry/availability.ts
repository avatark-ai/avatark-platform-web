// AVK-FACE-V2-C02-2: honest consumer availability (C01-D §4, C01-G §4).
//
// A consumer label is computed from TWO independent inputs, never hard-coded per world:
//   1. WorldK's own `publication` (catalogue snapshot), and
//   2. whether an APPROVED PUBLIC destination exists for that world (the exact allowlist below).
// WorldK's PREVIEW for W01/W03 is preserved internally, but every WorldK Preview today sits behind Vercel
// SSO (no public WorldK origin; worldk.ai is 404), so a public visitor cannot reach it and the honest label
// is "In development" with no launch action.
import type { CatalogueWorld, WorldKPublication } from './catalogue.ts'

/**
 * Exact, code-constant allowlist of public WorldK destinations, keyed by world slug. An environment
 * variable can never widen it (same discipline as lib/release/productDestinations.ts). EMPTY in C02:
 * no public WorldK origin exists and none is authorised (C01-I DEP-W2). Adding an entry is an owner gate.
 */
export const WORLDK_PUBLIC_DESTINATIONS: Readonly<Record<string, { enter: string }>> = Object.freeze({})

export type AvailabilityTone = 'open' | 'preview' | 'development' | 'planned'

export interface ConsumerAvailability {
  /** Short consumer label shown on badges. */
  readonly label: string
  readonly tone: AvailabilityTone
  /** True only when a visitor can actually go somewhere right now. */
  readonly launchable: boolean
  /** Approved outbound entry URL; null unless launchable. */
  readonly enterHref: string | null
  /** WorldK's internal classification, kept for diagnostics and tests -- never rendered as a claim. */
  readonly worldkPublication: WorldKPublication
}

// AVK-FACE-V3-ENG-01: G05 CPY-BADGE-01 vocabulary replaces the V2 labels ("Open now" is retired). The TONE is
// still computed from WorldK publication + an approved public destination, so a label can never claim more
// than the visitor can do: 'development' (WorldK PREVIEW behind protection, no public destination) is
// "Protected Preview" with NO launch action. 'Illustrative Demonstration' is never a world label.
export const AVAILABILITY_LABELS: Readonly<Record<AvailabilityTone, string>> = Object.freeze({
  open: 'Public Discovery',
  preview: 'Protected Preview',
  development: 'Protected Preview',
  planned: 'Planned Content',
})

export function resolveAvailability(
  world: Pick<CatalogueWorld, 'slug' | 'publication'>,
  destinations: Readonly<Record<string, { enter: string }>> = WORLDK_PUBLIC_DESTINATIONS,
): ConsumerAvailability {
  const dest = Object.prototype.hasOwnProperty.call(destinations, world.slug) ? destinations[world.slug] : undefined
  const reachable = Boolean(dest && isSafeHttpsUrl(dest.enter))
  let tone: AvailabilityTone
  if (world.publication === 'AVAILABLE' && reachable) tone = 'open'
  else if (world.publication === 'PREVIEW' && reachable) tone = 'preview'
  else if (world.publication === 'AVAILABLE' || world.publication === 'PREVIEW') tone = 'development'
  else tone = 'planned'
  const launchable = tone === 'open' || tone === 'preview'
  return Object.freeze({
    label: AVAILABILITY_LABELS[tone],
    tone,
    launchable,
    enterHref: launchable && dest ? dest.enter : null,
    worldkPublication: world.publication,
  })
}

function isSafeHttpsUrl(href: string): boolean {
  try {
    const u = new URL(href)
    return u.protocol === 'https:' && !u.username && !u.password && !u.hash
  } catch {
    return false
  }
}
