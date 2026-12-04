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
 * Measured from the REAL paint start (performance.now() at callback entry), never from the rAF timestamp:
 * Chromium may run a callback requested mid-frame within the current frame and pass that frame's begin time,
 * up to one frame earlier than the request. Budgeting from it shortened every other wait (~40 requests/s).
 * Measured from the real paint start, consecutive requests are at least MOTION_FRAME_MS apart (<= 30/s).
 */
export function motionFrameDelay(paintStartedAt: number, nowReal: number, frameMs: number = MOTION_FRAME_MS): number {
  if (!Number.isFinite(paintStartedAt) || !Number.isFinite(nowReal)) return frameMs
  return Math.min(frameMs, Math.max(0, frameMs - (nowReal - paintStartedAt)))
}
