// AVK-FACE-V2-VP01-G/H: Face-side adapters for the governed Watch catalogues. PREPARATION ONLY.
//
// Nothing imports this module from a page or component, and no catalogue snapshot is vendored: VP01 is not
// authorised to import StreamK or CinemaK data (VP01 brief §13/§14). The Watch page keeps its honest empty
// state. These are pure, fail-closed functions plus tests, ready for an authorised import phase.
//
// Sources (owned elsewhere, read here only as untrusted JSON):
//   streamk-watch-catalogue.v1   StreamK (REVIVE-02, integrated 6b07e14)  -- program ids, governance dimensions
//   cinemak-catalogue/1          CinemaK (REVIVE-03, in progress)         -- film refs, listability, retirements
//
// Rules (fail closed everywhere):
//   * A snapshot is accepted only if its bytes match an AvatarK-recorded pin (sha256 + source commit + schema).
//   * Unknown keys, unknown enum values, malformed ids or missing approved titles reject the RECORD.
//   * StreamK program ids and CinemaK refs are kept in separate fields and never compared with each other;
//     the only join is CinemaK `streamk.programId` == StreamK `programId`, and only when CinemaK marks the
//     relationship verified. CinemaK `contentId` is never used as a key (it is not globally unique, K-1).
//   * Retired CinemaK content (by CK-ED decision id) is omitted.
//   * A destination is linked only if it is an exact entry in the AvatarK-owned allowlist below (EMPTY).
//     Vercel / SSO-protected Preview hosts are rejected even if a source exports them.
//   * Artwork is shown only with an AvatarK rights scope AND an allowlisted asset origin (EMPTY).
//   * No playable state without every governance dimension AND an allowlisted destination.
import { createHash } from 'node:crypto'

export const STREAMK_WATCH_SCHEMA = 'streamk-watch-catalogue.v1' as const
export const CINEMAK_CATALOGUE_SCHEMA = 'cinemak-catalogue/1' as const

/** AvatarK-owned allowlist of public Watch destinations: exact URL -> true. EMPTY until owner-approved. */
export const FACE_WATCH_PUBLIC_DESTINATIONS: Readonly<Record<string, true>> = Object.freeze({})
/** AvatarK-owned allowlist of artwork origins. EMPTY: no artwork is cleared for Face (C01-D §5). */
export const FACE_ARTWORK_ORIGINS: readonly string[] = Object.freeze([])
/** Rights property a CinemaK record must list in `rights.exportClearedProperties` before Face shows its art. */
export const AVATARK_RIGHTS_SCOPE = 'avatark' as const

export interface SourcePin {
  readonly schema: typeof STREAMK_WATCH_SCHEMA | typeof CINEMAK_CATALOGUE_SCHEMA
  readonly repository: 'avatark-ai/streamk-web' | 'avatark-ai/cinemak-web'
  /** provenance.sourceCommit recorded in the export (40 hex). */
  readonly sourceCommit: string
  /** sha256 of the exact snapshot bytes AvatarK reviewed. */
  readonly fileSha256: string
}

export type Verified<T> = { ok: true; doc: T } | { ok: false; reason: string }

const sha256 = (b: string | Uint8Array) => createHash('sha256').update(b).digest('hex')
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const HEX40 = /^[0-9a-f]{40}$/
const HEX64 = /^[0-9a-f]{64}$/
const CK_ED = /^CK-ED-\d{3}$/

/** Verifies snapshot bytes against an AvatarK pin before anything is parsed into Face. */
export function verifyPinnedSnapshot(bytes: string | Uint8Array, pin: SourcePin): Verified<Record<string, unknown>> {
  if (!HEX64.test(pin.fileSha256) || !HEX40.test(pin.sourceCommit)) return { ok: false, reason: 'PIN_MALFORMED' }
  if (sha256(bytes) !== pin.fileSha256) return { ok: false, reason: 'SHA256_MISMATCH' }
  let doc: unknown
  try {
    doc = JSON.parse(typeof bytes === 'string' ? bytes : Buffer.from(bytes).toString('utf8'))
  } catch {
    return { ok: false, reason: 'NOT_JSON' }
  }
  if (!isObj(doc)) return { ok: false, reason: 'NOT_OBJECT' }
  if (doc.schema !== pin.schema) return { ok: false, reason: 'SCHEMA_MISMATCH' }
  const prov = doc.provenance
  if (!isObj(prov) || prov.repository !== pin.repository || prov.sourceCommit !== pin.sourceCommit) return { ok: false, reason: 'PROVENANCE_MISMATCH' }
  return { ok: true, doc }
}

