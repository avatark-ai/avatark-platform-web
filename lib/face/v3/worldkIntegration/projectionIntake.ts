// AVK-FACE-WORLDK-INTEGRATION-01 FI03: intake verification for a WorldK governed narrative projection handoff.
//
// WorldK engineering is the projection authority (directive, Inter-lane coordination). Face only VERIFIES a handoff
// and decides whether a re-pin MAY be made; it never re-pins by itself, never edits the received bytes and never raises
// a state. The decision is one of:
//   ACCEPT_FOR_REPIN          every check passed and the version has a recorded re-pin authority (REPIN_AUTHORITY);
//   REQUIRES_AUTHORIZATION    every integrity/identity check passed but the version has no re-pin authority: report the
//                             additional authorization requirement (FI04) — never re-pin silently;
//   REFUSED                   any integrity, identity, authority, register-binding or adaptation-basis check failed.
// AVK-FACE-WORLDK-INTEGRATION-02 FI11/FI12 (contract 1.1.0): 0.5.0 gains its authority (OD-FI-01 → OD-PQ-02), and every version
// is checked against the classification register WorldK binds to it (PG03): the manifest's register identity must equal the
// pinned register, the governance ruling must be IN_FORCE in it, and the classification check runs under that register.
// Pure module: node --test safe. Not imported by any page or component.
import { createHash } from 'node:crypto'
import { classificationCodes, classificationRegisterForVersion, PROJECTION_VERSION_REGISTER, WORLDK_CLASSIFICATION_REGISTER, WORLDK_CLASSIFICATION_REGISTER_PIN, ADAPTATION_CLASSES, NARRATIVE_KINDS, type ClassificationCode } from '../classificationResolution.ts'
import { NARRATIVE_PROJECTION_SCHEMA_V2 } from '../worldNarratives.ts'

export const PROJECTION_INTAKE_CONTRACT = 'avk-face-worldk-projection-intake/1.1.0'
/** The only handoff this gate receives from (directive FI04). */
export const AUTHORIZED_HANDOFF_ID = 'AVK-WORLDK-PROJECTION-QUALIFICATION-01'
export const AUTHORIZED_PRODUCER = 'worldk-engineering'
export const EXPECTED_PROJECTION_SCHEMA = NARRATIVE_PROJECTION_SCHEMA_V2
export const EXPECTED_GOVERNANCE_CONTRACT = 'worldk-governed-narrative-projection/1.0.0'
/** Re-pin authority per version: 0.4.0 CC-OD05 (FI04), 0.5.0 OD-PQ-02 via OD-FI-01 (FI12). Anything else needs a further
 *  authorization (FI04 rule). */
export const REPIN_AUTHORITY: Readonly<Record<string, string>> = Object.freeze({ '0.4.0': 'CC-OD05', '0.5.0': 'OD-PQ-02' })
export const AUTHORIZED_REPIN_VERSIONS: readonly string[] = Object.freeze(Object.keys(REPIN_AUTHORITY))
/** sha256 of each pinned register by version (the register bytes Face holds). */
const PINNED_REGISTER_SHA: Readonly<Record<string, string>> = Object.freeze({
  [WORLDK_CLASSIFICATION_REGISTER_PIN.version]: WORLDK_CLASSIFICATION_REGISTER_PIN.sha256,
  [WORLDK_CLASSIFICATION_REGISTER_PIN.rollback.version]: WORLDK_CLASSIFICATION_REGISTER_PIN.rollback.sha256,
})

export interface HandoffManifest {
  readonly handoffId?: unknown
  readonly producer?: unknown
  readonly schema?: unknown
  readonly documentVersion?: unknown
  readonly sha256?: unknown
  readonly sourceCommit?: unknown
  /** Optional byte length (WorldK export rule X4). When present it must equal the received length. */
  readonly bytes?: unknown
  /** Optional bound classification register identity (WorldK export manifest `classificationRegister`). */
  readonly registerVersion?: unknown
  readonly registerSha256?: unknown
}

/** WorldK delivers `worldk-governed-projection-export-manifest/1.0.0` (append-only, one entry per version). This maps one
 *  entry to the intake manifest. The producer is fixed: the handoff directory is WorldK engineering's (README). */
