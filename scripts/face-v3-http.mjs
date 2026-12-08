// AVK-FACE-V3-FINAL-02A pin moves (owner OA-2/OA-4, equal strictness, nothing removed): H-5a CPY-HERO-03; H-5b CTA text; H-7a requires 'ArenaK · Continuum' and WorldK (strengthened).
// AVK-FACE-V3-ENG-01: HTTP-level regression for the Face V3 consumer surfaces against a running `next start`.
// NOT a browser test: it checks server-rendered HTML, status codes and headers only. No dependencies.
//
//   node --experimental-strip-types scripts/face-v3-http.mjs <consumerBaseUrl> <institutionalBaseUrl>
import { CONSUMER_URLS } from '../lib/release/consumerRoutes.ts'

const [consumer, institutional] = process.argv.slice(2)
if (!consumer || !institutional) {
  console.error('usage: face-v3-http.mjs <consumerBaseUrl> <institutionalBaseUrl>')
  process.exit(2)
}
const results = []
const check = (id, name, ok, detail) => {
  results.push({ id, name, ok: Boolean(ok) })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  ${name}${ok || detail === undefined ? '' : `  ${JSON.stringify(detail).slice(0, 400)}`}`)
}
const get = async (base, path, init = {}) => {
  const r = await fetch(base + path, { redirect: 'manual', ...init })
  return { status: r.status, headers: r.headers, html: await r.text() }
}
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
const bodyText = (html) => decode(html.slice(html.indexOf('<body'), html.lastIndexOf('</body>')).replace(/<script\b[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '))
const hrefs = (html) => [...html.matchAll(/<a\b[^>]*\bhref="([^"]*)"/g)].map((m) => decode(m[1]))

const PAGES = ['/', ...CONSUMER_URLS.filter((u) => !u.startsWith('/auth/'))]
const pages = {}
for (const p of PAGES) pages[p] = await get(consumer, p)

// H-1 routes
const bad = PAGES.filter((p) => pages[p].status !== 200 && !(p.startsWith('/go/') && pages[p].status === 307))
check('H-1a', `every consumer page answers 200 (${PAGES.length} URLs; /go/* may redirect)`, bad.length === 0, bad.map((p) => [p, pages[p].status]))
const instLeak = []
for (const p of ['/ideas', '/platforms', '/worlds', '/my-journey']) if ((await get(institutional, p)).status !== 404) instLeak.push(p)
check('H-1b', 'the institutional (default) build serves none of the V3 consumer routes (404)', instLeak.length === 0, instLeak)
const unknown = []
for (const p of ['/worlds/w99', '/worlds/living-atlantis', '/worlds/W01', '/Ideas', '/platforms/x', '/ecosystem-v3']) {
  const s = (await get(consumer, p)).status
  if (s !== 404) unknown.push([p, s])
}
check('H-1c', 'unknown worlds and path variants fail closed with 404 (no flagship fallback)', unknown.length === 0, unknown)
// Next.js normalises a trailing slash with a same-origin 308 BEFORE the proxy (identical on the f50ed27 baseline
// for /worlds/, /watch/, /discover/); the canonical target is then subject to the exact allowlist.
const slash = await get(consumer, '/ideas/')
check('H-1c2', 'a trailing slash 308s to the exact same-origin canonical path (framework, baseline-identical)', slash.status === 308 && new URL(slash.headers.get('location') ?? '', consumer).href === `${consumer}/ideas`, [slash.status, slash.headers.get('location')])
check('H-1d', 'POST to a consumer page is 405', (await get(consumer, '/ideas', { method: 'POST' })).status === 405)
const q = await get(consumer, '/ideas?email=a@b.test&token=x')
check('H-1e', 'identity-like query keys are stripped by a 307 to the canonical URL', q.status === 307 && !/email|token/.test(q.headers.get('location') ?? ''), q.headers.get('location'))

// H-2 headers
const csp = (p) => pages[p].headers.get('content-security-policy') ?? ''
check('H-2', 'enforced consumer CSP on /, /ideas, /platforms', ['/', '/ideas', '/platforms'].every((p) => csp(p).includes("default-src 'self'")), csp('/ideas'))

// H-3 navigation
const navLabels = (html) => {
  const m = html.match(/<nav class="face-primary-nav"[\s\S]*?<\/nav>/)
  // OWNER-REVIEW-01 OR04: each link carries the full label and a concise (aria-hidden) label; the accessible name is
  // the link's aria-label, which must equal the full visible label.
  return m ? [...m[0].matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map((x) => {
    const full = (x[2].match(/<span class="face-primary-nav__full">([\s\S]*?)<\/span>/) ?? [])[1]
    const name = (x[1].match(/aria-label="([^"]*)"/) ?? [])[1]
    return full !== undefined && name !== undefined && decode(full) === decode(name) ? decode(full).trim() : `MISMATCH:${x[2]}`
  }) : []
}
// OWNER-REVIEW-01 OR03/OR08 (owner approved) supersedes the G05 five: Watch is a primary destination.
const NAV = ['Discover', 'Living Worlds', 'Watch', 'Ideas & Research', 'Ecosystem', 'My Journey']
const navBad = PAGES.filter((p) => pages[p].status === 200 && JSON.stringify(navLabels(pages[p].html)) !== JSON.stringify(NAV))
check('H-3a', 'every page shows exactly the six owner-approved primary destinations, in order', navBad.length === 0, navBad.slice(0, 5).map((p) => [p, navLabels(pages[p].html)]))
const current = (p) => (pages[p].html.match(/<nav class="face-primary-nav"[\s\S]*?<a[^>]*aria-current="page"[^>]*>[\s\S]*?<span class="face-primary-nav__full">([\s\S]*?)<\/span>/) ?? [])[1]
check('H-3b', 'aria-current marks the active destination (server render)', current('/ideas') === 'Ideas &amp; Research' && current('/platforms') === 'Ecosystem' && current('/worlds') === 'Living Worlds' && current('/watch') === 'Watch', [current('/ideas'), current('/platforms'), current('/worlds'), current('/watch')])

// H-4 K-XLINK, CDN and governance hygiene
const offOrigin = []
for (const p of PAGES) for (const h of hrefs(pages[p].html)) if (/^(https?:)?\/\//i.test(h)) offOrigin.push([p, h])
check('H-4a', 'K-XLINK: anonymous consumer pages link to no other host', offOrigin.length === 0, offOrigin.slice(0, 5))
const cdn = PAGES.filter((p) => /cdn\.tailwindcss\.com|fonts\.googleapis\.com|fonts\.gstatic\.com|font-awesome|cdnjs\.cloudflare\.com/.test(pages[p].html))
check('H-4b', 'no development CDN, external font or icon CDN (G05 ENG-FACE-10)', cdn.length === 0, cdn)
const jargon = PAGES.filter((p) => /\bG0[1-5]\b|ENG-FACE|AVK-FACE-REQ|CE0[13]|Open now|Source Binding Pending|mock data|fixture/i.test(bodyText(pages[p].html)))
check('H-4c', 'no milestone codes, requirement ids, "Open now" or mock/fixture wording in visible text (ENG-FACE-08)', jargon.length === 0, jargon)
const sample = PAGES.filter((p) => /Sample traveller|Sample place/.test(pages[p].html))
check('H-4d', 'no fixture identity or Passport sample data in the anonymous build', sample.length === 0, sample)

// H-5 home (Discover)
const home = bodyText(pages['/'].html)
const HERO = ['The Architecture of Adaptive Becoming', 'The world is not finished. Neither are we.', 'Explore worlds that remember. Understand the intelligence of nature. Discover new possibilities for human becoming.']
check('H-5a', 'G05 hero copy CPY-HERO-01..03 verbatim', HERO.every((h) => home.includes(h)))
const cta = pages['/'].html.match(/<a[^>]*href="([^"]*)"[^>]*>Discover Living Forest<\/a>/)
check('H-5b', 'CPY-HERO-04 "Discover Living Forest" opens the same-origin threshold, never WorldK', cta?.[1] === '/worlds/living-forest/threshold', cta?.[1])
// OWNER-REVIEW-01 OR09: owner-featured Forest (flagship), Symphony (spotlight), Sea, Stillness.
const featured = ['Living Forest', 'Living Sea', 'Living Symphony', 'Living Stillness']
check('H-5c', 'four owner-featured worlds present, Living Symphony spotlight with G05 premise', featured.every((n) => home.includes(n)) && home.includes('Living Symphony — Between Heartbeats portrays human life itself'))
check('H-5d', 'Watch and Play remain reachable as contextual pathways from the home page', hrefs(pages['/'].html).includes('/watch') && hrefs(pages['/'].html).includes('/play'))
check('H-5e', 'availability uses only G05 labels; Living Forest is "Protected Preview"', home.includes('Protected Preview') && home.includes('Planned Content') && !home.includes('Public Discovery '))

// H-6 Ideas & Research
const ideas = bodyText(pages['/ideas'].html)
check('H-6a', 'book: frozen title + "Manuscript In Development" + source notice; no template placeholders', ideas.includes('The Architecture of Adaptive Becoming') && ideas.includes('Manuscript In Development') && !/<VERBATIM|approved_summary|excerpt_id/.test(pages['/ideas'].html))
check('H-6b', 'Living Engine: five stages, Execution and Independent Evaluation inactive, no residuals', (ideas.match(/Inactive\./g) ?? []).length === 2 && !/0\.000|residual/i.test(ideas))
check('H-6c', 'Water Across Civilizations: three domains with classifications, all Planned Content', ['Afsluitdijk, Netherlands', 'Colorado River, United States', 'Kalpasar, India', 'Proposed Infrastructure'].every((t) => ideas.includes(t)))
check('H-6d', 'seven Applied Explorations by frozen title', ['The Future of Water', 'Energy Beneath Our Feet', 'The Living Dairy', 'The Physics of Music', 'The Cost of an Answer', 'Human Becoming', 'Collective Futures'].every((t) => ideas.includes(t)))
// FINAL-02B J11 (AC-J11-3): /ideas has four gated placements (3 Water + Engine W13); exact count kept.
check('H-6e', 'every image surface is a labelled placeholder (no cleared StudioK asset); no <img>', (ideas.match(/Illustrative placeholder/g) ?? []).length === 4 && !/<img\b/.test(pages['/ideas'].html))
check('H-6f', 'Colorado River links to Living Frontier (resolved by slug, not G05 number)', hrefs(pages['/ideas'].html).includes('/worlds/living-frontier'))

// H-7 Ecosystem + My Journey
const eco = bodyText(pages['/platforms'].html)
// OWNER-REVIEW-01 OR03/OR17: /platforms is the single Ecosystem destination (no link to the V1-I /ecosystem); each pillar
// and WorldK carries a same-origin pathway.
check('H-7a', 'Ecosystem: the four G05 pillars and platforms; OR17 pathways; no second Ecosystem destination', ['DT4H', 'DT4I', 'DT4M', 'DT4C', 'SETPOINT', 'AtlasK · Navigator · StateK', 'StudioK · CinemaK · StreamK', 'ArenaK · Continuum', 'WorldK'].every((t) => eco.includes(t)) && !hrefs(pages['/platforms'].html).includes('/ecosystem') && ['/my-journey', '/ideas', '/watch', '/play', '/worlds'].every((h) => hrefs(pages['/platforms'].html).includes(h)))
const journey = bodyText(pages['/my-journey'].html)
check('H-7b', 'My Journey (anonymous): no checkpoint, place or resume data', !/Sample place|Continue where you left off|resume/i.test(journey))

const failed = results.filter((r) => !r.ok)
console.log(`\nface-v3-http: ${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
