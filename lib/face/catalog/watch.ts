// AVK-FACE-V2-C03-0 (Track F): unified Watch discovery over the two governed catalogues.
//
// CinemaK owns film identities and editorial records (`cinemak:film:<id>`); StreamK owns program identities
// and viewing availability (`programId`). Face invents no canonical id: a card is keyed by its source id.
//
// One card per work. A StreamK program and a CinemaK film are the SAME work only when ALL of these hold:
//   1. StreamK's binding was made against the exact CinemaK snapshot Face vendored (the StreamK export's
//      provenance lists the vendored CinemaK file with the same sha256);
//   2. StreamK's `filmId` names the CinemaK `ref` (StreamK side), AND
//      CinemaK's `streamk.programId` names the StreamK program (CinemaK side) -- both directions agree;
//   3. the CK-ED decision approving the title is the same on both sides;
//   4. the Canonical Set (A-D) is the same on both sides;
//   5. the approved title is the same on both sides.
// Titles are never used to FIND a match (rule 5 only confirms a match found by ids).
// Any partial or contradictory relationship is a conflict: every record involved is withheld (fail closed),
// so a disagreement can never produce two cards for one episode. Conflicts are reported, never guessed.
//
// Availability: StreamK decides viewing state for a matched pair; nothing is watchable without an
// AvatarK-allowlisted destination (both allowlists are EMPTY in C03-0).
//
// H-FACE-2 binding carry-forward (rule 1, narrowed). StreamK's export may have been bound against an EARLIER
// CinemaK snapshot than the one Face vendors (StreamK d9a5c8c bound CinemaK 0c2eb8d; Face now vendors the
// CinemaK V3 Production catalogue). That binding still counts only when ALL of these hold:
//   a. Face vendors that earlier snapshot byte-for-byte as the `bindingReference` (sha pinned by tests), its
//      recordsSha256 recomputes, and StreamK's provenance names exactly that sha256;
//   b. for the paired film, every identity field StreamK's binding depends on (bindingIdentity) is identical
//      in the earlier snapshot and in the current one.
// Otherwise the pair is a conflict (BINDING_SNAPSHOT_MISMATCH / BINDING_IDENTITY_CHANGED) and withheld.
// Status fields (availability, destinations, relationship evidence) are always read from the CURRENT snapshot.
import { createHash } from 'node:crypto'
import { FACE_CATALOG_REFERENCE_LINKS, adaptCinemakCatalogue, adaptStreamkWatch, canonicalJson, type FaceWatchItem } from './watchSources.ts'
import { canonSetLabel, type CanonSetKey } from './canonSets.ts'

export type WatchCardStatus = 'IN_DEVELOPMENT' | 'NOT_YET_WATCHABLE' | 'LISTED' | 'WATCHABLE'

export interface WatchCard {
  /** Source-scoped key: `streamk:<programId>` for StreamK-owned cards, the CinemaK ref otherwise. */
  readonly key: string
  readonly title: string
  readonly approvedLine: string | null
  readonly setKey: CanonSetKey | null
  readonly setLabel: string | null
  readonly seriesTitle: string | null
  readonly episode: number | null
  readonly status: WatchCardStatus
  /** Allowlisted destination or null (no CTA). */
  readonly destination: string | null
  readonly streamkProgramId: string | null
  readonly cinemakRef: string | null
  /** H-FACE-2: CinemaK reference links, kept apart by kind. Each is a governed destination AND an exact
   *  FACE_CATALOG_REFERENCE_LINKS entry (EMPTY in this build), else null. Never playback, never a CTA. */
  readonly links: { readonly cinemakDetail: string | null; readonly streamkListing: string | null }
}

export type ConflictReason =
  | 'BINDING_SNAPSHOT_MISMATCH' | 'BINDING_IDENTITY_CHANGED' | 'FILM_NOT_IN_CINEMAK' | 'BACK_REFERENCE_MISMATCH' | 'EDITORIAL_REF_MISMATCH'
  | 'CANONICAL_SET_MISMATCH' | 'TITLE_MISMATCH' | 'DUPLICATE_CLAIM' | 'PROGRAM_NOT_IN_STREAMK'

export interface WatchReconciliation {
  readonly cards: readonly WatchCard[]
  readonly matched: readonly { readonly streamkProgramId: string; readonly cinemakRef: string }[]
  readonly conflicts: readonly { readonly reason: ConflictReason; readonly streamkProgramId: string | null; readonly cinemakRef: string | null }[]
  readonly rejected: { readonly streamk: number; readonly cinemak: number }
}

