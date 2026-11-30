'use client'

// AVK-FACE-V3-ENG-02 (E02-07): user-level "Reduce motion" toggle. In-memory only (lib/face/v3/motion.ts).
// aria-pressed reflects the effective state; when the OS already requests reduced motion the control is shown
// pressed and disabled, because the system preference cannot be overridden from the page.
import { useEffect, useState } from 'react'
import { MOTION_ATTR, MOTION_TOGGLE_COPY, isMotionReduced, nextChoice } from '@/lib/face/v3/motion'

export function MotionToggle() {
  const [system, setSystem] = useState(false)
  const [choice, setChoice] = useState<string | null>(null)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setSystem(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  const reduced = isMotionReduced(system, choice)
  return (
    <button
      type="button"
      className="face-v3-motion"
      aria-pressed={reduced}
      disabled={system}
      title={system ? 'Your device is set to reduce motion' : undefined}
      onClick={() => {
        const next = nextChoice(document.documentElement.getAttribute(MOTION_ATTR))
        document.documentElement.setAttribute(MOTION_ATTR, next)
        setChoice(next)
      }}
    >
      {MOTION_TOGGLE_COPY.label}
    </button>
  )
}
