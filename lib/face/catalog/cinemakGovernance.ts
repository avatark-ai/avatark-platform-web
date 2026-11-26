// AVK H-FACE-2 (OD-R07B-05): governance for the CinemaK V3 catalogue as AvatarK Face consumes it.
//
// The vendored `cinemak-catalogue/1` export is METADATA ONLY. It never becomes a playable-content registry:
//   * the only outbound destinations AvatarK recognises are the seven exact URLs below, each tied to its
//     kind (CinemaK film detail vs StreamK listing) and to the record that exports it;
//   * StreamK playback and WorldK discovery destinations must stay null (no verified playback, no WorldK
//     relationship); artwork must stay null; CinemaK's rights acknowledgement grants AvatarK nothing;
//   * CinemaK's three development concepts are not film records and must never appear as one;
//   * a destination URL is never read as a release date or as playable availability.
//
// `governCinemakSnapshot` checks the WHOLE vendored document against the H-FACE-2 invariants (ten records,
// seven destinations, ...). It returns problems instead of throwing so the caller can fail closed.
// Record-level rules that apply to any CinemaK document live in watchSources.ts (cinemakRecord).
export type GovernedDestinationKind = 'cinemakDetail' | 'streamkListing'

export interface GovernedDestination {
  readonly kind: GovernedDestinationKind
  readonly ref: string
  readonly url: string
}

/** The seven destinations authorised by the CinemaK V3 catalogue (H-FACE-2 brief §5). Exact strings. */
export const CINEMAK_V3_GOVERNED_DESTINATIONS: readonly GovernedDestination[] = Object.freeze([
  { kind: 'cinemakDetail', ref: 'cinemak:film:cinemak-adhi-yogi-mahashivaratri', url: 'https://cinemak.ai/films/adhi-yogi-mahashivaratri' },
  { kind: 'cinemakDetail', ref: 'cinemak:film:broadcast-001', url: 'https://cinemak.ai/films/adhi-yogi-origin' },
  { kind: 'cinemakDetail', ref: 'cinemak:film:broadcast-002', url: 'https://cinemak.ai/films/adhi-yogi-remembrance' },
  { kind: 'cinemakDetail', ref: 'cinemak:film:cinemak-003', url: 'https://cinemak.ai/films/adhi-yogi-alignment' },
  { kind: 'streamkListing', ref: 'cinemak:film:broadcast-001', url: 'https://www.streamk.ai/watch/adhi-yogi-origin' },
  { kind: 'streamkListing', ref: 'cinemak:film:broadcast-002', url: 'https://www.streamk.ai/watch/adhi-yogi-remembrance' },
  { kind: 'streamkListing', ref: 'cinemak:film:cinemak-003', url: 'https://www.streamk.ai/watch/adhi-yogi-alignment' },
].map((d) => Object.freeze(d as GovernedDestination)))

/** Host and path shape per kind. A governed URL must satisfy its kind's rule as well as the exact list. */
export const GOVERNED_DESTINATION_HOSTS: Readonly<Record<GovernedDestinationKind, { host: string; path: RegExp }>> = Object.freeze({
  cinemakDetail: { host: 'cinemak.ai', path: /^\/films\/[a-z0-9]+(?:-[a-z0-9]+)*$/ },
  streamkListing: { host: 'www.streamk.ai', path: /^\/watch\/[a-z0-9]+(?:-[a-z0-9]+)*$/ },
})

/** CinemaK development concepts (content/development-slate.ts @ 07078aa): never film records in Face. */
export const CINEMAK_DEVELOPMENT_CONCEPTS = Object.freeze([
  { key: 'the-forest-calls', title: 'The Forest Calls' },
  { key: 'between-heartbeats', title: 'Between Heartbeats' },
  { key: 'the-guardians-memory', title: "The Guardian's Memory" },
])

export const CINEMAK_V3_EXPECTED = Object.freeze({ records: 10, listable: 4, destinations: 7 })

/**
 * The governed destination for (kind, ref, url), or null. Shape rules: https, exact host per kind, no
 * credentials, query or fragment, canonical string, and an exact entry for that record and kind.
 */
export function governedDestination(kind: GovernedDestinationKind, ref: unknown, url: unknown): string | null {
  if (typeof url !== 'string' || typeof ref !== 'string' || url.length > 2048) return null
  let u: URL
  try {
    u = new URL(url)
  } catch {
    return null
  }
  const rule = GOVERNED_DESTINATION_HOSTS[kind]
  if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash || u.port) return null
  if (u.hostname !== rule.host || !rule.path.test(u.pathname) || u.href !== url) return null
  return CINEMAK_V3_GOVERNED_DESTINATIONS.some((d) => d.kind === kind && d.ref === ref && d.url === url) ? url : null
}

