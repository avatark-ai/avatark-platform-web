// AVK-FACE-V32-CONTENT-CONVERGENCE-01 FC21–FC24: the four-world development programme on Watch.
//
// Catalogue authority is the certified CinemaK catalogue (vendored, sha-pinned: PROVENANCE.json) and StreamK's
// binding to it. Reconciliation (FC22):
//   - The Adhi Yogi titles carry NO world in the CinemaK catalogue and stay global. They are never attached to a
//     world here (the Adiyogi / Living Stillness association is not published: OD-OR-09, FS03).
//   - Living Forest: CinemaK lists six in-development film records (one per region), listable:false, untitled.
//   - Living Sea, Living Symphony, Living Stillness: no catalogue record exists. They appear only as programme
//     CANDIDATES, without titles, until catalogue authority confirms them (FC23).
// Nothing here is playable: no media, entitlement, clearance or delivery origin exists (FC24). Candidate titles from
// StudioK development boards are recorded only in the gate report, never rendered.
import cinemak from './vendor/cinemak-catalogue.v1.json' with { type: 'json' }
import { OWNER_FEATURED_SLUGS } from '../registry/ownerPriorities.ts'
import { worldBySlug } from '../registry/catalogue.ts'

export type ProgrammeAuthority = 'CINEMAK_CATALOGUE' | 'NONE'
export interface ProgrammeWorld {
  readonly slug: string
  readonly name: string
  readonly authority: ProgrammeAuthority
  /** In-development CinemaK records for this world (0 without catalogue authority). */
  readonly inDevelopmentRecords: number
  /** Listable, titled records. 0 for every world today. */
  readonly listableTitles: number
  readonly status: 'IN_DEVELOPMENT' | 'PROGRAMME_CANDIDATE'
  readonly line: string
}

interface CkRecord { readonly world: { readonly worldId: string } | null; readonly title: { readonly text: string } | null; readonly publication: { readonly availability: string; readonly listable: boolean } }
const RECORDS = (cinemak as { records: CkRecord[] }).records

/** The programme covers the owner-featured worlds (OR09), named from the WorldK catalogue. */
const WORLDS: readonly { readonly slug: string; readonly name: string }[] = OWNER_FEATURED_SLUGS.map((slug) => ({ slug, name: worldBySlug(slug)?.name ?? slug }))

export function developmentProgramme(records: readonly CkRecord[] = RECORDS): readonly ProgrammeWorld[] {
  return WORLDS.map(({ slug, name }) => {
    const mine = records.filter((r) => r.world?.worldId === slug)
    const inDev = mine.filter((r) => r.publication.availability === 'in_development').length
    const listable = mine.filter((r) => r.publication.listable && r.title?.text).length
    const authority: ProgrammeAuthority = mine.length > 0 ? 'CINEMAK_CATALOGUE' : 'NONE'
    return {
      slug, name, authority, inDevelopmentRecords: inDev, listableTitles: listable,
      status: authority === 'CINEMAK_CATALOGUE' && inDev > 0 ? 'IN_DEVELOPMENT' : 'PROGRAMME_CANDIDATE',
      line: authority === 'CINEMAK_CATALOGUE' && inDev > 0
        ? `${inDev} films are in development, one for each region of the world. Titles have not been announced.`
        : 'Part of the development programme. No titles have been confirmed for this world yet.',
    }
  })
}

/** Global titles with no world (Adhi Yogi). Never re-attached to a world by the programme. */
export function globalTitles(records: readonly CkRecord[] = RECORDS): readonly string[] {
  return records.filter((r) => r.world === null && r.title?.text).map((r) => r.title!.text)
}
