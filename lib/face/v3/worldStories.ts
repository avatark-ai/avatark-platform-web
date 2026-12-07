// AVK-FACE-WORLD-STORIES-01 (FS04–FS07): world-aware Stories model for the 15 world detail pages.
//
// FC-W2 correction. The Stories tab used to end in an unscoped "Go to Watch" link to `/watch`, so every world
// (Living Forest included) appeared to hold the whole global catalogue, Adhi Yogi included. A world's Stories
// surface now shows ONLY what the WorldK projection binds to THAT world, and has no fallback:
//   - no catalogue-root link (`/watch`, `/play`, `/films`, ...), never a link to another world's content;
//   - empty or unavailable -> an honest world-specific statement, with no link at all (WorldK C-4 / R-F1..R-F3);
//   - a card's action exists only when worldNarratives.actionFor() honours it (allowlist EMPTY: never, today).
// Global Watch discovery stays a separate destination reached from the main navigation (FS05).
//
// No projection is wired in this build (WORLD_NARRATIVE_PROJECTION is null), so all 15 worlds render the empty
// state. Synthetic projections are refused here: this module never opts in to synthetic data (FS09).
//
// Pure module: node --test safe.
import { worldBySlug } from '../registry/catalogue.ts'
import { faceCopy } from '../content/faceCopy.ts'
import { resolveWorldNarratives, type NarrativeCardView, type WorldNarrativeView } from './worldNarratives.ts'

/** The WorldK-published projection Face serves. NONE: WorldK has published nothing (registry empty, intake capped
 *  at IN_REVIEW), and adopting a projection needs owner authority (OD-V31A-04). */
export const WORLD_NARRATIVE_PROJECTION: unknown = null

/** Catalogue roots a world-contextual surface must never link to (FC-W2 class). */
export const CATALOGUE_ROOTS: readonly string[] = Object.freeze(['/watch', '/play', '/films', '/stories', '/media', '/episodes', '/discover', '/'])

export interface StoryCardModel {
  readonly id: string
  readonly title: string
  readonly traditions: readonly string[]
  readonly role: 'PRIMARY' | 'SECONDARY'
  /** Chapter set shown in this world (SECONDARY, CHAPTERS scope); empty otherwise. */
  readonly chapters: readonly { readonly id: string; readonly title: string }[]
  /** Four independent dimensions (FS07), each with its own label; never merged into one status. */
  readonly dimensions: readonly { readonly key: 'editorial' | 'media' | 'runtime' | 'release'; readonly value: string; readonly label: string }[]
  readonly actionHref: string | null
}

export type WorldStoriesModel =
  | { readonly state: 'empty'; readonly world: string; readonly heading: string; readonly body: string; readonly links: readonly [] }
  | { readonly state: 'bound'; readonly world: string; readonly heading: string; readonly collectionTitle: string | null; readonly cards: readonly StoryCardModel[]; readonly links: readonly [] }

function card(c: NarrativeCardView): StoryCardModel {
  const L = faceCopy.storyDimension
  return {
    id: c.id,
    title: c.title,
    traditions: c.traditions,
    role: c.role,
    chapters: c.chapters,
    dimensions: [
      { key: 'editorial', value: c.states.editorial, label: L.editorial[c.states.editorial] },
      { key: 'media', value: c.states.media, label: L.media[c.states.media] },
      { key: 'runtime', value: c.states.runtime, label: L.runtime[c.states.runtime] },
      { key: 'release', value: c.states.release, label: L.release[c.states.release] },
    ],
    actionHref: c.actionHref,
  }
}

/** Stories model for one world. Unknown slugs throw: the page 404s before calling this. */
export function worldStoriesModel(slug: string, views: ReadonlyMap<string, WorldNarrativeView> = resolveWorldNarratives(WORLD_NARRATIVE_PROJECTION)): WorldStoriesModel {
  const world = worldBySlug(slug)
  if (!world) throw new Error(`unknown world: ${slug}`)
  const v = views.get(world.slug)
  if (!v || v.kind !== 'bound' || v.world !== world.slug || v.narratives.length === 0) {
    return { state: 'empty', world: world.slug, heading: 'Stories', body: faceCopy.storiesEmpty(world.name), links: [] }
  }
  const order = v.flagshipCollection?.narrativeIds ?? []
  const sorted = [...v.narratives].sort((a, b) => {
    const ia = order.indexOf(a.id), ib = order.indexOf(b.id)
    return (ia < 0 ? Infinity : ia) - (ib < 0 ? Infinity : ib)
  })
  return { state: 'bound', world: world.slug, heading: 'Stories', collectionTitle: v.flagshipCollection?.title ?? null, cards: sorted.map(card), links: [] }
}
