'use client'

// AVK-FACE-V2-C02-5: ambient threshold animation (decorative, aria-hidden).
// Fixes G05 risk X-11: exactly ONE requestAnimationFrame loop per mount, cancelled on unmount; paused while
// the canvas is off-screen or the tab is hidden; `prefers-reduced-motion: reduce` draws a single static
// frame and never starts the loop (and reacts if the preference changes). No audio exists, so no sound
// control is offered (G05's "ambient sound" was simulated).
//
// AVK-FACE-V2-VP01-E performance pass (measured in VP01-C: on `/` the single full-resolution canvas kept a
// 4x-throttled mobile main thread busy for almost the whole first 2 s):
//   * two layers: the static scene (sky, glow, tree lines) is painted once per size change into its own
//     canvas; the motion layer is transparent and only redraws the river and motes. No per-frame full-bitmap
//     blit any more.
//   * backing-store density is capped: static layer DPR <= 1.5, motion layer DPR 1. The scene is soft
//     gradients and 1-2 px light, so higher density costs fill-rate and memory without visible gain.
//   * the motion layer redraws at ~30 fps and requests an animation frame only when it will draw (ambient
//     drift does not need 60 fps).
//   * the loop starts only after the page has loaded and the browser is idle, so it never competes with
//     hydration or the LCP paint; the static scene is painted immediately.
//   * size changes are observed on the element (ResizeObserver) and coalesced to one repaint per frame;
//     an unchanged size (e.g. a mobile URL bar showing or hiding) does not reallocate the bitmaps.
import { useEffect, useRef } from 'react'
import { MOTION_ATTR, MOTION_FRAME_MS, isMotionReduced, motionFrameDelay } from '@/lib/face/v3/motion'

const STATIC_MAX_DPR = 1.5
const MOTION_DPR = 1
const MAX_PIXELS = 4_000_000
const FRAME_MS = MOTION_FRAME_MS

function densityFor(w: number, h: number, maxDpr: number): number {
  // Also cap the bitmap at ~4 MP (C02-9): an unusually tall element (e.g. a full-page capture) must not
  // allocate a giant bitmap.
  return Math.max(0.25, Math.min(window.devicePixelRatio || 1, maxDpr, Math.sqrt(MAX_PIXELS / Math.max(1, w * h))))
}

function size(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, w: number, h: number, maxDpr: number) {
  const dpr = densityFor(w, h, maxDpr)
  canvas.width = Math.round(w * dpr)
  canvas.height = Math.round(h * dpr)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
}

function paintScene(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, '#0f2420')
  g.addColorStop(0.55, '#0b1a16')
  g.addColorStop(1, '#070d0b')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  // Dawn glow
  const glow = ctx.createRadialGradient(w * 0.72, h * 0.28, 0, w * 0.72, h * 0.28, Math.max(w, h) * 0.6)
  glow.addColorStop(0, 'rgba(230,184,106,0.22)')
  glow.addColorStop(1, 'rgba(230,184,106,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)
  // Tree line silhouettes
  for (let layer = 0; layer < 3; layer++) {
    const base = h * (0.5 + layer * 0.08)
    ctx.fillStyle = ['rgba(18,40,32,0.85)', 'rgba(12,30,24,0.9)', 'rgba(8,20,16,0.95)'][layer]
    ctx.beginPath()
    ctx.moveTo(0, h)
    for (let x = 0; x <= w; x += 12) {
      const y = base - Math.abs(Math.sin(x * 0.013 + layer * 1.7)) * (40 + layer * 18) - Math.sin(x * 0.051 + layer) * 8
      ctx.lineTo(x, y)
    }
    ctx.lineTo(w, h)
    ctx.closePath()
    ctx.fill()
  }
}

