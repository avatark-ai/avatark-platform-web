// AVK-FACE-V2-C02-4: decorative, procedural world art. No imagery exists that is cleared for public use
// (C01-D §5: every candidate asset is NOT CLEARED), so each world gets an abstract CSS composition from
// the Face palette. It is aria-hidden and never presented as a depiction of the world.
import type { CSSProperties } from 'react'
import type { WorldCode } from '@/lib/face/registry/catalogue'

const A = ['rgba(230,184,106,0.42)', 'rgba(127,179,168,0.42)', 'rgba(196,144,110,0.38)', 'rgba(150,170,210,0.36)', 'rgba(170,200,120,0.36)']
const B = ['rgba(127,179,168,0.32)', 'rgba(230,184,106,0.28)', 'rgba(120,150,200,0.3)', 'rgba(200,150,170,0.28)', 'rgba(110,170,140,0.3)']
const C = ['#163126', '#1a2a3a', '#2a2418', '#1f2433', '#1d2b1f', '#2b1f2a']

export function worldArtStyle(code: WorldCode): CSSProperties {
  const n = Number(code.slice(1))
  return {
    ['--art-a' as string]: A[n % A.length],
    ['--art-b' as string]: B[(n * 3) % B.length],
    ['--art-c' as string]: C[(n * 5) % C.length],
    ['--art-x' as string]: `${20 + ((n * 37) % 60)}%`,
    ['--art-y' as string]: `${10 + ((n * 23) % 40)}%`,
    ['--art-angle' as string]: `${90 + ((n * 29) % 90)}deg`,
  }
}

export function WorldArt({ code, variant, showCode = true }: { code: WorldCode; variant?: 'tall' | 'hero'; showCode?: boolean }) {
  return (
    <div className={`face-art${variant ? ` face-art--${variant}` : ''}`} style={worldArtStyle(code)} aria-hidden="true">
      {showCode ? <span className="face-art__code">{code}</span> : null}
    </div>
  )
}