type Rec = Record<string, unknown>
const isRec = (x: unknown): x is Rec => typeof x === 'object' && x !== null && !Array.isArray(x)
export const WORLDK_EXPORT_MANIFEST_SCHEMA = 'worldk-governed-projection-export-manifest/1.0.0'
export function manifestFromWorldKExport(handoffId: string, entry: Record<string, unknown>): HandoffManifest {
  const reg = isRec(entry.classificationRegister) ? entry.classificationRegister : {}
  return { handoffId, producer: AUTHORIZED_PRODUCER, schema: entry.schema, documentVersion: entry.version, sha256: entry.sha256, sourceCommit: entry.producerCommit, bytes: entry.bytes, registerVersion: reg.version, registerSha256: reg.sha256 }
}

export type IntakeCode =
  | 'MANIFEST_MISSING_FIELD'
  | 'HANDOFF_SOURCE_NOT_AUTHORIZED'
  | 'PRODUCER_NOT_AUTHORIZED'
  | 'SOURCE_COMMIT_INVALID'
  | 'DIGEST_FORMAT_INVALID'
  | 'DIGEST_MISMATCH'
  | 'BYTE_LENGTH_MISMATCH'
  | 'NOT_JSON'
  | 'SCHEMA_IDENTITY_MISMATCH'
  | 'MANIFEST_SCHEMA_MISMATCH'
  | 'SYNTHETIC_PAYLOAD'
  | 'GOVERNANCE_CONTRACT_MISMATCH'
  | 'VERSION_MISMATCH'
  | 'GOVERNANCE_STATE_RAISED'
  | 'NO_NARRATIVES'
  | 'TRADITIONAL_ADAPTATION_MISSING'
  | 'ADAPTATION_MIRROR_MISMATCH'
  | 'REGISTER_BINDING_MISMATCH'
  | `CLASSIFICATION ${ClassificationCode}`

export type IntakeDecision = 'ACCEPT_FOR_REPIN' | 'REQUIRES_AUTHORIZATION' | 'REFUSED'

export interface IntakeResult {
  readonly contract: typeof PROJECTION_INTAKE_CONTRACT
  readonly decision: IntakeDecision
  readonly codes: readonly IntakeCode[]
  readonly sha256: string
  readonly documentVersion: string | null
  /** The recorded re-pin authority when the decision is ACCEPT_FOR_REPIN, otherwise null. */
  readonly authority: string | null
  /** The classification register version the payload was checked under (PG03 binding; unbound versions use the pinned one). */
  readonly registerVersion: string
  /** Never true here: a re-pin is a separate reviewed source change. */
  readonly repinned: false
}