/** A link is usable only if it is an exact allowlist entry, https, credential-free and not a Preview host. */
export function allowedDestination(url: unknown, allowlist: Readonly<Record<string, true>> = FACE_WATCH_PUBLIC_DESTINATIONS): string | null {
  if (typeof url !== 'string' || url.length > 2048) return null
  let u: URL
  try {
    u = new URL(url)
  } catch {
    return null
  }
  if (u.protocol !== 'https:' || u.username || u.password || u.hash) return null
  const host = u.hostname.toLowerCase()
  if (host.endsWith('.vercel.app') || host === 'vercel.app' || host.endsWith('.vercel.com') || host === 'vercel.com') return null
  if (u.href !== url) return null // no normalisation tricks: the exported string must already be canonical
  return Object.prototype.hasOwnProperty.call(allowlist, url) ? url : null
}

export function allowedArtwork(url: unknown, rightsScopes: readonly string[], origins: readonly string[] = FACE_ARTWORK_ORIGINS): string | null {
  if (!rightsScopes.includes(AVATARK_RIGHTS_SCOPE) || typeof url !== 'string') return null
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && origins.includes(u.origin) ? url : null
  } catch {
    return null
  }
}

/** What Face may render for one Watch item. Presentation only; the owning product re-checks at click time. */
export type FaceWatchState = 'IN_DEVELOPMENT' | 'LISTED' | 'WATCHABLE'

export interface FaceWatchItem {
  readonly source: 'streamk' | 'cinemak'
  /** StreamK program id (StreamK's public slug), or null. Never a CinemaK id. */
  readonly streamkProgramId: string | null
  /** CinemaK global ref `cinemak:film:<contentId>`, or null. Never a StreamK id. */
  readonly cinemakRef: string | null
  readonly title: string
  readonly approvedLine: string | null
  readonly canonicalSet: 'A' | 'B' | 'C' | 'D' | null
  /** Only a verified StudioK world id from the source; Face never infers it. */
  readonly relatedWorldId: string | null
  readonly state: FaceWatchState
  /** Allowlisted destination, or null (the CTA is then unavailable). */
  readonly destination: string | null
  readonly artworkUrl: string | null
}

export interface Adapted {
  readonly items: readonly FaceWatchItem[]
  readonly rejected: readonly { readonly index: number; readonly reason: string }[]
}

// ---------------------------------------------------------------- StreamK

const SK_KEYS = ['programId', 'title', 'approvedLine', 'contentType', 'series', 'channelId', 'canonicalSet', 'relatedWorldId', 'filmId',
  'production', 'editorial', 'publication', 'certification', 'rights', 'media', 'entitlement', 'artwork', 'destinations'].sort().join()
const SK_ENUM = {
  contentType: ['film', 'episode'],
  production: ['in_development', 'complete'],
  editorial: ['approved'],
  publication: ['eligible', 'ineligible', 'superseded', 'not_evaluated'],
  certification: ['verified', 'refused', 'not_evaluated'],
  rights: ['cleared', 'restricted', 'not_cleared', 'unknown'],
  media: ['ready', 'pending', 'none'],
  entitlement: ['public', 'signed_in', 'entitled', 'undecided'],
} as const
const SETS = ['A', 'B', 'C', 'D'] as const

