// AVK-FACE-V3-FINAL-02A H05: where each of the four G05 visitor pathways leads (same-origin Face routes only).
// AVK-FACE-V31-OWNER-REVIEW-01 OR17: Create leads to Watch (now a primary destination; the DT4M media surface) and
// Participate to Play (journeys and games), instead of looping back to the Ecosystem page that lists them.
// Pure module: node --test safe.
export const PATHWAY_HREFS: Readonly<Record<string, string>> = Object.freeze({
  Explore: '/worlds',
  Understand: '/ideas',
  Create: '/watch',
  Participate: '/play',
})

/**
 * OR17: each pillar's pathway into the product, to an existing same-origin Face destination only (K-XLINK: no
 * other product host is linked). Labels are the existing destination names; no new claim is made about a
 * platform. WorldK, the convergence layer, leads to Living Worlds.
 */
export const PILLAR_PATHWAYS: Readonly<Record<string, { readonly href: string; readonly label: string }>> = Object.freeze({
  DT4H: { href: '/my-journey', label: 'My Journey' },
  DT4I: { href: '/ideas', label: 'Ideas & Research' },
  DT4M: { href: '/watch', label: 'Watch' },
  DT4C: { href: '/play', label: 'Play' },
  WorldK: { href: '/worlds', label: 'Living Worlds' },
})
