// AVK-FACE-CANON-RECONCILIATION-01 CR06: restricted Sacred Geometry reader navigation and source-lineage contract.
//
// - Collection: the ARTWORK sequence only (Plate I Orientation … Plate XII Synthesis), the candidate principal
//   collection. The axiom sequence is a separate layer and is never reached through a plate slug: an axiom slug such as
//   plate-ii-axis is refused here (the canon-site source defect SD-1 is not reproduced and not "repaired" by mapping).
// - Reader text: the 12 architect readers vendored byte-exact from avatark-canon-site@4d00d50 into
//   lib/face/canon/source/architect/; every read is verified against the plate register sha256 before parsing.
// - Restricted: a model is produced only for the RESTRICTED_LOCAL_REVIEW purpose; `publishable` is the literal false.
//   No public route exists or is activated; the served /canon/sacred-geometry pages are unchanged.
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { SACRED_GEOMETRY_PLATES, CANON_AUTHORITY_CANDIDATE, type PlateRecord } from './canonReconciliation.ts'

export const SG_READER_CONTRACT = 'AVK-FACE-SG-READER/1.0.0' as const
export const SG_READER_SOURCE_DIR = 'lib/face/canon/source/architect'

export interface ReaderSection { readonly heading: string; readonly paragraphs: readonly string[]; readonly items: readonly string[] }
export interface ReaderNavLink { readonly slug: string; readonly label: string }
export interface ReaderLineage { readonly repository: string; readonly commit: string; readonly path: string; readonly sha256: string; readonly gitBlob: string; readonly artwork: { readonly path: string; readonly sha256: string; readonly bytes: number; readonly hostedUrl: string }; readonly servedPortSlug: string; readonly axiomLayer: 'SEPARATE_LAYER_NO_MAPPING' }
export type ReaderModel =
  | { readonly kind: 'withheld'; readonly reason: 'not-local-review' | 'unknown-plate' | 'source-mismatch' }
  | { readonly kind: 'local-review'; readonly contract: typeof SG_READER_CONTRACT; readonly plate: { readonly order: number; readonly numeral: string; readonly slug: string; readonly title: string }; readonly title: string; readonly sections: readonly ReaderSection[]; readonly nav: { readonly prev: ReaderNavLink | null; readonly next: ReaderNavLink | null; readonly position: string }; readonly lineage: ReaderLineage; readonly publishable: false }

const label = (p: PlateRecord) => `Plate ${p.numeral} · ${p.title}`
const sha = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex')

/** Parses the fixed architect-reader shape: "# Title", then "## Section" blocks of paragraphs and "- " items. */
export function parseReader(md: string): { title: string; sections: ReaderSection[] } {
  let title = ''; const sections: { heading: string; paragraphs: string[]; items: string[] }[] = []
  for (const raw of md.split('\n')) {
    const l = raw.trim(); if (!l) continue
    if (l.startsWith('# ')) title = l.slice(2)
    else if (l.startsWith('## ')) sections.push({ heading: l.slice(3), paragraphs: [], items: [] })
    else if (sections.length && l.startsWith('- ')) sections.at(-1)!.items.push(l.slice(2))
    else if (sections.length) sections.at(-1)!.paragraphs.push(l)
  }
  return { title, sections }
}

/** Ordered restricted index of the artwork collection (no text). */
export const sacredGeometryReaderIndex = (): readonly ReaderNavLink[] => SACRED_GEOMETRY_PLATES.plates.map((p) => ({ slug: p.slug, label: label(p) }))

/**
 * Restricted reader model for one artwork plate. `read` is injectable for tests; by default it reads the vendored file.
 * The bytes must equal the register sha256 (byte-exact recovered source) or the reader is withheld.
 */
export function sacredGeometryReader(slug: string, purpose: string, read: (path: string) => string = (p) => readFileSync(p, 'utf8')): ReaderModel {
  if (purpose !== 'RESTRICTED_LOCAL_REVIEW') return { kind: 'withheld', reason: 'not-local-review' }
  const list = SACRED_GEOMETRY_PLATES.plates
  const i = list.findIndex((p) => p.slug === slug)
  if (i < 0) return { kind: 'withheld', reason: 'unknown-plate' }
  const p = list[i]!
  let md: string
  try { md = read(`${SG_READER_SOURCE_DIR}/${p.slug}.md`) } catch { return { kind: 'withheld', reason: 'source-mismatch' } }
  if (typeof md !== 'string' || sha(md) !== p.reader.sha256) return { kind: 'withheld', reason: 'source-mismatch' }
  const { title, sections } = parseReader(md)
  const link = (q: PlateRecord | undefined) => (q ? { slug: q.slug, label: label(q) } : null)
  return {
    kind: 'local-review', contract: SG_READER_CONTRACT,
    plate: { order: p.order, numeral: p.numeral, slug: p.slug, title: p.title }, title, sections,
    nav: { prev: link(list[i - 1]), next: link(list[i + 1]), position: `${p.order} of ${list.length}` },
    lineage: { repository: CANON_AUTHORITY_CANDIDATE.repository, commit: CANON_AUTHORITY_CANDIDATE.commit, path: p.reader.path, sha256: p.reader.sha256, gitBlob: p.reader.gitBlob, artwork: { path: p.artwork.path, sha256: p.artwork.sha256, bytes: p.artwork.bytes, hostedUrl: p.hostedUrl }, servedPortSlug: p.servedPortSlug, axiomLayer: 'SEPARATE_LAYER_NO_MAPPING' },
    publishable: false,
  }
}