type Doc = Record<string, unknown>
const isObj = (v: unknown): v is Doc => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Whole-document H-FACE-2 invariants for the vendored V3 snapshot. Empty array = governed. */
export function governCinemakSnapshot(doc: unknown): string[] {
  const p: string[] = []
  if (!isObj(doc) || doc.schema !== 'cinemak-catalogue/1' || !Array.isArray(doc.records)) return ['BAD_DOCUMENT']
  const recs = doc.records as unknown[]
  if (recs.length !== CINEMAK_V3_EXPECTED.records) p.push(`RECORD_COUNT ${recs.length}`)
  const refs = new Set<string>()
  const seen: GovernedDestination[] = []
  let listable = 0
  const conceptKeys = new Set(CINEMAK_DEVELOPMENT_CONCEPTS.map((c) => c.key))
  const norm = (t: string) => t.toLowerCase().replace(/[\u2018\u2019]/g, "'")
  const conceptTitles = new Set(CINEMAK_DEVELOPMENT_CONCEPTS.map((c) => norm(c.title)))
  recs.forEach((r, i) => {
    if (!isObj(r)) return void p.push(`#${i} NOT_OBJECT`)
    const ref = String(r.ref)
    if (refs.has(ref)) p.push(`${ref} DUPLICATE_REF`)
    refs.add(ref)
    const pub = isObj(r.publication) ? r.publication : {}
    if (pub.listable === true) listable++
    if (r.contentType === 'development_concept' || conceptKeys.has(String(r.contentId)) || [...conceptKeys].some((k) => ref.endsWith(`:${k}`))) p.push(`${ref} DEVELOPMENT_CONCEPT`)
    const title = isObj(r.title) ? norm(String(r.title.text)) : null
    if (title && conceptTitles.has(title)) p.push(`${ref} DEVELOPMENT_CONCEPT_TITLE`)
    if (r.artwork !== null) p.push(`${ref} ARTWORK`)
    const rights = isObj(r.rights) ? r.rights : null
    if (!rights || !Array.isArray(rights.exportClearedProperties) || rights.exportClearedProperties.length !== 0 || rights.clearanceRef !== null) p.push(`${ref} RIGHTS_EXPANSION`)
    const sk = isObj(r.streamk) ? r.streamk : null
    if (!sk || sk.playbackVerified !== false) p.push(`${ref} PLAYBACK_VERIFIED`)
    const d = isObj(r.destinations) ? r.destinations : null
    if (!d) return void p.push(`${ref} NO_DESTINATIONS`)
    for (const k of Object.keys(d)) if (!['cinemakDetail', 'streamkListing', 'streamkPlayback', 'worldkDiscovery'].includes(k)) p.push(`${ref} UNKNOWN_DESTINATION ${k}`)
    for (const k of ['streamkPlayback', 'worldkDiscovery'] as const) {
      const x = d[k]
      if (!isObj(x) || x.url !== null || !Array.isArray(x.blockedBy) || x.blockedBy.length === 0) p.push(`${ref} ${k.toUpperCase()}_NOT_BLOCKED`)
    }
    for (const k of ['cinemakDetail', 'streamkListing'] as const) {
      const x = d[k]
      if (!isObj(x) || !Array.isArray(x.blockedBy)) { p.push(`${ref} ${k} MALFORMED`); continue }
      if (x.url === null) { if (x.blockedBy.length === 0) p.push(`${ref} ${k} NULL_WITHOUT_REASON`); continue }
      if (x.blockedBy.length !== 0) p.push(`${ref} ${k} URL_WITH_BLOCK`)
      if (pub.listable !== true) p.push(`${ref} ${k} URL_ON_UNLISTABLE`)
      if (!governedDestination(k, ref, x.url)) p.push(`${ref} ${k} UNGOVERNED_URL`)
      else seen.push({ kind: k, ref, url: x.url as string })
      if (k === 'cinemakDetail' && x.path !== new URL(x.url as string).pathname) p.push(`${ref} cinemakDetail PATH_MISMATCH`)
      if (k === 'streamkListing' && (!sk || `/watch/${sk.programId}` !== new URL(x.url as string).pathname)) p.push(`${ref} streamkListing PROGRAM_MISMATCH`)
    }
  })
  if (listable !== CINEMAK_V3_EXPECTED.listable) p.push(`LISTABLE_COUNT ${listable}`)
  if (seen.length !== CINEMAK_V3_EXPECTED.destinations) p.push(`DESTINATION_COUNT ${seen.length}`)
  for (const g of CINEMAK_V3_GOVERNED_DESTINATIONS) if (!seen.some((s) => s.kind === g.kind && s.ref === g.ref && s.url === g.url)) p.push(`MISSING_DESTINATION ${g.url}`)
  return p
}