function streamkEntry(e: unknown, allowlist: Readonly<Record<string, true>>): FaceWatchItem | string {
  if (!isObj(e)) return 'NOT_OBJECT'
  if (Object.keys(e).sort().join() !== SK_KEYS) return 'UNKNOWN_OR_MISSING_KEYS'
  if (typeof e.programId !== 'string' || !SLUG.test(e.programId) || e.programId.length > 120) return 'BAD_PROGRAM_ID'
  if (typeof e.title !== 'string' || !e.title.trim() || e.title.length > 200) return 'NO_APPROVED_TITLE'
  if (e.approvedLine !== null && (typeof e.approvedLine !== 'string' || e.approvedLine.length > 400)) return 'BAD_LINE'
  if (!(SK_ENUM.contentType as readonly unknown[]).includes(e.contentType)) return 'BAD_CONTENT_TYPE'
  const dim = (k: 'production' | 'editorial' | 'publication' | 'certification' | 'rights' | 'media') => {
    const v = e[k]
    return isObj(v) && (SK_ENUM[k] as readonly unknown[]).includes(v.state) ? (v.state as string) : null
  }
  const production = dim('production'), editorial = dim('editorial'), publication = dim('publication')
  const certification = dim('certification'), rights = dim('rights'), media = dim('media')
  if (!production || !editorial || !publication || !certification || !rights || !media) return 'BAD_GOVERNANCE_STATE'
  const ent = isObj(e.entitlement) && (SK_ENUM.entitlement as readonly unknown[]).includes(e.entitlement.model) ? e.entitlement.model : null
  if (!ent) return 'BAD_ENTITLEMENT'
  if (editorial !== 'approved' || !isObj(e.editorial) || typeof e.editorial.decisionRef !== 'string' || !CK_ED.test(e.editorial.decisionRef)) return 'NOT_EDITORIALLY_APPROVED'
  if (e.canonicalSet !== null && !(SETS as readonly unknown[]).includes(e.canonicalSet)) return 'BAD_CANONICAL_SET'
  if (e.relatedWorldId !== null && (typeof e.relatedWorldId !== 'string' || !SLUG.test(e.relatedWorldId))) return 'BAD_WORLD_ID'
  if (!isObj(e.destinations)) return 'BAD_DESTINATIONS'

  const destination = allowedDestination(e.destinations.streamk, allowlist)
  const playable = production === 'complete' && publication === 'eligible' && certification === 'verified' && rights === 'cleared' && media === 'ready' && ent !== 'undecided'
  return {
    source: 'streamk',
    streamkProgramId: e.programId,
    cinemakRef: null,
    title: e.title,
    approvedLine: (e.approvedLine as string | null) ?? null,
    canonicalSet: (e.canonicalSet as FaceWatchItem['canonicalSet']) ?? null,
    relatedWorldId: (e.relatedWorldId as string | null) ?? null,
    state: !destination ? 'IN_DEVELOPMENT' : playable ? 'WATCHABLE' : 'LISTED',
    destination,
    artworkUrl: null, // streamk-watch-catalogue.v1 carries no rights scope for AvatarK; never shown from this source
  }
}

export function adaptStreamkWatch(doc: Record<string, unknown>, allowlist = FACE_WATCH_PUBLIC_DESTINATIONS): Adapted {
  if (doc.schema !== STREAMK_WATCH_SCHEMA || !Array.isArray(doc.entries)) return { items: [], rejected: [{ index: -1, reason: 'BAD_DOCUMENT' }] }
  const items: FaceWatchItem[] = []
  const rejected: { index: number; reason: string }[] = []
  const seen = new Set<string>()
  doc.entries.forEach((e, index) => {
    const r = streamkEntry(e, allowlist)
    if (typeof r === 'string') return void rejected.push({ index, reason: r })
    if (seen.has(r.streamkProgramId!)) return void rejected.push({ index, reason: 'DUPLICATE_PROGRAM_ID' })
    seen.add(r.streamkProgramId!)
    items.push(r)
  })
  return { items, rejected }
}

// ---------------------------------------------------------------- CinemaK

/** CinemaK's canonical JSON (sorted keys, no whitespace) -- recomputes `recordsSha256`. */
export function canonicalJson(v: unknown): string {
  if (Array.isArray(v)) return '[' + v.map(canonicalJson).join(',') + ']'
  if (v && typeof v === 'object') {
    return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canonicalJson((v as Record<string, unknown>)[k])).join(',') + '}'
  }
  return JSON.stringify(v)
}

const CK_TYPES = ['moment', 'episode', 'film', 'proposed_slot']