function paintMotion(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  ctx.clearRect(0, 0, w, h)
  // River: flowing light lines
  ctx.lineWidth = 1.2
  for (let i = 0; i < 9; i++) {
    const y0 = h * 0.76 + i * 9
    ctx.strokeStyle = `rgba(127,179,168,${0.08 + (i % 3) * 0.05})`
    ctx.beginPath()
    for (let x = 0; x <= w; x += 8) {
      const y = y0 + Math.sin(x * 0.012 + t * (0.6 + i * 0.05) + i) * (4 + i * 0.6)
      if (x === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  // Drifting motes
  for (let i = 0; i < 24; i++) {
    const x = ((i * 97 + t * 14 * (1 + (i % 4) * 0.3)) % (w + 40)) - 20
    const y = h * 0.25 + ((i * 53) % (h * 0.5)) + Math.sin(t + i) * 6
    ctx.fillStyle = `rgba(244,241,234,${0.06 + (i % 5) * 0.03})`
    ctx.beginPath()
    ctx.arc(x, y, 1 + (i % 3) * 0.6, 0, Math.PI * 2)
    ctx.fill()
  }
}

export function ThresholdCanvas({ className }: { className?: string }) {
  const sceneRef = useRef<HTMLCanvasElement>(null)
  const motionRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const scene = sceneRef.current
    const motion = motionRef.current
    if (!scene || !motion) return
    const sctx = scene.getContext('2d')
    const mctx = motion.getContext('2d')
    if (!sctx || !mctx) return

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    let raf = 0
    let visible = true
    let ready = false // set once the page has loaded and the browser is idle
    let t = 0
    let last = 0
    let w = 0
    let h = 0

    // AVK-FACE-V3-ENG-02: the user-level toggle (attribute on <html>) also stops the loop; the OS preference wins.
    const reduced = () => isMotionReduced(mq.matches, document.documentElement.getAttribute(MOTION_ATTR))
    const setMotionAttr = () => {
      const m = reduced() ? 'static' : 'animated'
      scene.dataset.motion = m
      motion.dataset.motion = m
    }

    // One frame is requested only when one will be drawn: after drawing, wait out the rest of the ~33 ms
    // budget with a timer, then ask for the next animation frame. (A loop that requested every vsync and
    // skipped half still made the browser produce and composite a frame each time -- VP01-D profile.)
    let timer = 0
    let requestedAt = -Infinity // real time the pending loop frame was requested
    const loop = (now: number) => {
      raf = 0
      // FINAL-02B J04 (OBS-KRM): `now` is the frame's begin time, which can precede even this frame's request
      // by up to one frame; the budget is anchored at the later of the two (motionFrameDelay), so a stale
      // timestamp no longer shortens the wait (~40 requests/s before; FINAL-02B J03 report).
      const anchorRequestedAt = requestedAt
      // Advance by real elapsed time (clamped) so drift speed is frame-rate independent.
      t += last ? Math.min(now - last, 100) / 1000 : 0
      last = now
      paintMotion(mctx, w, h, t)
      timer = window.setTimeout(() => {
        timer = 0
        requestedAt = performance.now()
        raf = requestAnimationFrame(loop)
      }, motionFrameDelay(now, anchorRequestedAt, performance.now(), FRAME_MS))
    }
    const stop = () => {
      if (raf) cancelAnimationFrame(raf)
      if (timer) clearTimeout(timer)
      raf = 0
      timer = 0
      last = 0
    }
    const start = () => {
      if (raf || timer || !ready || reduced() || !visible || document.hidden) return
      requestedAt = performance.now()
      raf = requestAnimationFrame(loop)
    }
    const repaint = (force: boolean) => {
      const nw = scene.clientWidth
      const nh = scene.clientHeight
      if (!force && nw === w && nh === h) return
      w = nw
      h = nh
      size(scene, sctx, w, h, STATIC_MAX_DPR)
      size(motion, mctx, w, h, MOTION_DPR)
      paintScene(sctx, w, h)
      paintMotion(mctx, w, h, t)
    }

    let pending = 0
    const ro = new ResizeObserver(() => {
      if (pending) return
      pending = requestAnimationFrame(() => {
        pending = 0
        repaint(false)
      })
    })
    ro.observe(scene)

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible) start()
      else stop()
    })
    io.observe(scene)

    const onVisibility = () => (document.hidden ? stop() : start())
    const onMotionPref = () => {
      setMotionAttr()
      stop()
      paintMotion(mctx, w, h, t)
      start()
    }
    document.addEventListener('visibilitychange', onVisibility)
    mq.addEventListener('change', onMotionPref)
    const userPref = new MutationObserver(onMotionPref)
    userPref.observe(document.documentElement, { attributes: true, attributeFilter: [MOTION_ATTR] })

    setMotionAttr()
    repaint(true)

    // Defer the animation until after load + idle so it never competes with hydration or the LCP paint.
    type IdleWindow = Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void }
    const iw = window as IdleWindow
    let idleId = 0
    let idleTimer = 0
    const begin = () => {
      ready = true
      start()
    }
    const schedule = () => {
      if (iw.requestIdleCallback) idleId = iw.requestIdleCallback(begin, { timeout: 1500 })
      else idleTimer = window.setTimeout(begin, 200)
    }
    if (document.readyState === 'complete') schedule()
    else window.addEventListener('load', schedule, { once: true })

    return () => {
      stop()
      if (pending) cancelAnimationFrame(pending)
      if (idleId && iw.cancelIdleCallback) iw.cancelIdleCallback(idleId)
      if (idleTimer) clearTimeout(idleTimer)
      window.removeEventListener('load', schedule)
      ro.disconnect()
      io.disconnect()
      userPref.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      mq.removeEventListener('change', onMotionPref)
    }
  }, [])

  return (
    <>
      <canvas ref={sceneRef} className={className} aria-hidden="true" />
      <canvas ref={motionRef} className={className} aria-hidden="true" />
    </>
  )
}
