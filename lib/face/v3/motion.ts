// AVK-FACE-V3-ENG-02 (E02-07, G05 ENG-FACE-05): user-level motion preference.
// The choice lives ONLY in memory, as an attribute on <html>, for the current page view. Nothing is persisted
// in the browser (K-STORE / passport.test.ts J-3: Face keeps no client-side storage of any kind). The system preference always wins: a visitor whose OS
// asks for reduced motion is never animated, whatever the toggle says.
// Pure module: node --test safe.
export const MOTION_ATTR = 'data-face-motion'
export type UserMotionChoice = 'on' | 'off'

/** Copy is PROVISIONAL and neutral, pending design-authority approval (V3-OD-06 family). */
export const MOTION_TOGGLE_COPY = Object.freeze({ label: 'Reduce motion', status: 'PROVISIONAL_PENDING_DESIGN_AUTHORITY' as const })

export function isMotionReduced(systemPrefersReduced: boolean, userChoice: string | null | undefined): boolean {
  return systemPrefersReduced || userChoice === 'off'
}

export function nextChoice(current: string | null | undefined): UserMotionChoice {
  return current === 'off' ? 'on' : 'off'
}

/** Target interval of the hero motion layer (~30 fps). */
export const MOTION_FRAME_MS = 1000 / 30

/**
 * AVK-FACE-V3-FINAL-02B J04 (OBS-KRM): how long to wait before requesting the next animation frame.
 * Chromium may run a callback requested mid-frame within the current frame and pass that frame's BEGIN time,
 * which can precede the request itself by up to one frame. Budgeting from that stale timestamp cut every other
 * wait short (~40 requests/s instead of ~30). The budget is therefore anchored at the LATER of the frame
 * timestamp and the moment the frame was requested: a stale timestamp can no longer shorten the wait, while a
 * normal (vsync-aligned) timestamp keeps the original ~30 fps cadence. (Anchoring at the callback's own start
 * instead -- iteration 1, cacea19 -- made requests just miss the next vsync and dropped the cadence to ~22 fps.)
 */
export function motionFrameDelay(frameTimestamp: number, requestedAt: number, nowReal: number, frameMs: number = MOTION_FRAME_MS): number {
  const anchor = Math.max(Number.isFinite(frameTimestamp) ? frameTimestamp : -Infinity, Number.isFinite(requestedAt) ? requestedAt : -Infinity)
  if (!Number.isFinite(anchor) || !Number.isFinite(nowReal)) return frameMs
  return Math.min(frameMs, Math.max(0, frameMs - (nowReal - anchor)))
}
