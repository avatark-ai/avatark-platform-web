import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  INITIAL_JOURNEY_STATE, applyCheckpoints, consumeDestination, navigateAway, requestDestination, transitionIdentity,
  validDestination, visibleCheckpoints, type CheckpointSummary,
} from './continuity.ts'

const cp: CheckpointSummary[] = [{ worldSlug: 'living-forest', placeLabel: 'Sample place (fixture)', savedAtIso: '2026-11-19T18:30:00.000Z' }]
const alice = transitionIdentity(INITIAL_JOURNEY_STATE, { status: 'authenticated-returning', subject: 'sub-a', checkpoints: cp })

test('C-1: destinations are WorldK slugs; unknown, malformed and external values are rejected (never fall back)', () => {
  for (const s of ['living-forest', 'living-sun']) assert.equal(validDestination(s), s)
  for (const s of ['W01', 'living-atlantis', 'Living-Forest', 'living-forest/', 'https://evil.test', '//x', '', null, {}, ' living-forest', 'a'.repeat(65)]) {
    assert.equal(validDestination(s), null, String(s))
  }
})

test('C-2: an unknown destination is refused with a message AND clears the earlier valid one (stale prevention)', () => {
  const a = requestDestination(alice, 'living-sea')
  assert.equal(a.ok && a.state.pendingDestination, 'living-sea')
  const b = requestDestination(a.state, 'W99')
  assert.equal(b.ok, false)
  assert.equal(b.state.pendingDestination, null)
  assert.match((b as { message: string }).message, /not one of the fifteen/)
})

test('C-3: ordinary navigation drops the destination and keeps checkpoints (ENG-FACE-02/06)', () => {
  const s = requestDestination(alice, 'living-sea').state
  const n = navigateAway(s)
  assert.equal(n.pendingDestination, null)
  assert.deepEqual(n.checkpoints, cp)
  assert.equal(navigateAway(n), n, 'idempotent')
})

test('C-4: a destination is consumed once, and only for an authenticated visitor', () => {
  const s = requestDestination(alice, 'living-sea').state
  const r = consumeDestination(s)
  assert.equal(r.destination, 'living-sea')
  assert.equal(consumeDestination(r.state).destination, null)
  const anon = requestDestination(INITIAL_JOURNEY_STATE, 'living-sea').state
  assert.equal(consumeDestination(anon).destination, null)
})

test('C-5: anonymous, logout, expiry and unknown identity show nothing personal', () => {
  for (const status of ['anonymous', 'session-expired', 'unknown'] as const) {
    const s = transitionIdentity(requestDestination(alice, 'living-sea').state, { status })
    assert.deepEqual(visibleCheckpoints(s), [])
    assert.deepEqual(s.checkpoints, [])
    assert.equal(s.pendingDestination, null)
    assert.equal(s.subject, null)
  }
})

test('C-6: authenticated-empty stays empty; returning shows sanitised checkpoints only', () => {
  const empty = transitionIdentity(INITIAL_JOURNEY_STATE, { status: 'authenticated-empty', subject: 'sub-a', checkpoints: cp })
  assert.equal(empty.status, 'authenticated-empty')
  assert.deepEqual(visibleCheckpoints(empty), [])
  const dirty = transitionIdentity(INITIAL_JOURNEY_STATE, {
    status: 'authenticated-returning', subject: 'sub-a',
    checkpoints: [...cp, { worldSlug: 'W01', placeLabel: 'x', savedAtIso: '2026-01-01T00:00:00Z' }, { worldSlug: 'living-sea', placeLabel: '', savedAtIso: 'nope' }],
  })
  assert.deepEqual(visibleCheckpoints(dirty), cp)
  const allBad = transitionIdentity(INITIAL_JOURNEY_STATE, { status: 'authenticated-returning', subject: 'sub-a', checkpoints: [{ worldSlug: 'nope', placeLabel: 'x', savedAtIso: 'x' }] })
  assert.equal(allBad.status, 'authenticated-empty')
})

test('C-7: identity switch A -> B (no anonymous step) inherits nothing from A', () => {
  const withDest = requestDestination(alice, 'living-sea').state
  const bob = transitionIdentity(withDest, { status: 'authenticated-empty', subject: 'sub-b' })
  assert.equal(bob.subject, 'sub-b')
  assert.equal(bob.pendingDestination, null)
  assert.deepEqual(bob.checkpoints, [])
  const sameRefresh = transitionIdentity(withDest, { status: 'authenticated-returning', subject: 'sub-a', checkpoints: cp })
  assert.equal(sameRefresh.pendingDestination, 'living-sea', 'same subject refresh keeps the flow')
})

test('C-8: an "authenticated" transition with no subject is treated as unknown', () => {
  const s = transitionIdentity(alice, { status: 'authenticated-returning', subject: '', checkpoints: cp })
  assert.equal(s.status, 'unknown')
  assert.deepEqual(visibleCheckpoints(s), [])
})

test('C-9: checkpoints from a stale generation or another subject are discarded', () => {
  const g = alice.generation
  const bob = transitionIdentity(alice, { status: 'authenticated-empty', subject: 'sub-b' })
  assert.equal(applyCheckpoints(bob, g, 'sub-a', cp), bob, 'late response for A after switch to B')
  assert.equal(applyCheckpoints(bob, bob.generation, 'sub-a', cp), bob, 'wrong subject')
  const applied = applyCheckpoints(bob, bob.generation, 'sub-b', cp)
  assert.deepEqual(visibleCheckpoints(applied), cp)
  const out = transitionIdentity(applied, { status: 'anonymous' })
  assert.equal(applyCheckpoints(out, out.generation, 'sub-b', cp), out, 'nothing applies after logout')
})
