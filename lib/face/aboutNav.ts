// AVK-FACE-V31-OWNER-REVIEW-01: About AvatarK navigation (server components only; pure, node --test safe).
import { primaryNavItems } from '../../components/foundation/institutionalNav.ts'

/**
 * OR03/OR04/OR07: "About AvatarK" in the unified architecture = the institutional pages that have no consumer
 * equivalent: Foundation, Canon, Founder (labels verbatim from the sha-pinned V1-I register, via
 * institutionalNav). The V1-I "Living Worlds" (/living-worlds) and "Ecosystem" (/ecosystem) entries are NOT
 * repeated here: their concepts have one authoritative destination in the primary navigation (/worlds,
 * /platforms). Their URLs stay reachable and render in the unified shell; retirement/redirect is an owner decision.
 */
export const ABOUT_HREFS: readonly string[] = Object.freeze(['/foundation', '/canon', '/founder'])
export function aboutNavItems(): { label: string; href: string }[] {
  return primaryNavItems().filter((i) => ABOUT_HREFS.includes(i.href))
}