/** Where StreamK vendors the CinemaK contract it binds against (SK-R04A-G). */
export const STREAMK_CINEMAK_BINDING_PATH = 'vendor/cinemak/cinemak-catalogue-1/cinemak-catalogue.json'

/**
 * True when the StreamK export declares it was generated against exactly the CinemaK snapshot Face vendored.
 * `cinemakSha256` is the sha256 of the vendored CinemaK bytes, recorded in vendor/PROVENANCE.json and tied
 * to the bytes by watchCatalogue.test.ts.
 */
export function bindingMatchesSnapshot(streamkDoc: Record<string, unknown>, cinemakSha256: string): boolean {
  const prov = streamkDoc.provenance as { sourceFiles?: unknown } | undefined
  if (!prov || !Array.isArray(prov.sourceFiles) || !/^[0-9a-f]{64}$/.test(cinemakSha256)) return false
  const want = cinemakSha256
  return prov.sourceFiles.some((f) => typeof f === 'object' && f !== null && (f as { path?: unknown }).path === STREAMK_CINEMAK_BINDING_PATH && (f as { sha256?: unknown }).sha256 === want)
}

/** An earlier CinemaK snapshot that StreamK's binding was made against (see the header). */
export interface BindingReference {
  readonly doc: Record<string, unknown>
  /** sha256 of the vendored reference bytes (PROVENANCE.json, tied to the bytes by watchCatalogue.test.ts). */
  readonly sha256: string
}

export interface ReconcileOptions {
  readonly allowlist?: Readonly<Record<string, true>>
  readonly linkAllowlist?: Readonly<Record<string, true>>
  readonly bindingReference?: BindingReference
}

/** The identity fields of a CinemaK record that a StreamK film binding depends on (canonical JSON), or null. */
export function bindingIdentity(rec: unknown): string | null {
  if (typeof rec !== 'object' || rec === null) return null
  const r = rec as Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
  return canonicalJson({
    ref: r.ref, contentId: r.contentId, idNamespace: r.idNamespace, contentType: r.contentType,
    title: r.title ?? null, series: r.series ?? null, canonicalSetKey: r.canonicalSet?.key ?? null,
    streamkProgramId: r.streamk?.programId ?? null, listable: r.publication?.listable ?? null,
  })
}

const recordByRef = (doc: Record<string, unknown>, ref: string): unknown =>
  Array.isArray(doc.records) ? doc.records.find((x) => typeof x === 'object' && x !== null && (x as { ref?: unknown }).ref === ref) : undefined

function card(i: FaceWatchItem, key: string, status: WatchCardStatus, cinemakRef: string | null, film: FaceWatchItem | null, linkAllowlist: Readonly<Record<string, true>>): WatchCard {
  const gate = (u: string | null) => (u && Object.prototype.hasOwnProperty.call(linkAllowlist, u) ? u : null)
  return {
    key, title: i.title, approvedLine: i.approvedLine, setKey: i.canonicalSet, setLabel: i.canonicalSet ? canonSetLabel(i.canonicalSet) : null,
    seriesTitle: i.seriesTitle, episode: i.episode, status, destination: i.destination,
    streamkProgramId: i.source === 'streamk' ? i.streamkProgramId : null, cinemakRef,
    links: { cinemakDetail: gate(film?.governedLinks.cinemakDetail ?? null), streamkListing: gate(film?.governedLinks.streamkListing ?? null) },
  }
}

const streamkStatus = (s: FaceWatchItem['state']): WatchCardStatus => s
const cinemakStatus = (i: FaceWatchItem): WatchCardStatus =>
  i.destination ? 'LISTED' : i.sourceAvailability === 'available' ? 'NOT_YET_WATCHABLE' : 'IN_DEVELOPMENT'

