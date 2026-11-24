// AVK-FACE-V2-C03-0 (Track G): consumer labels for Canonical Sets A-D.
//
// Source of record: STUDIOK-CANON-SETS-AD-01 v1.0.0 (RATIFIED, StudioK Central Command, 2026-11-02), as
// carried by CinemaK `content/canon-sets.ts` at the certified catalogue commit. That file's sha256 is listed
// in the vendored CinemaK export's own provenance (`provenance.sources`), and watchCatalogue.test.ts asserts
// the two agree, so a re-vendored export with different Set labels fails the build instead of drifting.
// The labels are presentation metadata only (AD-01 rule 2); Face never re-interprets a Set's meaning.
export type CanonSetKey = 'A' | 'B' | 'C' | 'D'

export const CANON_SETS_SOURCE = Object.freeze({
  decision: 'STUDIOK-CANON-SETS-AD-01',
  version: '1.0.0',
  status: 'RATIFIED',
  carrier: 'avatark-ai/cinemak-web content/canon-sets.ts',
  carrierSha256: '44987f019992e0ccc08cf85c02725ed34028bc0de8f76e7cd8bea5b6c60bcd7d',
})

export const CANON_SET_LABELS: Readonly<Record<CanonSetKey, string>> = Object.freeze({
  A: 'Origin Stories',
  B: 'Living Stories',
  C: 'Continuum Stories',
  D: 'Discovery & Builder Stories',
})

export function canonSetLabel(key: CanonSetKey): string {
  return `Set ${key} · ${CANON_SET_LABELS[key]}`
}
