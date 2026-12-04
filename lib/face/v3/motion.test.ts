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
test('KRM-1: delay = rest of the ~33 ms budget from the LATER of frame timestamp and request time, clamped to [0, frame]', () => {
  assert.equal(MOTION_FRAME_MS, 1000 / 30)
  assert.equal(motionFrameDelay(1000, 900, 1000), MOTION_FRAME_MS) // normal: timestamp after request
  assert.ok(Math.abs(motionFrameDelay(1000, 900, 1004) - (MOTION_FRAME_MS - 4)) < 1e-9)
  // stale timestamp (frame began 16 ms before the request): anchored at the request, never shortened by the stale gap
  assert.ok(Math.abs(motionFrameDelay(984, 1000, 1001) - (MOTION_FRAME_MS - 1)) < 1e-9)
  assert.equal(motionFrameDelay(1000, 900, 1100), 0)
  assert.equal(motionFrameDelay(1000, 900, 990), MOTION_FRAME_MS) // skew never extends past one frame
  assert.equal(motionFrameDelay(NaN, NaN, 5), MOTION_FRAME_MS)
  assert.ok(Math.abs(motionFrameDelay(NaN, 1000, 1010) - (MOTION_FRAME_MS - 10)) < 1e-9)
})

test('KRM-2: simulated vsync trace (60 Hz) with in-frame service: between 20 (K-RM floor) and 30 requests/s, gaps >= one budget', () => {
  // Chromium model from the J03 trace: a request made before the current frame has rendered is served in that
  // frame with the frame's BEGIN time; otherwise at the next frame. Rendering happens 4 ms into each frame.
  const f = 1000 / 60
  for (const inFrameWindow of [0, 4, 8, 12]) {
    let reqAt = 0; let requestedAt = 0; const reqs: number[] = []
    for (let i = 0; i < 400; i++) {
      const frameBegin = Math.floor(reqAt / f) * f
      const servedInFrame = reqAt - frameBegin < inFrameWindow
      const ts = servedInFrame ? frameBegin : frameBegin + f
      const cbAt = servedInFrame ? reqAt : ts
      const afterPaint = cbAt + 1.5
      reqAt = afterPaint + motionFrameDelay(ts, requestedAt, afterPaint)
      requestedAt = reqAt
      reqs.push(reqAt)
    }
    const gaps = reqs.slice(1).map((r, k) => r - reqs[k]!)
    const rate = (reqs.length - 1) / ((reqs.at(-1)! - reqs[0]!) / 1000)
    assert.ok(Math.min(...gaps) >= MOTION_FRAME_MS - 1e-6, `window ${inFrameWindow}: min gap ${Math.min(...gaps)}`)
    assert.ok(rate <= 30.0001 && rate >= 20, `window ${inFrameWindow}: rate ${rate}`)
  }
})
