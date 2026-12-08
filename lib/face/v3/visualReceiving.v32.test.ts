import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { MEDIA_PLACEMENTS } from './mediaPlacement.ts'
import { requiredRenditionWidth } from './clearance.ts'
import { BEHIND_THE_WORLDS_APPROVALS, boardAsPlacementMaster, boardForBehindTheWorlds } from './creativeBoards.ts'

// FC14 / CC-OD-06: the eight placement-specific requirements, pinned exactly.
test('VR32-1: eight placements with exact requirement ids and minimum widths; hero >= 2880 (CC-OD-06)', () => {
  assert.deepEqual(MEDIA_PLACEMENTS.map((p) => [p.placementId, p.requirementId, requiredRenditionWidth(p.placementId)]), [
    ['PL-HOME-HERO-W01', 'AVK-FACE-REQ-W01', 2880],
    ['PL-HOME-SPOTLIGHT-W05', 'AVK-FACE-REQ-W05', 1536],
    ['PL-CARD-W03', 'AVK-FACE-REQ-W03', 1280],
    ['PL-CARD-W07', 'AVK-FACE-REQ-W07', 1280],
    ['PL-IDEAS-ENGINE-W13', 'AVK-FACE-REQ-W13', 1536],
    ['PL-ATLAS-WATER-001', 'AVK-FACE-REQ-WATER-001', 1280],
    ['PL-ATLAS-WATER-002', 'AVK-FACE-REQ-WATER-002', 1280],
    ['PL-ATLAS-WATER-003', 'AVK-FACE-REQ-WATER-003', 1280],
  ])
  assert.ok(requiredRenditionWidth('PL-HOME-HERO-W01') >= 2880)
})

const board = (over = {}) => ({ sha256: 'b'.repeat(64), world: 'living-sea', boardClass: 'COMPOSITE_STORYBOARD', registerClass: 'RECOVERED_REFERENCE', provenance: { status: 'VERIFIED' }, editorialApprovalRef: 'CC-SYNTH', culturalReview: 'NOT_REQUIRED' as const, clearanceReceiptId: 'RCPT-SYNTH', ...over })

test('VR32-2: a composite board is never a placement master', () => {
  assert.deepEqual(boardAsPlacementMaster(), { ok: false, reason: 'composite-board-not-a-master' })
})

test('VR32-3: Behind-the-Worlds is fail-closed; nothing is approved today', () => {
  assert.deepEqual(Object.keys(BEHIND_THE_WORLDS_APPROVALS), [])
  assert.equal(boardForBehindTheWorlds(board()).ok, false, 'not in the approval allowlist')
  const approved = { ['b'.repeat(64)]: 'CC-SYNTH' }
  assert.deepEqual(boardForBehindTheWorlds(board(), approved), { ok: true, context: 'behind-the-worlds' })
  for (const [over, reason] of [
    [{ provenance: { status: 'UNKNOWN', c2pa: 'DECLARED_UNVERIFIED' } }, 'provenance-unverified'],
    [{ culturalReview: 'REQUIRED_PENDING' }, 'cultural-review-pending'],
    [{ depictionApproval: 'BLOCKED' }, 'depiction-blocked'],
    [{ clearanceReceiptId: null }, 'no-clearance'],
    [{ boardClass: 'STANDALONE_MASTER' }, 'unknown-class'],
    [{ editorialApprovalRef: 'CC-OTHER' }, 'no-editorial-approval'],
  ] as const) assert.deepEqual(boardForBehindTheWorlds(board(over), approved), { ok: false, reason }, reason)
})

// VR32-R: every one of the 41 actual RI images is refused (env-gated; StudioK intake register CSV).
const CSV = process.env.STUDIOK_RI13_REGISTER
test('VR32-R: all 41 recovered RI images are refused for Behind-the-Worlds today', { skip: !CSV || !existsSync(String(CSV)) }, () => {
  const rows = readFileSync(String(CSV), 'utf8').trim().split('\n').slice(1)
  assert.equal(rows.length, 41)
  for (const r of rows) {
    const sha = (r.match(/[0-9a-f]{64}/) ?? [''])[0]
    assert.equal(boardForBehindTheWorlds(board({ sha256: sha, provenance: { status: 'UNKNOWN' }, editorialApprovalRef: null, clearanceReceiptId: null })).ok, false)
  }
})
