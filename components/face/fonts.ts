// AVK-FACE-V2-C02-3/9: Face V2 typography, self-hosted at build time by next/font (no font CDN, G05 risk X-2).
//
// Display serif: Cormorant Garamond (G05 D-12), only the weights the Face CSS uses (500 headings, 600 brand).
// Body/UI and mono: the Geist Sans / Geist Mono faces the root layout ALREADY loads for every page
// (--font-geist-sans / --font-geist-mono). G05 specified Inter / JetBrains Mono; reusing Geist removes
// ~110 KB of extra font downloads and was the main Lighthouse LCP render delay (C02-9 performance pass).
// Recorded as a design deviation for owner review (C02-I).
import { Cormorant_Garamond } from 'next/font/google'

export const faceSerif = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600'],
  variable: '--face-font-serif',
  display: 'swap',
})

export const faceFontVariables = faceSerif.variable
