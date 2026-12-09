// AVK-FACE-CANON-INSTITUTIONAL-01 CI14: the Founder short-form editorial CANDIDATE "From Questions to Worlds", received in
// AVK-FACE-INSTITUTIONAL-EDITORIAL-V32-v0.2.0 (06-FOUNDER-SHORT-FORM.md), qualified for RESTRICTED LOCAL REVIEW only.
//
// - The candidate is a separate work beside the Founder Letter. It never replaces, retitles or edits the four-chapter
//   Letter (owner decision 4: "Preserve original four-chapter Founder Letter unchanged"); the Letter's pins are untouched.
// - Owner adoption is recorded from a conversation (01-OWNER-DECISIONS.md: "not signed receipts"); public release
//   remains unauthorized. 07-RECOVERY-DISPOSITION: the text was "recovered from conversation context; exact original
//   writing-block bytes have not been independently compared".
// - No page, component or route imports this module (pinned by test). It is consumed only by tests and the local
//   review rendering tool in the report.
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

export const FOUNDER_SHORT_FORM_CANDIDATE = Object.freeze({
  file: 'lib/face/v3/editorial/founder-short-form.candidate.md',
  sha256: '2a68e09e209e02d4e0c2886e1544f03a087ef3b3fd7d7b401b16e216c5691216',
  received: { package: 'AVK-FACE-INSTITUTIONAL-EDITORIAL-V32-v0.2.0.zip', packageSha256: 'a012b0957bc9b35506ccede8b4de4345b5e1d087492f580c5408d91c7c328c73', member: '06-FOUNDER-SHORT-FORM.md' },
  title: 'From Questions to Worlds',
  status: 'RESTRICTED_LOCAL_REVIEW',
  ownerDecisions: ['1. Default short form: From Questions to Worlds.', '3. Include dual-degree education in Instrumentation Engineering and Biology; exact degree nomenclature pending.', '5. Adopt concise founder introduction as editorial candidate.'],
  decisionStanding: 'RECORDED_CONVERSATION_NOT_SIGNED_RECEIPT',
  publicationAuthorized: false,
  replacesFounderLetter: false,
} as const)

export type ClaimStatus = 'CONSISTENT' | 'CONFLICT' | 'UNSUPPORTED' | 'PENDING_VERIFICATION' | 'NOTE'
export interface Claim { readonly id: string; readonly text: string; readonly status: ClaimStatus; readonly against: string }

/**
 * Factual claims in the candidate, checked against the protected Founder Letter (content/foundation/founder-letter.md,
 * sha 13da5b0d…) and the verified FS-02 timeline (lib/content/founderScienceCopy.ts AVK-FS-FT-*). A CONFLICT or
 * UNSUPPORTED claim must be resolved by the founder/editorial authority before any release; Face edits no text.
 */
export const FOUNDER_SHORT_FORM_CLAIMS: readonly Claim[] = Object.freeze([
  { id: 'K-1', text: 'BITS Pilani in 1986', status: 'CONSISTENT', against: 'Letter "In 1986, I arrived at BITS Pilani"; FS-FT-10 "1986". The historical V1-L letter states no arrival year; its "1988" dates the Setpoint editing (CR13 E-02 corrects CI12 I-5).' },
  { id: 'K-2', text: 'dual degrees in Instrumentation Engineering and Biology', status: 'PENDING_VERIFICATION', against: 'Letter/FS-FT-11 say only "to study engineering". Owner decision 3 records the dual degree; "exact degree nomenclature pending".' },
  { id: 'K-3', text: 'and founded SETPOINT', status: 'CONFLICT', against: 'Letter "had the privilege of working on the student magazine Setpoint"; FS-FT-11 "works on the student magazine Setpoint"; V1-L "edited a campus magazine called Setpoint". Also capitalisation SETPOINT vs Setpoint.' },
  { id: 'K-4', text: 'Early research in neural networks and speech recognition', status: 'UNSUPPORTED', against: 'No approved Face source mentions neural networks or speech recognition.' },
  { id: 'K-5', text: 'Two decades of enterprise systems and industrial planning at IBM', status: 'UNSUPPORTED', against: 'Letter "including part of my career at IBM"; FS-FT-31 "including part of a career at IBM". Duration and "industrial planning" are not in approved sources.' },
  { id: 'K-6', text: 'Experiences in healthcare, agriculture, water and energy', status: 'UNSUPPORTED', against: 'No approved Face source states these sectors as founder experience.' },
  { id: 'K-7', text: 'Four pillars: Human Becoming / Scientific Intelligence / Media and Experiences / Collective Becoming', status: 'NOTE', against: 'Official pillars are DT4H Health, DT4I Industry, DT4M Media, DT4C Civilization (institutionalCopy FR-030..032-A). 03-FOUNDATION: "Contemporary descriptive labels are not formal renamings." "Scientific Intelligence" for DT4I is the largest departure.' },
  { id: 'K-8', text: "Omits the master's degree in computer science (United States)", status: 'NOTE', against: 'Letter and FS-FT-21 state it; omission only.' },
  { id: 'K-9', text: '— Devendar Pallapati / Founder, AvatarK Holdings.', status: 'NOTE', against: 'Letter frontmatter role "Founder, AvatarK". "AvatarK Holdings" appears in institutional header copy (FR-030); legal-entity wording still needs counsel (C01-B §3).' },
])

export interface ShortFormBlock { readonly kind: 'title' | 'subtitle' | 'heading' | 'paragraph' | 'item' | 'signature'; readonly text: string }
export type ShortFormReview =
  | { readonly kind: 'withheld'; readonly reason: 'bytes-mismatch' | 'not-local-review' }
  | { readonly kind: 'local-review'; readonly blocks: readonly ShortFormBlock[]; readonly claims: readonly Claim[]; readonly publishable: false }

/**
 * Restricted local review model. Returns blocks only when the bytes are exactly the received candidate AND the caller
 * states the restricted local review purpose. `publishable` is the literal false: no input can make it true.
 */
export function founderShortFormReview(bytes: string, purpose: 'RESTRICTED_LOCAL_REVIEW' | string): ShortFormReview {
  if (purpose !== 'RESTRICTED_LOCAL_REVIEW') return { kind: 'withheld', reason: 'not-local-review' }
  if (typeof bytes !== 'string' || createHash('sha256').update(bytes, 'utf8').digest('hex') !== FOUNDER_SHORT_FORM_CANDIDATE.sha256) return { kind: 'withheld', reason: 'bytes-mismatch' }
  const blocks: ShortFormBlock[] = []
  for (const raw of bytes.split('\n')) {
    const l = raw.trim()
    if (!l) continue
    if (l.startsWith('# ')) blocks.push({ kind: 'title', text: l.slice(2) })
    else if (l.startsWith('## ')) blocks.push({ kind: 'heading', text: l.slice(3) })
    else if (/^\*[^*].*\*$/.test(l)) blocks.push({ kind: 'subtitle', text: l.slice(1, -1) })
    else if (l.startsWith('- ')) blocks.push({ kind: 'item', text: l.slice(2) })
    else if (l.startsWith('— ')) blocks.push({ kind: 'signature', text: l.slice(2) })
    else blocks.push({ kind: 'paragraph', text: l })
  }
  return { kind: 'local-review', blocks, claims: FOUNDER_SHORT_FORM_CLAIMS, publishable: false }
}

/** Reads the candidate from disk (tests and the local review tool only). */
export const readFounderShortFormCandidate = (root: string = process.cwd()): string => readFileSync(`${root}/${FOUNDER_SHORT_FORM_CANDIDATE.file}`, 'utf8')
