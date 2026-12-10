// AVK-FACE-CANON-INSTITUTIONAL-01 CI03: receiving-side mirror of the WorldK narrative classification contract
// (CC-AM-05; WorldK a833965 classification.ts + validate.ts, WE03–WE04).
//
// Two independent axes: `kind` (what the source story is) and `adaptation.class` (how the AvatarK expression relates
// to it). Neither approves text, grants publication or satisfies provenance, sensitivity, review or rights; they only
// add refusals. Face mirrors WorldK's publication-time rules and is stricter in two places:
//   - an unknown or UNCLASSIFIED kind is refused for EVERY payload (WorldK's validator rejects unknown kinds as a
//     schema error; Face previously did not check kind at all);
//   - for real payloads the pinned WorldK classification register is the only register (no caller substitution).
// Synthetic payloads keep WorldK's rule that publication-time classification checks apply to real data only.
// AVK-FACE-WORLDK-INTEGRATION-02 FI12 (OD-FI-02 → OD-PQ-03, PG01–PG05): the pinned register is 1.1.0, the exact register WorldK
// binds to projection 0.5.0 (PROJECTION_VERSION_REGISTER, WorldK f4a32b9). 1.0.0 is kept byte-identical as the rollback register
// bound to projection 0.4.0. The registers differ only in governance: CC-AM-05 SUPERSEDED, CC-PQ01-WS03 IN_FORCE with the same
// kind, class and basis, so every narrative resolves identically under either.
import register from './receiving/worldk/narrative-classification-register.1.1.0.json' with { type: 'json' }
import rollbackRegister from './receiving/worldk/narrative-classification-register.1.0.0.json' with { type: 'json' }

export const CLASSIFICATION_REGISTER_SCHEMA = 'worldk-narrative-classification-register/1.0.0'
export const NARRATIVE_KINDS = ['TRADITIONAL', 'ORIGINAL_PRODUCTION', 'SCIENTIFIC', 'PARTICIPATORY', 'UNCLASSIFIED'] as const
export const ADAPTATION_CLASSES = ['SOURCE_RETELLING', 'CREATIVE_ADAPTATION', 'NOT_AN_ADAPTATION', 'UNCLASSIFIED'] as const
export const CLASSIFICATION_STATUSES = ['IN_FORCE', 'SUPERSEDED', 'REVOKED'] as const
export const CLASSIFICATION_REF = /^(?:CC|OD)-[A-Z0-9]+(?:-[A-Z0-9]+)*$/

/** Byte identity of the pinned register (WorldK d0dbeb6/f4a32b9 lib/worldk/narrative/classifications.1.1.0.data.json, delivered in the
 *  AVK-WORLDK-PROJECTION-QUALIFICATION-01 handoff). `rollback` is the previous pin, still bound to projection 0.4.0. */
export const WORLDK_CLASSIFICATION_REGISTER_PIN = {
  file: 'lib/face/v3/receiving/worldk/narrative-classification-register.1.1.0.json',
  sha256: 'a1ea8edda97daa094ec5e80a1e8278020a4b7dc6a7090b3cf28e3df35d9371e6',
  version: '1.1.0',
  source: '_handoffs/shared/worldk-to-face/AVK-WORLDK-PROJECTION-QUALIFICATION-01/narrative-classification-register.1.1.0.json (worldk-web 1ce68a7; unchanged at f4a32b9)',
  decision: 'CC-PQ01-WS03',
  authority: 'OD-PQ-03 via OD-FI-02 (AVK-FACE-WORLDK-INTEGRATION-02)',
  rollback: {
    file: 'lib/face/v3/receiving/worldk/narrative-classification-register.1.0.0.json',
    sha256: 'f7a31a67e6f4d315636d1ae4ebeb48c77e6a51d86794c20b51bd83e2827823e7',
    version: '1.0.0',
    source: 'worldk-web feature/worldk-narrative-qualification-01 @ a83396535390f2372a26df13f2bcfdf19ff7323b',
    decision: 'CC-AM-05',
  },
} as const

/** WorldK PG03 binding (projection.ts PROJECTION_VERSION_REGISTER @ f4a32b9): one register version per projection version. */
export const PROJECTION_VERSION_REGISTER: Readonly<Record<string, string>> = Object.freeze({ '0.4.0': '1.0.0', '0.5.0': '1.1.0' })

