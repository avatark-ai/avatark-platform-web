import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MOTION_ATTR, MOTION_FRAME_MS, MOTION_TOGGLE_COPY, isMotionReduced, motionFrameDelay, nextChoice } from './motion.ts'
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

// AVK-FACE-V3-FINAL-02B J04 (OBS-KRM): the hero budget is measured from the real paint start.
test('KRM-1: frame delay is the rest of the ~33 ms budget from the REAL paint start, clamped to [0, frame]', () => {
  assert.equal(MOTION_FRAME_MS, 1000 / 30)
  assert.equal(motionFrameDelay(1000, 1000), MOTION_FRAME_MS)
  assert.ok(Math.abs(motionFrameDelay(1000, 1004) - (MOTION_FRAME_MS - 4)) < 1e-9)
  assert.equal(motionFrameDelay(1000, 1100), 0)
  assert.equal(motionFrameDelay(1000, 990), MOTION_FRAME_MS) // clock skew never extends past one frame
  assert.equal(motionFrameDelay(NaN, 5), MOTION_FRAME_MS)
})
test('KRM-2: consecutive requests are >= one budget apart regardless of a stale frame timestamp (simulated trace)', () => {
  // Reproduce the J03 trace: callbacks often run within the frame whose begin time precedes the request.
  let real = 0; let reqAt = 0; const reqs: number[] = []; const frame = 1000 / 60
  for (let i = 0; i < 300; i++) {
    const callbackAt = i % 2 ? reqAt : Math.ceil(reqAt / frame) * frame // alternately served in-frame / at next vsync
    real = callbackAt
    const paintStartedAt = real
    real += 1.5 // paint
    reqAt = real + motionFrameDelay(paintStartedAt, real)
    reqs.push(reqAt)
  }
  const gaps = reqs.slice(1).map((r, i) => r - reqs[i]!)
  assert.ok(Math.min(...gaps) >= MOTION_FRAME_MS - 1e-6, `min gap ${Math.min(...gaps)}`)
  const perSecond = (reqs.length - 1) / ((reqs.at(-1)! - reqs[0]!) / 1000)
  assert.ok(perSecond <= 30.0001 && perSecond >= 20, `rate ${perSecond}`)
})
