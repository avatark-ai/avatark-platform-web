// AVK-FACE-CANON-RECONCILIATION-01 CR15: three-level institutional reading architecture.
//   L1 CONCISE_INTRODUCTION   a short introduction (Founder: "From Questions to Worlds" short form, restricted)
//   L2 STRUCTURED_READING     structured reading pages (Founder Letter chapters — served, protected; Canon plate readers —
//                             restricted; Foundation architecture — served)
//   L3 COMPLETE_MANUSCRIPT    complete manuscripts (Founder Journey FJ01–FJ06, Contemporary Foundation FD01–FD04 — MISSING)
// The architecture DESCRIBES each level's current gate and resolves which levels may render. It activates nothing: the
// only renderable levels are those already served today (existing protected routes) or RELEASED through their own
// receiving contract. No new route. Inert: not imported by any page (pinned by test).
import { FOUNDER_SHORT_FORM_CANDIDATE } from '../../v3/founderShortForm.ts'
import { FOUNDER_LETTER } from '../../v3/founderJourney.ts'
import { receiveManuscript } from '../../v3/manuscriptReceiving.ts'
import { SACRED_GEOMETRY_PLATES } from './canonReconciliation.ts'

export const READING_ARCHITECTURE_CONTRACT = 'AVK-FACE-READING-ARCHITECTURE/1.0.0' as const
export type ReadingLevel = 'L1_CONCISE_INTRODUCTION' | 'L2_STRUCTURED_READING' | 'L3_COMPLETE_MANUSCRIPT'
export type LevelState = 'SERVED_PROTECTED' | 'RESTRICTED_LOCAL_REVIEW' | 'MISSING' | 'RECEIVED_NOT_RELEASED' | 'RELEASED' | 'NOT_DEFINED'
export interface LevelEntry { readonly level: ReadingLevel; readonly state: LevelState; readonly source: string; readonly routes: readonly string[]; readonly renderable: boolean; readonly gate: string }
export type ReadingWork = 'founder' | 'foundation' | 'canon-sacred-geometry'

const entry = (level: ReadingLevel, state: LevelState, source: string, gate: string, routes: readonly string[] = []): LevelEntry =>
  ({ level, state, source, routes: state === 'SERVED_PROTECTED' || state === 'RELEASED' ? routes : [], renderable: state === 'SERVED_PROTECTED' || state === 'RELEASED', gate })

function manuscriptState(work: 'founder-journey' | 'contemporary-foundation'): LevelState {
  const r = receiveManuscript(work)
  return r.complete ? 'RELEASED' : r.slots.some((s) => s.state !== 'MISSING') ? 'RECEIVED_NOT_RELEASED' : 'MISSING'
}

/** The three levels for one work, in order. Unknown works resolve to nothing. */
export function readingLevels(work: ReadingWork): readonly LevelEntry[] {
  switch (work) {
    case 'founder': return [
      entry('L1_CONCISE_INTRODUCTION', FOUNDER_SHORT_FORM_CANDIDATE.publicationAuthorized ? 'RELEASED' : 'RESTRICTED_LOCAL_REVIEW', FOUNDER_SHORT_FORM_CANDIDATE.file, 'founderShortForm.ts: publishable literal false; claims K-2..K-6 unresolved (OD-CI-08)'),
      entry('L2_STRUCTURED_READING', 'SERVED_PROTECTED', `${FOUNDER_LETTER.path} (${FOUNDER_LETTER.chapters.length} chapters)`, 'protected Founder Letter, whole-file pin 13da5b0d…', FOUNDER_LETTER.routes),
      entry('L3_COMPLETE_MANUSCRIPT', manuscriptState('founder-journey'), 'manuscriptReceiving.ts founder-journey FJ01–FJ06', 'AVK-FACE-MANUSCRIPT-RECEIVING/1.0.0 integrity → editorial → release'),
    ]
    case 'foundation': return [
      entry('L1_CONCISE_INTRODUCTION', 'NOT_DEFINED', 'none', 'no concise Foundation introduction has been received'),
      entry('L2_STRUCTURED_READING', 'SERVED_PROTECTED', 'content/foundation/architecture.md', 'V1-I preservation pins', ['/foundation']),
      entry('L3_COMPLETE_MANUSCRIPT', manuscriptState('contemporary-foundation'), 'manuscriptReceiving.ts contemporary-foundation FD01–FD04', 'AVK-FACE-MANUSCRIPT-RECEIVING/1.0.0'),
    ]
    case 'canon-sacred-geometry': return [
      entry('L1_CONCISE_INTRODUCTION', 'SERVED_PROTECTED', 'lib/content/canonPlates.ts (V1-I plate index)', 'canonPreservation CP-1 pin', ['/canon/sacred-geometry']),
      entry('L2_STRUCTURED_READING', SACRED_GEOMETRY_PLATES.publicationAuthorized ? 'RELEASED' : 'RESTRICTED_LOCAL_REVIEW', 'sacredGeometryReader.ts (12 architect readers)', 'Canon ruling OD-CI-02 + placement authority required'),
      entry('L3_COMPLETE_MANUSCRIPT', 'NOT_DEFINED', 'none', 'no complete Sacred Geometry manuscript exists in any source'),
    ]
    default: return []
  }
}
