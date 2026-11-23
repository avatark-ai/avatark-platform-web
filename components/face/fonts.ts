// AVK-FACE-V2-C02-3: Face V2 typography (G05 D-12), self-hosted at build time by next/font -- no runtime
// request to a font CDN (G05 risk X-2). Exposed as CSS variables consumed by components/face/face.css.
import { Cormorant_Garamond, Inter, JetBrains_Mono } from 'next/font/google'

export const faceSerif = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--face-font-serif',
  display: 'swap',
})

export const faceSans = Inter({
  subsets: ['latin'],
  variable: '--face-font-sans',
  display: 'swap',
})

export const faceMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--face-font-mono',
  display: 'swap',
  preload: false,
})

export const faceFontVariables = `${faceSerif.variable} ${faceSans.variable} ${faceMono.variable}`