export function reconcileWatch(
  streamkDoc: Record<string, unknown>,
  cinemakDoc: Record<string, unknown>,
  cinemakSha256: string,
  opts: ReconcileOptions = {},
): WatchReconciliation {
  const { allowlist, linkAllowlist = FACE_CATALOG_REFERENCE_LINKS, bindingReference } = opts
  const sk = adaptStreamkWatch(streamkDoc, allowlist)
  const ck = adaptCinemakCatalogue(cinemakDoc, allowlist)
  const bound = bindingMatchesSnapshot(streamkDoc, cinemakSha256)
  const refDoc = bindingReference?.doc
  const viaReference = !bound && !!bindingReference && !!refDoc && bindingReference.sha256 !== cinemakSha256 &&
    bindingMatchesSnapshot(streamkDoc, bindingReference.sha256) && Array.isArray(refDoc.records) &&
    typeof refDoc.recordsSha256 === 'string' && createHash('sha256').update(canonicalJson(refDoc.records)).digest('hex') === refDoc.recordsSha256
  const byRef = new Map(ck.items.map((c) => [c.cinemakRef!, c]))
  const programs = new Set(sk.items.map((s) => s.streamkProgramId!))
  const conflicts: { reason: ConflictReason; streamkProgramId: string | null; cinemakRef: string | null }[] = []
  const withheld = new Set<string>() // keys of withheld records: `sk:<id>` / `ck:<ref>`

  // CinemaK-side claims (back-references); two films claiming one program is itself a conflict.
  const claims = new Map<string, FaceWatchItem>()
  for (const c of ck.items) {
    const p = c.claimedStreamkProgramId
    if (!p) continue
    const prior = claims.get(p)
    if (prior) {
      conflicts.push({ reason: 'DUPLICATE_CLAIM', streamkProgramId: p, cinemakRef: c.cinemakRef })
      withheld.add(`ck:${c.cinemakRef}`).add(`ck:${prior.cinemakRef}`).add(`sk:${p}`)
    } else claims.set(p, c)
  }
  // StreamK-side targets; two programs binding one film is a conflict too.
  const targets = new Map<string, string>()
  for (const s of sk.items) {
    if (!s.cinemakRef) continue
    const prior = targets.get(s.cinemakRef)
    if (prior) {
      conflicts.push({ reason: 'DUPLICATE_CLAIM', streamkProgramId: s.streamkProgramId, cinemakRef: s.cinemakRef })
      withheld.add(`sk:${s.streamkProgramId}`).add(`sk:${prior}`).add(`ck:${s.cinemakRef}`)
    } else targets.set(s.cinemakRef, s.streamkProgramId!)
  }

  const matched: { streamkProgramId: string; cinemakRef: string }[] = []
  const pairOf = new Map<string, string>() // programId -> cinemakRef for confirmed pairs
  for (const s of sk.items) {
    const p = s.streamkProgramId!
    const f = s.cinemakRef
    const claim = claims.get(p)
    if (!f && !claim) continue // StreamK-only work
    const film = f ? byRef.get(f) : undefined
    const fail = (reason: ConflictReason) => {
      conflicts.push({ reason, streamkProgramId: p, cinemakRef: f ?? claim?.cinemakRef ?? null })
      withheld.add(`sk:${p}`)
      if (f) withheld.add(`ck:${f}`)
      if (claim) withheld.add(`ck:${claim.cinemakRef}`)
    }
    if (!bound && !viaReference) { fail('BINDING_SNAPSHOT_MISMATCH'); continue }
    if (!f || !film) { fail('FILM_NOT_IN_CINEMAK'); continue }
    if (claim !== film) { fail('BACK_REFERENCE_MISMATCH'); continue }
    if (s.editorialRef !== film.editorialRef) { fail('EDITORIAL_REF_MISMATCH'); continue }
    if (s.canonicalSet !== film.canonicalSet) { fail('CANONICAL_SET_MISMATCH'); continue }
    if (s.title !== film.title) { fail('TITLE_MISMATCH'); continue }
    // Carry-forward (header, rule b): checked last so the specific conflicts above keep their reasons.
    if (!bound) {
      const before = bindingIdentity(recordByRef(refDoc!, f))
      if (before === null || before !== bindingIdentity(recordByRef(cinemakDoc, f))) { fail('BINDING_IDENTITY_CHANGED'); continue }
    }
    matched.push({ streamkProgramId: p, cinemakRef: f })
    pairOf.set(p, f)
  }
  // A CinemaK film that claims a program StreamK does not list (retired, withheld or unknown there).
  for (const [p, c] of claims) {
    if (!programs.has(p)) {
      conflicts.push({ reason: 'PROGRAM_NOT_IN_STREAMK', streamkProgramId: p, cinemakRef: c.cinemakRef })
      withheld.add(`ck:${c.cinemakRef}`)
    }
  }

  const paired = new Set(pairOf.values())
  const cards: WatchCard[] = []
  for (const s of sk.items) {
    const p = s.streamkProgramId!
    if (withheld.has(`sk:${p}`)) continue
    const ref = pairOf.get(p) ?? null
    cards.push(card(s, `streamk:${p}`, streamkStatus(s.state), ref, ref ? byRef.get(ref) ?? null : null, linkAllowlist))
  }
  for (const c of ck.items) {
    if (withheld.has(`ck:${c.cinemakRef}`) || paired.has(c.cinemakRef!)) continue
    cards.push(card(c, c.cinemakRef!, cinemakStatus(c), c.cinemakRef, c, linkAllowlist))
  }
  return { cards, matched, conflicts, rejected: { streamk: sk.rejected.length, cinemak: ck.rejected.length } }
}
