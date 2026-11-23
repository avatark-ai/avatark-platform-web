'use client'

// AVK-FACE-V2-C02-5: ambient threshold animation (decorative, aria-hidden).
// Fixes G05 risk X-11: exactly ONE requestAnimationFrame loop per mount, cancelled on unmount; paused while
// the canvas is off-screen or the tab is hidden; `prefers-reduced-motion: reduce` draws a single static
// frame and never starts the loop (and reacts if the preference changes). No audio exists, so no sound
// control is offered (G05's "ambient sound" was simulated).
import { useEffect, useRef } from 'react'

export function ThresholdCanvas({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    let raf = 0
    let visible = true
    let t = 0
    let w = 0
    let h = 0

    const resize = () => {
      w = canvas.clientWidth
      h = canvas.clientHeight
      // Cap the backing store at ~4 MP (C02-9): an unusually tall viewport (e.g. a full-page capture)
      // must not allocate a giant bitmap twice (visible + cached static layer).
      const MAX_PIXELS = 4_000_000
      const dpr = Math.max(0.25, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / Math.max(1, w * h))))
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    // Static layers (sky, glow, tree lines) are painted once per resize into an offscreen canvas; each
    // frame only blits it and draws the moving river and motes (C02-9 performance pass).
    let bg: HTMLCanvasElement | null = null
    const paintStatic = () => {
      bg = document.createElement('canvas')
      bg.width = canvas.width
      bg.height = canvas.height
      const b = bg.getContext('2d')
      if (!b) { bg = null; return }
      b.setTransform(canvas.width / Math.max(w, 1), 0, 0, canvas.height / Math.max(h, 1), 0, 0)
      paintBackground(b)
    }
    const paintBackground = (ctx: CanvasRenderingContext2D) => {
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

    const draw = () => {
      if (bg) {
        ctx.save()
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.drawImage(bg, 0, 0)
        ctx.restore()
      } else {
        paintBackground(ctx)
      }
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

    const loop = () => {
      t += 0.016
      draw()
      raf = requestAnimationFrame(loop)
    }
    const stop = () => {
      if (raf) cancelAnimationFrame(raf)
      raf = 0
    }
    const start = () => {
      if (raf || mq.matches || !visible || document.hidden) return
      raf = requestAnimationFrame(loop)
    }
    const refresh = () => {
      stop()
      resize()
      paintStatic()
      draw()
      start()
    }

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible) start()
      else stop()
    })
    io.observe(canvas)
    const onVisibility = () => (document.hidden ? stop() : start())
    document.addEventListener('visibilitychange', onVisibility)
    mq.addEventListener('change', refresh)
    window.addEventListener('resize', refresh)
    canvas.dataset.motion = mq.matches ? 'static' : 'animated'
    refresh()

    return () => {
      stop()
      io.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      mq.removeEventListener('change', refresh)
      window.removeEventListener('resize', refresh)
    }
  }, [])

  return <canvas ref={ref} className={className} aria-hidden="true" />
}