const SHA = /^[0-9a-f]{64}$/
const COMMIT = /^[0-9a-f]{7,40}$/
const canon = (x: unknown): string => JSON.stringify(x, (_k, v) => (isRec(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v))

/**
 * Verify one handoff. `bytes` are the exact received bytes; the digest is computed here and compared with the manifest.
 * Checks never stop at the first failure, so the evidence lists every problem.
 */
export function verifyProjectionHandoff(manifest: HandoffManifest, bytes: Uint8Array | string): IntakeResult {
  const codes = new Set<IntakeCode>()
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  for (const k of ['handoffId', 'producer', 'schema', 'documentVersion', 'sha256', 'sourceCommit'] as const) if (typeof manifest[k] !== 'string' || !(manifest[k] as string)) codes.add('MANIFEST_MISSING_FIELD')
  if (manifest.handoffId !== AUTHORIZED_HANDOFF_ID) codes.add('HANDOFF_SOURCE_NOT_AUTHORIZED')
  if (manifest.producer !== AUTHORIZED_PRODUCER) codes.add('PRODUCER_NOT_AUTHORIZED')
  if (typeof manifest.sourceCommit === 'string' && !COMMIT.test(manifest.sourceCommit)) codes.add('SOURCE_COMMIT_INVALID')
  if (typeof manifest.sha256 === 'string' && !SHA.test(manifest.sha256)) codes.add('DIGEST_FORMAT_INVALID')
  else if (manifest.sha256 !== sha256) codes.add('DIGEST_MISMATCH')
  const length = typeof bytes === 'string' ? Buffer.byteLength(bytes) : bytes.byteLength
  if (manifest.bytes !== undefined && manifest.bytes !== length) codes.add('BYTE_LENGTH_MISMATCH')

  let doc: unknown
  try { doc = JSON.parse(typeof bytes === 'string' ? bytes : new TextDecoder('utf-8', { fatal: true }).decode(bytes)) } catch { codes.add('NOT_JSON') }
  const d = isRec(doc) ? doc : {}
  const gov = isRec(d.governance) ? d.governance : {}
  const version = typeof gov.documentVersion === 'string' ? gov.documentVersion : null
  const boundReg = classificationRegisterForVersion(version)
  const checkReg = boundReg ?? WORLDK_CLASSIFICATION_REGISTER
  if (isRec(doc)) {
    if (d.schema !== EXPECTED_PROJECTION_SCHEMA) codes.add('SCHEMA_IDENTITY_MISMATCH')
    if (manifest.schema !== d.schema) codes.add('MANIFEST_SCHEMA_MISMATCH')
    if (d.synthetic !== false) codes.add('SYNTHETIC_PAYLOAD')
    if (gov.contract !== EXPECTED_GOVERNANCE_CONTRACT) codes.add('GOVERNANCE_CONTRACT_MISMATCH')
    if (version === null || manifest.documentVersion !== version) codes.add('VERSION_MISMATCH')
    // The projection is restricted local qualification material: a handoff that raises any of these is refused.
    if (gov.publicNarrative !== false || gov.media !== false || gov.runtime !== false || gov.mode !== 'LOCAL_INTEGRATION_ONLY') codes.add('GOVERNANCE_STATE_RAISED')
    const narratives = (Array.isArray(d.worlds) ? d.worlds : []).flatMap((w) => (isRec(w) && Array.isArray(w.narratives) ? w.narratives : [])).filter(isRec)
    if (!narratives.length) codes.add('NO_NARRATIVES')
    const mirror = isRec(gov.classification) ? gov.classification : null
    // PG03: the version's bound register. A bound version must use the register Face pins for it, and its ruling must be
    // IN_FORCE there; an unbound version is checked under the pinned register and can at most need authorization.
    if (version !== null && PROJECTION_VERSION_REGISTER[version] !== undefined) {
      const bound = PROJECTION_VERSION_REGISTER[version]
      if (!boundReg) codes.add('REGISTER_BINDING_MISMATCH')
      if ((manifest.registerVersion !== undefined && manifest.registerVersion !== bound) || (manifest.registerSha256 !== undefined && manifest.registerSha256 !== PINNED_REGISTER_SHA[bound])) codes.add('REGISTER_BINDING_MISMATCH')
      if (mirror && boundReg && !boundReg.decisions.some((x) => x.status === 'IN_FORCE' && x.id === mirror.ruledBy)) codes.add('REGISTER_BINDING_MISMATCH')
    }
    for (const n of narratives) {
      // Adaptation-basis requirement: a TRADITIONAL narrative carries its own adaptation {class, basis} (gap C-1).
      if (n.kind === 'TRADITIONAL' && (!isRec(n.adaptation) || typeof n.adaptation.basis !== 'string' || !n.adaptation.basis.trim() || n.adaptation.class === 'UNCLASSIFIED')) codes.add('TRADITIONAL_ADAPTATION_MISSING')
      // The record is evaluated AS IF PUBLISHED with the pinned register, so a later publication cannot meet a
      // classification refusal that intake did not already see. This raises nothing: it only adds refusals.
      for (const c of classificationCodes({ ...n, editorial: { state: 'PUBLISHED' } }, true, checkReg)) codes.add(`CLASSIFICATION ${c}`)
      if (mirror && mirror.narrativeId === n.id && canon(mirror.adaptation) !== canon(n.adaptation)) codes.add('ADAPTATION_MIRROR_MISMATCH')
    }
    if (mirror && !narratives.some((n) => n.id === mirror.narrativeId)) codes.add('ADAPTATION_MIRROR_MISMATCH')
  } else if (!codes.has('NOT_JSON')) codes.add('SCHEMA_IDENTITY_MISMATCH') // valid JSON that is not a projection object (array, string, null)
  // Fail closed: without a readable version there is nothing to authorise, so it can never fall through to
  // REQUIRES_AUTHORIZATION.
  if (version === null) codes.add('VERSION_MISMATCH')
  const list = [...codes].sort()
  const decision: IntakeDecision = list.length ? 'REFUSED' : version !== null && AUTHORIZED_REPIN_VERSIONS.includes(version) ? 'ACCEPT_FOR_REPIN' : 'REQUIRES_AUTHORIZATION'
  return { contract: PROJECTION_INTAKE_CONTRACT, decision, codes: list, sha256, documentVersion: version, authority: decision === 'ACCEPT_FOR_REPIN' && version !== null ? REPIN_AUTHORITY[version] : null, registerVersion: checkReg.version, repinned: false }
}

/** Kinds and classes the intake recognises (re-exported so evidence names the exact lists). */
export const RECOGNISED = Object.freeze({ kinds: NARRATIVE_KINDS, adaptationClasses: ADAPTATION_CLASSES })
