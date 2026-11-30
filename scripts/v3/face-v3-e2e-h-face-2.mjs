// ====================================================================================================
// AVK-FACE-V3-ENG-02: V3-COMPATIBLE COPY of scripts/face-e2e-h-face-2.mjs (the original is preserved unchanged).
// Every deviation from the original, and the decision that authorises it:
//   * HF-P2: the CinemaK development-concept scan removes exactly two approved occurrences before scanning: the Living Symphony
//   *   experience subtitle element [data-copy="W05-experience-subtitle"] whose text must be exactly 'Between Heartbeats' (E02-02)
//   *   and the G05 CPY-W05-01 premise sentence. Every other occurrence, the 'between-heartbeats' slug and all other concepts still fail.
//   * HF-P2b: new check that the subtitle appears only on Living Symphony surfaces, never as a world name/heading.
//   * PAGES also cover /ideas and /platforms (additive).
// Nothing else differs. No security, accessibility or regression assertion is removed or loosened.
// ====================================================================================================
// AVK H-FACE-2: browser certification for the CinemaK V3 catalogue re-vendor (runs alongside face-e2e.mjs,
// face-e2e-vp01.mjs and face-e2e-c03.mjs; does not replace them).
//   FACE_E2E_MODULES=/path/node_modules node scripts/face-e2e-h-face-2.mjs <base> [out.json] [--links] [--preview]
// Local consumer-v2 server only. Playwright is not a repo dependency. Exit 1 if any check fails.
// --links: certify the PROPOSED UI diff (OD-HF2-1) instead: exactly the seven governed reference links on
// /watch, kind-labelled, and nowhere else.
// --preview: the server is the anonymous Preview configuration (fixture identity OFF), so My Journey must say
// sign-in is unavailable. Without it (fixture builds) only the catalogue-scope part of HF-J1 applies.
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const { chromium } = createRequire(join(process.env.FACE_E2E_MODULES ?? '', 'noop.js'))('playwright')
const args = process.argv.slice(2)
const LINKS = args.includes('--links')
const PREVIEW = args.includes('--preview')
const [BASE, OUT] = args.filter((a) => !a.startsWith('--'))
const results = []
const check = (id, name, pass, evidence) => {
  results.push({ id, name, pass: Boolean(pass), evidence })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${id}  ${name}${pass ? '' : `  -> ${JSON.stringify(evidence).slice(0, 400)}`}`)
}
const SEVEN = [
  'https://cinemak.ai/films/adhi-yogi-origin', 'https://www.streamk.ai/watch/adhi-yogi-origin',
  'https://cinemak.ai/films/adhi-yogi-remembrance', 'https://www.streamk.ai/watch/adhi-yogi-remembrance',
  'https://cinemak.ai/films/adhi-yogi-alignment', 'https://www.streamk.ai/watch/adhi-yogi-alignment',
  'https://cinemak.ai/films/adhi-yogi-mahashivaratri',
]
const CONCEPTS = ['The Forest Calls', 'Between Heartbeats', "The Guardian's Memory", 'The Guardian’s Memory', 'the-forest-calls', 'between-heartbeats', 'the-guardians-memory', 'Development concept']
const PAGES = ['/', '/ideas', '/platforms', '/worlds', '/worlds/living-forest', '/worlds/living-symphony', '/worlds/living-forest/threshold', '/watch', '/play', '/discover', '/my-journey', '/founder', '/foundation', '/ecosystem']
// Catalogue destinations only (CinemaK film pages, StreamK listings). V1 institutional pages keep their certified
// links to the StreamK and CinemaK home pages (V1 parity), which are not catalogue destinations.
const CATALOGUE_HOSTS = /^https?:\/\/(www\.)?(cinemak\.ai\/films|streamk\.ai\/(watch|play))\b/i
const ENTRY_HOSTS = /worldk|\/enter\b|\/resume\b|\/play\//i

const browser = await chromium.launch({ args: ['--disable-dev-shm-usage'] })
for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  const ctx = await browser.newContext({ viewport: vp })
  const page = await ctx.newPage()
  const t = `@${vp.width}`
  const bodies = []
  page.on('response', async (r) => { try { if (/\.(js|html)$|\/[^.]*$/.test(new URL(r.url()).pathname)) bodies.push([r.url(), await r.text()]) } catch {} })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)))

  // ---------- Watch: metadata scope ----------
  await page.goto(`${BASE}/watch`, { waitUntil: 'load' })
  const list = page.locator('section[aria-labelledby="watch-list-title"]')
  const titles = await list.locator('article h3').allInnerTexts()
  check('HF-W1', `${t} /watch shows the four approved Adhi Yogi titles in the accepted order`, JSON.stringify(titles) === JSON.stringify(['Adhi Yogi — Origin', 'Adhi Yogi — Remembrance', 'Adhi Yogi — Alignment', 'Adhi Yogi']), { titles })
  const anchors = await page.locator('main a[href^="http"]').evaluateAll((as) => as.map((a) => ({ href: a.getAttribute('href'), text: a.textContent.trim(), rel: a.getAttribute('rel'), target: a.getAttribute('target'), inList: !!a.closest('section[aria-labelledby="watch-list-title"]') })))
  const catalogue = anchors.filter((a) => CATALOGUE_HOSTS.test(a.href))
  if (!LINKS) {
    check('HF-W2', `${t} no CinemaK or StreamK link is rendered (OD-HF2-1 pending; allowlist empty)`, catalogue.length === 0, { catalogue })
  } else {
    const hrefs = catalogue.map((a) => a.href)
    check('HF-W2L', `${t} exactly the seven governed reference links, each once, all inside the Watch listing`, hrefs.length === 7 && JSON.stringify([...hrefs].sort()) === JSON.stringify([...SEVEN].sort()) && catalogue.every((a) => a.inList), { hrefs })
    const kinds = catalogue.every((a) => (a.href.startsWith('https://cinemak.ai/films/') ? /CinemaK/.test(a.text) && !/StreamK/.test(a.text) : /StreamK/.test(a.text) && !/CinemaK/.test(a.text)))
    check('HF-W3L', `${t} each link names its own product (CinemaK film page vs StreamK listing)`, kinds, { texts: catalogue.map((a) => a.text) })
    check('HF-W4L', `${t} no link text implies playback (Watch now / Play / Stream / Start)`, catalogue.every((a) => !/\b(watch now|play|stream now|start|resume|enter)\b/i.test(a.text)), { texts: catalogue.map((a) => a.text) })
    check('HF-W5L', `${t} outbound links carry rel=noopener noreferrer and no target hijack`, catalogue.every((a) => /noopener/.test(a.rel ?? '') && /noreferrer/.test(a.rel ?? '')), { rels: catalogue.map((a) => a.rel) })
  }
  const listText = await list.innerText()
  check('HF-W6', `${t} statuses stay honest: 3 × In development, 1 × Not available to watch yet; no Watch/Listed CTA`, (listText.match(/In development/g) ?? []).length === 3 && (listText.match(/Not available to watch yet/g) ?? []).length === 1 && !/\bListed\b/.test(listText), { listText: listText.slice(0, 400) })
  const media = await page.locator('main img, main video, main audio, main iframe, main picture').count()
  check('HF-W7', `${t} no artwork or media on /watch`, media === 0, { media })

  // ---------- every consumer + institutional page ----------
  const perPage = []
  for (const p of PAGES) {
    const res = await page.goto(`${BASE}${p}`, { waitUntil: 'load' })
    // Remove ONLY the two approved occurrences, in both their DOM and RSC-payload serialisations (every copy).
    const html = (await page.content())
      .replace(/<p class="face-v3-subtitle" data-copy="W05-experience-subtitle">Between Heartbeats<\/p>/g, '')
      .replace(/\\"data-copy\\":\\"W05-experience-subtitle\\",\\"children\\":\\"Between Heartbeats\\"/g, '')
      .split('Living Symphony — Between Heartbeats portrays human life itself across birth, childhood, relationships, love, separation, loss, memory, renewal, and becoming—with music as an expressive emotional medium.').join('')
    const subtitleMisuse = await page.evaluate(() => [...document.querySelectorAll('h1,h2,h3,h4,[class*=name]')].filter((e) => /Between Heartbeats/.test(e.textContent ?? '')).map((e) => e.tagName + ':' + e.textContent.trim().slice(0, 60)))
    const hrefs = await page.locator('a[href]').evaluateAll((as) => as.map((a) => a.getAttribute('href')))
    perPage.push({
      p, status: res.status(), setCookie: (await res.allHeaders())['set-cookie'] ?? null,
      catalogueLinks: hrefs.filter((h) => CATALOGUE_HOSTS.test(h)),
      entryLinks: hrefs.filter((h) => /^https?:/.test(h) && ENTRY_HOSTS.test(h)),
      concepts: CONCEPTS.filter((c) => html.includes(c)),
      subtitleMisuse,
      adhiYogi: /Adhi Yogi/.test(await page.locator('main').innerText().catch(() => '')),
    })
  }
  check('HF-P1', `${t} every page answers 200 with no Set-Cookie`, perPage.every((x) => x.status === 200 && !x.setCookie), perPage.filter((x) => x.status !== 200 || x.setCookie))
  check('HF-P2', `${t} no CinemaK development concept appears on any page`, perPage.every((x) => x.concepts.length === 0), perPage.filter((x) => x.concepts.length))
  check('HF-P2b', `${t} "Between Heartbeats" is never a world name or heading (E02-02: subtitle only)`, perPage.every((x) => x.subtitleMisuse.length === 0), perPage.filter((x) => x.subtitleMisuse.length).map((x) => [x.p, x.subtitleMisuse]))
  check('HF-P3', `${t} CinemaK/StreamK links appear ${LINKS ? 'only on /watch' : 'nowhere'}`, perPage.every((x) => (LINKS && x.p === '/watch') || x.catalogueLinks.length === 0), perPage.filter((x) => x.catalogueLinks.length).map((x) => [x.p, x.catalogueLinks]))
  check('HF-P4', `${t} no WorldK Enter/Resume or other entry link on any page`, perPage.every((x) => x.entryLinks.length === 0), perPage.filter((x) => x.entryLinks.length))
  check('HF-P5', `${t} Adhi Yogi appears only on /watch (not the home hero, worlds, Passport or V1 pages)`, perPage.every((x) => x.p === '/watch' || !x.adhiYogi), perPage.filter((x) => x.adhiYogi).map((x) => x.p))

  // ---------- editorial: Living Forest first, Living Symphony coming soon ----------
  await page.goto(`${BASE}/`, { waitUntil: 'load' })
  const hero = (await page.locator('section[aria-labelledby="home-title"]').innerText()).replace(/\s+/g, ' ')
  check('HF-H1', `${t} the home hero is the Living Forest flagship (not Adhi Yogi)`, /Living Forest/.test(hero) && !/Adhi Yogi/.test(hero), { hero: hero.slice(0, 300) })
  const featured = (await page.locator('section[aria-labelledby="featured-title"]').innerText()).replace(/\s+/g, ' ')
  check('HF-H2', `${t} Living Symphony is featured on home with an honest Planned status`, /Living Symphony/.test(featured) && /Planned/.test(featured), { featured: featured.slice(0, 400) })
  await page.goto(`${BASE}/worlds/living-symphony`, { waitUntil: 'load' })
  const ls = (await page.locator('main').innerText()).replace(/\s+/g, ' ')
  const lsEnter = await page.locator('main a, main button').evaluateAll((els) => els.filter((e) => /\b(enter|resume|play now|start)\b/i.test(e.textContent ?? '')).length)
  check('HF-H3', `${t} /worlds/living-symphony says Planned and offers no Enter/Resume/Play`, /Planned/.test(ls) && lsEnter === 0, { lsEnter, ls: ls.slice(0, 200) })
  await page.goto(`${BASE}/worlds`, { waitUntil: 'load' })
  const worldCodes = new Set((await page.locator('main').innerText()).match(/W(0[1-9]|1[0-5])\b/g) ?? [])
  check('HF-H4', `${t} /worlds still lists W01–W15`, worldCodes.size === 15, { codes: [...worldCodes] })

  // ---------- anonymous Passport untouched ----------
  await page.goto(`${BASE}/my-journey`, { waitUntil: 'load' })
  const mj = (await page.locator('main').innerText()).replace(/\s+/g, ' ')
  check('HF-J1', `${t} My Journey carries no catalogue content${PREVIEW ? ' and says sign-in is unavailable (Preview)' : ''}`, (!PREVIEW || /Sign-in is not available in this build/.test(mj)) && !/Adhi Yogi|CinemaK|StreamK/.test(mj), { mj: mj.slice(0, 300) })

  // ---------- client bundle scope ----------
  const js = bodies.filter(([u]) => u.includes('/_next/static/'))
  const leaked = js.filter(([, b]) => /recordsSha256|exportClearedProperties|cinemak-lf-film-0|BINDING_IDENTITY_CHANGED|cinemakStreamkBinding|governCinemakSnapshot/.test(b)).map(([u]) => u.split('/').pop())
  check('HF-B1', `${t} no catalogue data or governance code in any client chunk`, leaked.length === 0, { leaked })
  const urlInJs = js.filter(([, b]) => SEVEN.some((u) => b.includes(u))).map(([u]) => u.split('/').pop())
  check('HF-B2', `${t} none of the seven destination URLs is shipped in client JavaScript`, urlInJs.length === 0, { urlInJs })
  check('HF-C1', `${t} no page errors`, errors.length === 0, { errors })
  await ctx.close()
}
await browser.close()
const failed = results.filter((r) => !r.pass).length
if (OUT) writeFileSync(OUT, JSON.stringify({ base: BASE, mode: LINKS ? 'proposed-links' : 'default', results }, null, 2))
console.log(`h-face-2 suite (${LINKS ? 'proposed-links' : 'default'}${PREVIEW ? ', preview' : ''}): ${results.length - failed}/${results.length} passed`)
process.exit(failed ? 1 : 0)
