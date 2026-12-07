// AVK-FACE-V2-C02-3: inline SVG icon set (replaces G05's Font Awesome CDN, risk X-2). Decorative by
// default (aria-hidden); a meaningful icon must be paired with visible text.
import type { SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement>
const base = (props: IconProps) => ({
  width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6,
  strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true, focusable: false, ...props,
})

export const IconWorlds = (p: IconProps) => (
  <svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z" /></svg>
)
export const IconWatch = (p: IconProps) => (
  <svg {...base(p)}><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m10 9.5 5 2.5-5 2.5v-5Z" /></svg>
)
export const IconPlay = (p: IconProps) => (
  <svg {...base(p)}><path d="M7 9h4M9 7v4M15.5 9.5h.01M17.5 11.5h.01" /><path d="M6.5 5h11A3.5 3.5 0 0 1 21 8.5v5.8a2.7 2.7 0 0 1-4.9 1.6L15 14H9l-1.1 1.9A2.7 2.7 0 0 1 3 14.3V8.5A3.5 3.5 0 0 1 6.5 5Z" /></svg>
)
export const IconDiscover = (p: IconProps) => (
  <svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" /></svg>
)
export const IconJourney = (p: IconProps) => (
  <svg {...base(p)}><circle cx="6" cy="18" r="2" /><circle cx="18" cy="6" r="2" /><path d="M8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7" /></svg>
)
export const IconUser = (p: IconProps) => (
  <svg {...base(p)}><circle cx="12" cy="8.5" r="3.5" /><path d="M5 20a7 7 0 0 1 14 0" /></svg>
)
export const IconSearch = (p: IconProps) => (
  <svg {...base(p)}><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></svg>
)
export const IconChevron = (p: IconProps) => (
  <svg {...base(p)}><path d="m9 6 6 6-6 6" /></svg>
)
export const IconExternal = (p: IconProps) => (
  <svg {...base(p)}><path d="M14 5h5v5M19 5l-8 8M18 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4" /></svg>
)
export const IconInfo = (p: IconProps) => (
  <svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>
)

// AVK-FACE-V3-ENG-01: Ideas & Research and Ecosystem destinations (inline, no icon CDN; G05 ENG-FACE-10).
export const IconIdeas = (p: IconProps) => (
  <svg {...base(p)}><path d="M5 4.5h9a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3V4.5Z" /><path d="M5 17a3 3 0 0 1 3-3h9M9 8h5" /></svg>
)
export const IconEcosystem = (p: IconProps) => (
  <svg {...base(p)}><circle cx="12" cy="12" r="2.5" /><circle cx="5" cy="6" r="2" /><circle cx="19" cy="6" r="2" /><circle cx="5" cy="18" r="2" /><circle cx="19" cy="18" r="2" /><path d="m7 7.3 3 3M17 7.3l-3 3M7 16.7l3-3M17 16.7l-3-3" /></svg>
)

export const NAV_ICONS = {
  discover: IconDiscover,
  worlds: IconWorlds,
  watch: IconWatch,
  ideas: IconIdeas,
  ecosystem: IconEcosystem,
  journey: IconJourney,
} as const