export type ClassificationCode =
  | 'KIND_INVALID'
  | 'KIND_UNCLASSIFIED'
  | 'BAD_ADAPTATION_CLASS'
  | 'ADAPTATION_WITHOUT_BASIS'
  | 'ADAPTATION_UNCLASSIFIED_PUBLISHED'
  | 'CLASSIFICATION_REGISTER_UNAVAILABLE'
  | 'CLASSIFICATION_IDENTITY_MISMATCH'
  | 'CLASSIFICATION_KIND_CONFLICT'
  | 'CLASSIFICATION_ADAPTATION_CONFLICT'
  /** Face-only (CR17, WorldK F-WI-01 / OD-WI-03): the record carries the ruling's class but a different basis. WorldK's
   *  receiver refuses this as RX_ADAPTATION_RULING_CONTRADICTION; its validator compares the class only. */
  | 'CLASSIFICATION_ADAPTATION_BASIS_CONFLICT'

interface Ruling { narrativeId: string; lineageIds: string[]; identityTitles: string[]; kind: string; adaptation: { class: string; basis: string }; adaptationValueStanding: string }
interface Decision { id: string; status: string; text: string; decidedBy: string; decidedAt: string; recordedFrom: string; synthetic?: boolean; rulings: Ruling[] }
export interface ClassificationRegister { schema: string; version: string; synthetic?: boolean; decisions: Decision[] }

