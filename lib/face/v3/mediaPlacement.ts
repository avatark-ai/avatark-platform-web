// AVK-FACE-V3-FINAL-02A H06/H22: responsive placement and crop guidance for the priority media surfaces.
//
// Placement only. Nothing here grants clearance: every surface renders through presentPlacement() (clearance.ts, H23),
// which layers channel/placement/version/digest checks over presentAsset() (assets.ts),
// so with no verified Face projection the answer is always the labelled placeholder. Requirement ids are the
// historical G05 ids (never renumbered); worlds are keyed by stable WorldK slug.
// Pure module: node --test safe.
import { ASSET_REQUIREMENTS } from './assets.ts'

export type Breakpoint = 'desktop' | 'tablet' | 'mobile'

export interface CropGuidance {
  /** Target aspect ratio (width / height) of the visible frame. */
  readonly aspect: string
  /** CSS object-position focal point for object-fit: cover. */
  readonly focal: string
  /** Minimum rendition width (CSS px × 2 for high-density screens). */
  readonly minRenditionWidth: number
}

export interface MediaPlacement {
  readonly placementId: string
  readonly requirementId: string
  readonly surface: string
  readonly route: string
  /** Text sits over this placement, so a scrim is mandatory and contrast is measured against it. */
  readonly textOverlay: boolean
  readonly crops: Readonly<Record<Breakpoint, CropGuidance>>
}

const crop = (aspect: string, focal: string, minRenditionWidth: number): CropGuidance => Object.freeze({ aspect, focal, minRenditionWidth })
// Historical G05 requirement ids, referenced directly (no slug literals here: the registry owns slugs, R-1).
const req = (id: string) => {
  if (!ASSET_REQUIREMENTS.some((r) => r.requirementId === id)) throw new Error(`unknown G05 requirement ${id}`)
  return id
}
const card = (focal = '50% 50%') => ({ desktop: crop('4 / 3', focal, 1280), tablet: crop('4 / 3', focal, 1024), mobile: crop('4 / 3', focal, 780) })

/** Directive priority order: Forest hero, Symphony, Vrindavan, Sea, Civilization, Engine, Water Across Civilizations. */
export const MEDIA_PLACEMENTS: readonly MediaPlacement[] = Object.freeze([
  { placementId: 'PL-HOME-HERO-W01', requirementId: req('AVK-FACE-REQ-W01'), surface: 'Homepage hero (full bleed)', route: '/', textOverlay: true,
    crops: { desktop: crop('21 / 9', '50% 60%', 2560), tablet: crop('4 / 3', '50% 60%', 1536), mobile: crop('3 / 4', '45% 60%', 780) } },
  { placementId: 'PL-HOME-SPOTLIGHT-W05', requirementId: req('AVK-FACE-REQ-W05'), surface: 'Homepage Living Symphony spotlight', route: '/', textOverlay: false, crops: card() },
  { placementId: 'PL-CARD-W02', requirementId: req('AVK-FACE-REQ-W02'), surface: 'Featured world card', route: '/', textOverlay: false, crops: card() },
  { placementId: 'PL-CARD-W03', requirementId: req('AVK-FACE-REQ-W03'), surface: 'Featured world card', route: '/', textOverlay: false, crops: card() },
  { placementId: 'PL-CARD-W11', requirementId: req('AVK-FACE-REQ-W11'), surface: 'Featured world card', route: '/', textOverlay: false, crops: card() },
  { placementId: 'PL-IDEAS-ENGINE-W13', requirementId: req('AVK-FACE-REQ-W13'), surface: 'Computational Laboratory / Living Engine', route: '/ideas', textOverlay: false, crops: card() },
  ...(['001', '002', '003'] as const).map((n) => ({
    placementId: `PL-ATLAS-WATER-${n}`, requirementId: req(`AVK-FACE-REQ-WATER-${n}`), surface: 'Scientific Atlas · Water Across Civilizations domain', route: '/ideas', textOverlay: false, crops: card(),
  })),
].map((p) => Object.freeze(p)))

export function placementFor(placementId: string): MediaPlacement | null {
  return MEDIA_PLACEMENTS.find((p) => p.placementId === placementId) ?? null
}
