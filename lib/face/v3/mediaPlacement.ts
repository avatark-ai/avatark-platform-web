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
// FINAL-02B J11: guidance corrected to the frames the build actually renders (measured at the reference viewports
// 390x844 / 768x1024 / 1440x900, evidence J11-placement-frames.json). FINAL-02A's 4:3 / 21:9 values described no
// rendered frame (deviation 18-40 %), so renditions manufactured to them would have been cropped unpredictably.
// Rule: minRenditionWidth >= 2 x the measured CSS width (high-density screens), never below 780.
const frame = (aspect: string, focal: string, minRenditionWidth: number) => crop(aspect, focal, minRenditionWidth)
/** World-art frames are 16:10 (.face-art). */
const card = (focal = '50% 50%') => ({ desktop: frame('16 / 10', focal, 1280), tablet: frame('16 / 10', focal, 1024), mobile: frame('16 / 10', focal, 780) })
/** Water domain placeholders are 16:9 (.face-v3-asset__art). */
const wide = (focal = '50% 50%') => ({ desktop: frame('16 / 9', focal, 1280), tablet: frame('16 / 9', focal, 1024), mobile: frame('16 / 9', focal, 780) })

/**
 * Priority order. OWNER-REVIEW-01 OR09 (owner approved 2026-12-07) supersedes the FINAL-02B directive featured set
 * (Vrindavan, Civilization): Forest hero, Symphony spotlight, Sea, Stillness, Engine, Water Across Civilizations.
 * Card placement ids use the historical G05 requirement code (Living Stillness = G05 W07), not the WorldK code.
 */
export const MEDIA_PLACEMENTS: readonly MediaPlacement[] = Object.freeze([
  { placementId: 'PL-HOME-HERO-W01', requirementId: req('AVK-FACE-REQ-W01'), surface: 'Homepage hero (full bleed)', route: '/', textOverlay: true,
    // Full bleed, object-fit: cover; the frame follows the viewport, so these are the reference-viewport aspects.
    crops: { desktop: crop('16 / 9', '50% 60%', 2880), tablet: crop('1 / 1', '50% 60%', 1536), mobile: crop('9 / 20', '45% 60%', 780) } },
  { placementId: 'PL-HOME-SPOTLIGHT-W05', requirementId: req('AVK-FACE-REQ-W05'), surface: 'Homepage Living Symphony spotlight', route: '/', textOverlay: false,
    // >= 900 px the art fills the column beside the copy (FINAL-02B J08), so its aspect follows the copy height.
    crops: { desktop: frame('11 / 10', '50% 50%', 1280), tablet: frame('16 / 10', '50% 50%', 1536), mobile: frame('16 / 10', '50% 50%', 780) } },
  { placementId: 'PL-CARD-W03', requirementId: req('AVK-FACE-REQ-W03'), surface: 'Featured world card', route: '/', textOverlay: false, crops: card() },
  { placementId: 'PL-CARD-W07', requirementId: req('AVK-FACE-REQ-W07'), surface: 'Featured world card', route: '/', textOverlay: false, crops: card() },
  { placementId: 'PL-IDEAS-ENGINE-W13', requirementId: req('AVK-FACE-REQ-W13'), surface: 'Computational Laboratory / Living Engine', route: '/ideas', textOverlay: false,
    crops: { desktop: frame('16 / 10', '50% 50%', 1280), tablet: frame('16 / 10', '50% 50%', 1536), mobile: frame('16 / 10', '50% 50%', 780) } },
  ...(['001', '002', '003'] as const).map((n) => ({
    placementId: `PL-ATLAS-WATER-${n}`, requirementId: req(`AVK-FACE-REQ-WATER-${n}`), surface: 'Scientific Atlas · Water Across Civilizations domain', route: '/ideas', textOverlay: false, crops: wide(),
  })),
].map((p) => Object.freeze(p)))

export function placementFor(placementId: string): MediaPlacement | null {
  return MEDIA_PLACEMENTS.find((p) => p.placementId === placementId) ?? null
}