function cinemakRecord(r: unknown, retired: ReadonlySet<string>, allowlist: Readonly<Record<string, true>>): FaceWatchItem | string | null {
  if (!isObj(r)) return 'NOT_OBJECT'
  if (r.idNamespace !== 'cinemak' || typeof r.contentId !== 'string' || !SLUG.test(r.contentId)) return 'BAD_ID'
  if (r.ref !== `cinemak:film:${r.contentId}`) return 'BAD_REF'
  if (!CK_TYPES.includes(r.contentType as string)) return 'BAD_CONTENT_TYPE'
  const pub = r.publication
  if (!isObj(pub) || typeof pub.listable !== 'boolean' || !Array.isArray(pub.editorialRefs)) return 'BAD_PUBLICATION'
  const title = r.title
  const refs = [...(pub.editorialRefs as unknown[]), ...(isObj(title) ? [title.editorialRef] : [])]
  if (refs.some((x) => typeof x !== 'string' || !CK_ED.test(x))) return 'BAD_EDITORIAL_REF'
  if (refs.some((x) => retired.has(x as string))) return null // retired: omitted, not an error
  if (!pub.listable) return null // not listable: omitted
  if (!isObj(title) || typeof title.text !== 'string' || !title.text.trim() || title.text.length > 200) return 'NO_APPROVED_TITLE'
  const set = r.canonicalSet
  if (set !== null && !(isObj(set) && (SETS as readonly unknown[]).includes(set.key))) return 'BAD_CANONICAL_SET'
  const world = r.world
  if (world !== null && !(isObj(world) && typeof world.worldId === 'string' && SLUG.test(world.worldId))) return 'BAD_WORLD'
  const rights = r.rights
  if (!isObj(rights) || !Array.isArray(rights.exportClearedProperties)) return 'BAD_RIGHTS'
  const sk = r.streamk
  if (!isObj(sk) || !(sk.programId === null || (typeof sk.programId === 'string' && SLUG.test(sk.programId)))) return 'BAD_STREAMK_LINK'
  const d = r.destinations
  if (!isObj(d) || !isObj(d.cinemakDetail)) return 'BAD_DESTINATIONS'
  // CinemaK states the gate when url is null; a url WITH a blocking gate is contradictory -> fail closed.
  const detail = d.cinemakDetail
  if (detail.url !== null && (!Array.isArray(detail.blockedBy) || detail.blockedBy.length > 0)) return 'CONTRADICTORY_DESTINATION'
  const destination = allowedDestination(detail.url, allowlist)
  const art = r.artwork
  return {
    source: 'cinemak',
    streamkProgramId: sk.relationshipStatus === 'verified' ? (sk.programId as string | null) : null,
    cinemakRef: r.ref,
    title: title.text,
    approvedLine: null,
    canonicalSet: set === null ? null : ((set as Record<string, unknown>).key as FaceWatchItem['canonicalSet']),
    relatedWorldId: world === null ? null : (world as Record<string, unknown>).worldId as string,
    // CinemaK listability alone never makes an item watchable from Face; playback is StreamK's (join below).
    state: destination ? 'LISTED' : 'IN_DEVELOPMENT',
    destination,
    artworkUrl: isObj(art) ? allowedArtwork(art.path, rights.exportClearedProperties as string[]) : null,
  }
}

export function adaptCinemakCatalogue(doc: Record<string, unknown>, allowlist = FACE_WATCH_PUBLIC_DESTINATIONS): Adapted {
  const bad = (reason: string): Adapted => ({ items: [], rejected: [{ index: -1, reason }] })
  if (doc.schema !== CINEMAK_CATALOGUE_SCHEMA || !Array.isArray(doc.records)) return bad('BAD_DOCUMENT')
  if (!isObj(doc.authority) || doc.authority.source !== 'cinemak') return bad('BAD_AUTHORITY')
  if (typeof doc.recordsSha256 !== 'string' || sha256(canonicalJson(doc.records)) !== doc.recordsSha256) return bad('RECORDS_SHA256_MISMATCH')
  if (!Array.isArray(doc.retirements) || doc.retirements.some((x) => !isObj(x) || typeof x.decisionRef !== 'string' || !CK_ED.test(x.decisionRef))) return bad('BAD_RETIREMENTS')
  const retired = new Set((doc.retirements as { decisionRef: string }[]).map((x) => x.decisionRef))
  const items: FaceWatchItem[] = []
  const rejected: { index: number; reason: string }[] = []
  const seen = new Set<string>()
  doc.records.forEach((rec, index) => {
    const r = cinemakRecord(rec, retired, allowlist)
    if (r === null) return
    if (typeof r === 'string') return void rejected.push({ index, reason: r })
    if (seen.has(r.cinemakRef!)) return void rejected.push({ index, reason: 'DUPLICATE_REF' })
    seen.add(r.cinemakRef!)
    items.push(r)
  })
  return { items, rejected }
}

/**
 * Joins the two adapted lists. A CinemaK item and a StreamK item are the same work only when CinemaK has a
 * VERIFIED relationship to that StreamK program id. The StreamK item (playback owner) wins; the CinemaK ref is
 * attached. Unjoined items from both sources are kept separately.
 */
export function joinWatchItems(streamk: readonly FaceWatchItem[], cinemak: readonly FaceWatchItem[]): FaceWatchItem[] {
  const byProgram = new Map(cinemak.filter((c) => c.streamkProgramId).map((c) => [c.streamkProgramId!, c]))
  const used = new Set<string>()
  const out: FaceWatchItem[] = streamk.map((s) => {
    const c = s.streamkProgramId ? byProgram.get(s.streamkProgramId) : undefined
    if (!c) return s
    used.add(c.cinemakRef!)
    return { ...s, cinemakRef: c.cinemakRef }
  })
  for (const c of cinemak) if (!used.has(c.cinemakRef!)) out.push(c)
  return out
}
