import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MOTION_ATTR, MOTION_TOGGLE_COPY, isMotionReduced, nextChoice } from './motion.ts'
import { PLACEHOLDER_LABEL } from './assets.ts'
import { V3_COPY, W05_EXPERIENCE_SUBTITLE, splitHeadline } from './copy.ts'

test('M-1: the OS reduced-motion preference always wins; the user toggle can only reduce', () => {
  assert.equal(isMotionReduced(true, 'on'), true)
  assert.equal(isMotionReduced(true, null), true)
  assert.equal(isMotionReduced(false, 'off'), true)
  assert.equal(isMotionReduced(false, 'on'), false)
  assert.equal(isMotionReduced(false, null), false)
  assert.equal(isMotionReduced(false, 'garbage'), false)
})

test('M-2: toggle cycles off <-> on; unknown state starts by reducing', () => {
  assert.equal(nextChoice(null), 'off')
  assert.equal(nextChoice('off'), 'on')
  assert.equal(nextChoice('on'), 'off')
  assert.equal(MOTION_ATTR, 'data-face-motion')
  assert.equal(MOTION_TOGGLE_COPY.status, 'PROVISIONAL_PENDING_DESIGN_AUTHORITY')
})

test('E-1: hero split keeps CPY-HERO-02 text exactly', () => {
  const [a, b] = splitHeadline(V3_COPY['CPY-HERO-02'])
  assert.deepEqual([a, b], ['The world is not finished.', 'Neither are we.'])
  assert.equal(`${a} ${b}`, V3_COPY['CPY-HERO-02'])
  assert.deepEqual(splitHeadline('One sentence'), ['One sentence', null])
})

test('E-2: W05 subtitle is a subtitle only; placeholder label carries no internal process wording', () => {
  assert.equal(W05_EXPERIENCE_SUBTITLE, 'Between Heartbeats')
  assert.ok(V3_COPY['CPY-W05-01'].startsWith(`Living Symphony — ${W05_EXPERIENCE_SUBTITLE}`))
  assert.doesNotMatch(PLACEHOLDER_LABEL, /StudioK|clear|receipt|WorldK/i)
})