type Rec = Record<string, unknown>
const isRec = (x: unknown): x is Rec => typeof x === 'object' && x !== null && !Array.isArray(x)
const strs = (x: unknown): x is string[] => Array.isArray(x) && x.every((v) => typeof v === 'string')
const inList = (l: readonly string[], v: unknown): boolean => typeof v === 'string' && l.includes(v)
/** WorldK GS17 identity key. */
const key = (x: unknown): string => (typeof x === 'string' ? x : '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '')

/** Structural problems (mirror of WorldK classificationRegisterProblems). Any problem → register treated as absent. */
export function classificationRegisterProblems(reg: unknown): string[] {
  const out: string[] = []
  if (!isRec(reg) || reg.schema !== CLASSIFICATION_REGISTER_SCHEMA || typeof reg.version !== 'string' || !Array.isArray(reg.decisions)) return ['CLASSIFICATION_REGISTER_BAD_SHAPE']
  const ids = new Set<string>(); const ruled = new Map<string, string>()
  for (const d of reg.decisions as unknown[]) {
    if (!isRec(d) || typeof d.id !== 'string' || !CLASSIFICATION_REF.test(d.id)) { out.push('CLASSIFICATION_DECISION_BAD_ID'); continue }
    if (ids.has(d.id)) out.push(`CLASSIFICATION_DECISION_DUPLICATE ${d.id}`)
    ids.add(d.id)
    if (!inList(CLASSIFICATION_STATUSES, d.status)) out.push(`CLASSIFICATION_DECISION_BAD_STATUS ${d.id}`)
    for (const k of ['text', 'decidedBy', 'decidedAt', 'recordedFrom']) if (typeof d[k] !== 'string' || !d[k]) out.push(`CLASSIFICATION_DECISION_MISSING_${k.toUpperCase()} ${d.id}`)
    if (!Array.isArray(d.rulings) || d.rulings.length === 0) { out.push(`CLASSIFICATION_DECISION_NO_RULINGS ${d.id}`); continue }
    for (const r of d.rulings as unknown[]) {
      if (!isRec(r) || typeof r.narrativeId !== 'string' || !/^nar:[a-z0-9]+(?:-[a-z0-9]+)*$/.test(r.narrativeId) || !strs(r.lineageIds) || !strs(r.identityTitles) || r.identityTitles.length === 0) { out.push(`CLASSIFICATION_RULING_BAD_SHAPE ${d.id}`); continue }
      if (!inList(NARRATIVE_KINDS, r.kind) || r.kind === 'UNCLASSIFIED') out.push(`CLASSIFICATION_RULING_BAD_KIND ${d.id}`)
      const a = isRec(r.adaptation) ? r.adaptation : {}
      if (!inList(ADAPTATION_CLASSES, a.class) || typeof a.basis !== 'string' || !a.basis) out.push(`CLASSIFICATION_RULING_BAD_ADAPTATION ${d.id}`)
      if (r.adaptationValueStanding !== 'RULED' && r.adaptationValueStanding !== 'DERIVED') out.push(`CLASSIFICATION_RULING_BAD_STANDING ${d.id}`)
      if (d.status === 'IN_FORCE')
        for (const id of [r.narrativeId, ...r.lineageIds]) {
          if (ruled.has(id) && ruled.get(id) !== d.id) out.push(`CLASSIFICATION_RULING_CONFLICT ${id}`)
          ruled.set(id, d.id)
        }
    }
  }
  return out
}

export const WORLDK_CLASSIFICATION_REGISTER: ClassificationRegister = register as ClassificationRegister
/** FI12 rollback register (1.0.0, CC-AM-05 IN_FORCE). Used only with the rollback projection 0.4.0. */
export const WORLDK_CLASSIFICATION_REGISTER_ROLLBACK: ClassificationRegister = rollbackRegister as ClassificationRegister
/** The pinned register for a projection version (PG03 binding), or null when the version is bound to no pinned register. */
export function classificationRegisterForVersion(version: string | null): ClassificationRegister | null {
  const v = version === null ? undefined : PROJECTION_VERSION_REGISTER[version]
  return [WORLDK_CLASSIFICATION_REGISTER, WORLDK_CLASSIFICATION_REGISTER_ROLLBACK].find((r) => r.version === v) ?? null
}

export interface ClassificationSubject {
  readonly id?: unknown
  readonly title?: unknown
  readonly kind?: unknown
  readonly adaptation?: unknown
  /** `{ state }`: the publication-time rules apply to PUBLISHED records only (WorldK validate.ts). */
  readonly editorial?: unknown
  readonly aliases?: unknown
  readonly lineage?: unknown
}

/** The IN_FORCE ruling binding this narrative: exact id, then lineage, then identity key (WorldK rulingFor). */
function rulingFor(s: ClassificationSubject, reg: ClassificationRegister): { ruling: Ruling; by: 'ID' | 'LINEAGE' | 'IDENTITY' } | null {
  const id = typeof s.id === 'string' ? s.id : ''
  const prev = isRec(s.lineage) && Array.isArray(s.lineage.previousIds) ? s.lineage.previousIds.filter((x): x is string => typeof x === 'string') : []
  const aliases = Array.isArray(s.aliases) ? s.aliases : []
  const keys = new Set([s.title, ...aliases].map(key).filter(Boolean))
  const live = reg.decisions.filter((d) => d.status === 'IN_FORCE').flatMap((d) => d.rulings)
  const byId = live.find((r) => r.narrativeId === id)
  if (byId) return { ruling: byId, by: 'ID' }
  const byLineage = live.find((r) => [id, ...prev].some((x) => x === r.narrativeId || r.lineageIds.includes(x)))
  if (byLineage) return { ruling: byLineage, by: 'LINEAGE' }
  const byIdentity = live.find((r) => r.identityTitles.some((t) => keys.has(key(t))))
  return byIdentity ? { ruling: byIdentity, by: 'IDENTITY' } : null
}

/**
 * Fail-closed classification codes for one projected narrative. An empty list is required for display; it never
 * makes anything displayable on its own. `real` = a non-synthetic payload: the publication-time rules and the pinned
 * register apply. `register` defaults to the pinned register; null means it is unavailable (real payloads refuse).
 */
export function classificationCodes(s: ClassificationSubject, real: boolean, reg: ClassificationRegister | null = WORLDK_CLASSIFICATION_REGISTER): ClassificationCode[] {
  const codes: ClassificationCode[] = []
  if (!inList(NARRATIVE_KINDS, s.kind)) codes.push('KIND_INVALID')
  else if (s.kind === 'UNCLASSIFIED') codes.push('KIND_UNCLASSIFIED')
  if (s.adaptation !== undefined) {
    const a = isRec(s.adaptation) ? s.adaptation : {}
    if (!inList(ADAPTATION_CLASSES, a.class)) codes.push('BAD_ADAPTATION_CLASS')
    if (typeof a.basis !== 'string' || !a.basis.trim()) codes.push('ADAPTATION_WITHOUT_BASIS')
  }
  if (!real) return codes
  const published = isRec(s.editorial) && s.editorial.state === 'PUBLISHED'
  // Face reads the adaptation from the narrative record only (FI04/FI12: 0.4.0 and the pinned 0.5.0 emit it there). Projection 0.3.0 carried it in `governance`, which Face
  // never reads for rendering, so a PUBLISHED TRADITIONAL narrative needs WorldK to emit `narrative.adaptation` (CI03 gap C-1).
  if (published && s.kind === 'TRADITIONAL' && (!isRec(s.adaptation) || s.adaptation.class === 'UNCLASSIFIED')) codes.push('ADAPTATION_UNCLASSIFIED_PUBLISHED')
  if (!reg || classificationRegisterProblems(reg).length) { codes.push('CLASSIFICATION_REGISTER_UNAVAILABLE'); return codes }
  const hit = rulingFor(s, reg)
  if (hit) {
    if (hit.by === 'IDENTITY') codes.push('CLASSIFICATION_IDENTITY_MISMATCH')
    if (s.kind !== hit.ruling.kind) codes.push('CLASSIFICATION_KIND_CONFLICT')
    const a = isRec(s.adaptation) ? s.adaptation : {}
    if (a.class !== hit.ruling.adaptation.class) codes.push('CLASSIFICATION_ADAPTATION_CONFLICT')
    else if (s.adaptation !== undefined && a.basis !== hit.ruling.adaptation.basis) codes.push('CLASSIFICATION_ADAPTATION_BASIS_CONFLICT')
  }
  return codes
}
