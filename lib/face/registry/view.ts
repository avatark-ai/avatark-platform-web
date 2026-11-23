// AVK-FACE-V2-C02-4: serialisable world view models + directory filtering (pure; shared by the server
// render and the client islands so results are identical with or without JavaScript).
import { WORLDS, type CatalogueWorld, type WorldCode } from './catalogue.ts'
import { resolveAvailability, type AvailabilityTone } from './availability.ts'
import { FEATURED_WORLDS, INTERESTS, INTEREST_TAGS, isInterestId, type InterestId } from '../content/discovery.ts'
import { worldSummary } from '../content/worldCopy.ts'

export interface WorldView {
  readonly code: WorldCode
  readonly slug: string
  readonly name: string
  readonly href: string
  /** Owner-approved summary, or null (name + status only). */
  readonly summary: string | null
  readonly availabilityLabel: string
  readonly availabilityTone: AvailabilityTone
  readonly launchable: boolean
  /** Approved public entry URL (exact allowlist); null unless launchable. */
  readonly enterHref: string | null
  readonly interests: readonly { id: InterestId; label: string }[]
  readonly featured: boolean
}

const INTEREST_LABEL = new Map(INTERESTS.map((i) => [i.id, i.label]))

export function toWorldView(w: CatalogueWorld): WorldView {
  const a = resolveAvailability(w)
  return {
    code: w.code,
    slug: w.slug,
    name: w.name,
    href: `/worlds/${w.slug}`,
    summary: worldSummary(w.code),
    availabilityLabel: a.label,
    availabilityTone: a.tone,
    launchable: a.launchable,
    enterHref: a.enterHref,
    interests: INTEREST_TAGS[w.code].map((id) => ({ id, label: INTEREST_LABEL.get(id) as string })),
    featured: FEATURED_WORLDS.includes(w.code),
  }
}

export const WORLD_VIEWS: readonly WorldView[] = WORLDS.map(toWorldView)

export function worldView(code: WorldCode): WorldView {
  return WORLD_VIEWS.find((v) => v.code === code) as WorldView
}

export type DirectoryTier = 'all' | 'featured'

export interface DirectoryQuery {
  readonly q: string
  readonly interest: InterestId | null
  readonly tier: DirectoryTier
}

export const MAX_QUERY_LENGTH = 64

/** Parse untrusted search params into a bounded query. Unknown values are dropped, never echoed raw. */
export function parseDirectoryQuery(raw: Record<string, string | string[] | undefined>): DirectoryQuery {
  const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : Array.isArray(v) ? v[0] ?? '' : '')
  const q = one(raw.q).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, MAX_QUERY_LENGTH)
  const interestRaw = one(raw.interest)
  const tierRaw = one(raw.tier)
  return {
    q,
    interest: isInterestId(interestRaw) ? interestRaw : null,
    tier: tierRaw === 'featured' ? 'featured' : 'all',
  }
}

const norm = (s: string) => s.toLocaleLowerCase('en').normalize('NFKD').replace(/[̀-ͯ]/g, '')

/** Matches name, code (W05 / w5), slug words, interest labels and approved summary. */
export function filterWorlds(views: readonly WorldView[], query: DirectoryQuery): WorldView[] {
  const terms = norm(query.q).split(/\s+/).filter(Boolean)
  return views.filter((v) => {
    if (query.tier === 'featured' && !v.featured) return false
    if (query.interest && !v.interests.some((i) => i.id === query.interest)) return false
    if (terms.length === 0) return true
    const codeNum = String(Number(v.code.slice(1)))
    const hay = norm([v.name, v.code, `w${codeNum}`, v.slug.replace(/-/g, ' '), v.summary ?? '', ...v.interests.map((i) => i.label)].join(' '))
    return terms.every((t) => hay.includes(t))
  })
}

export function directoryHref(query: Partial<DirectoryQuery>): string {
  const p = new URLSearchParams()
  if (query.q) p.set('q', query.q)
  if (query.interest) p.set('interest', query.interest)
  if (query.tier && query.tier !== 'all') p.set('tier', query.tier)
  const s = p.toString()
  return s ? `/worlds?${s}` : '/worlds'
}

export function resultCountText(shown: number, total: number): string {
  if (shown === 0) return 'No worlds match these filters.'
  return shown === total ? `Showing all ${total} Living Worlds` : `Showing ${shown} of ${total} Living Worlds`
}
