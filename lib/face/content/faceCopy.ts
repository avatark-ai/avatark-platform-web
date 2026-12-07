// AVK-FACE-V2-C02: Face V2 copy register (DRAFT, pending owner copy review -- C02-I).
//
// Every factual or status statement Face V2 authors lives here, so the owner can review the complete set
// in one place. Rules applied (owner OD-05, C01-C X-9/X-10):
//   - no invented films, games, publications, premises, regions or availability;
//   - no internal process or vendor language (G05, Gemini, Claude, Central Command, "simulated", ...);
//   - protected V1-I copy is never restated here: it is referenced by id from lib/content/*.
import type { AvailabilityTone } from '../registry/availability.ts'

export const FACE_COPY_STATUS = 'DRAFT_PENDING_OWNER_COPY_REVIEW' as const

export const AVAILABILITY_EXPLANATION: Readonly<Record<AvailabilityTone, string>> = Object.freeze({
  open: 'Open to visitors now.',
  preview: 'Open as an early preview.',
  development: 'In private preview with the WorldK team. Not open to visitors yet.',
  planned: 'Planned. Not open to visitors yet.',
})

export const faceCopy = Object.freeze({
  pendingDescription: (name: string) =>
    `More about ${name} will appear here once it is approved for publication.`,
  placesEmpty: (name: string) =>
    `Places in ${name} will appear here when the world opens and its places are published.`,
  // AVK-FACE-WORLD-STORIES-01 (FC-W2, R-F3): the old line ("... will appear in Watch ...") implied the global
  // Watch listing held this world's stories.
  // AVK-FACE-WORLD-STORIES-PREVIEW-01 FP03: owner direction = world-specific wording that communicates development
  // and availability without promising a release date. Basis for "in development": WorldK's GS51 projection holds
  // IN_REVIEW narratives for every one of the 15 worlds (none published). No date, no "soon", no "will".
  storiesEmpty: (name: string) =>
    `Stories for ${name} are in development and not yet available.`,
  // AVK-FACE-WORLD-STORIES-01 (FS07): one label per independent dimension. Draft, pending owner copy review.
  // Not rendered in this build (no projection is wired).
  storyDimension: {
    editorial: { PUBLISHED: 'Published' },
    media: { NONE: 'No media yet', IN_PRODUCTION: 'Media in production', QUALIFIED: 'Media cleared' },
    runtime: { INACTIVE: 'Not running', ACTIVE: 'Running' },
    release: { NOT_RELEASED: 'Not released', RELEASED: 'Released' },
  } as const,
  memoriesUnavailable:
    'Saving memories from a world is not available yet. When it is, the memories you choose to keep will appear here and in My Journey.',
  // VP01-G: was `memoriesSignedOut` ('Sign in to keep your journey in one place.'), which repeated area A
  // word for word and is shown in area B (places), not C. Draft wording, pending owner copy review.
  placesNone: 'Places you visit in a Living World will appear here.',
  placesSignedOut: 'Places you visit in a Living World will appear here once you are signed in.',
  notOpenAction: 'Not open to visitors yet',
  watchEmpty:
    'No films or stories are published yet. When AvatarK publishes stories from the Living Worlds, you will be able to watch them here.',
  // C03-0 (Track G). DRAFT, pending owner copy review. States only what the governed catalogues say: the
  // titles are approved, none can be watched on AvatarK yet, and nothing is linked.
  watchListingIntro:
    'These titles are approved and being prepared. Nothing can be watched on AvatarK yet, so there are no play buttons or links.',
  watchStatus: { IN_DEVELOPMENT: 'In development', NOT_YET_WATCHABLE: 'Not available to watch yet', LISTED: 'Listed', WATCHABLE: 'Watch' } as const,
  playEmpty:
    'No playable experiences are open yet. When a Living World or game opens to visitors, you will find it here.',
  discoverIntro:
    'Find your way into AvatarK: explore worlds by interest, read the ideas behind them, and see what is being built.',
})
