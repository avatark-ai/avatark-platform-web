// AVK-FACE-V3-FINAL-03: browser qualification for K09-K27 (complements f02a/f02b and the V3 suites; replaces nothing).
//   FACE_E2E_MODULES=/path/node_modules node scripts/v3/face-v3-e2e-f03.mjs <base> [out.json] [sections]
// sections: passport,discovery (default all). Loopback consumer build only. Check ids use the Q- prefix (FINAL-03).
// Automated evidence only (Chromium); not WCAG conformance, not a screen-reader or physical-device test.
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const MODULES = process.env.FACE_E2E_MODULES
if (!MODULES) { console.error('set FACE_E2E_MODULES'); process.exit(2) }
const req = createRequire(join(MODULES, 'noop.js'))
const { chromium } = req('playwright')
const AXE = readFileSync(req.resolve('axe-core/axe.min.js'), 'utf8')
const [BASE, OUT, SEC] = process.argv.slice(2)
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(BASE ?? '')) { console.error('loopback base required'); process.exit(2) }
const ALL = 'passport,discovery'
const sections = new Set((SEC || ALL).split(','))
const results = []
const check = (id, name, ok, detail = {}) => { results.push({ id, name, ok: Boolean(ok), detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  ${name}${ok ? '' : '  -> ' + JSON.stringify(detail).slice(0, 600)}`) }
const browser = await chromium.launch()
const newPage = async (opts = {}) => { const ctx = await browser.newContext({ reducedMotion: 'reduce', ...opts }); const page = await ctx.newPage(); return { ctx, page } }
const axe = async (page, sel) => { await page.addScriptTag({ content: AXE }); return page.evaluate(async (s) => (await window.axe.run(s ? document.querySelector(s) : document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] })).violations.map((v) => ({ id: v.id, n: v.nodes.length })), sel) }

// ---------- K09-K12: Living Passport, one continuing journey (CD-J19-1) ----------
if (sections.has('passport')) {
  const HEADING = 'One continuing journey.'
  const SUPPORT = 'Your worlds, discoveries, reading and experiences — connected as your journey unfolds.'
  const UNAV = 'Personal continuity not yet enabled.'
  const DOMAINS = [['My Worlds', 'Return to worlds and places that become meaningful to you.'], ['My Reading', 'Continue your intellectual journey through the Book.'], ['My Investigations', 'Revisit scientific questions, discoveries and explorations.'], ['My Experiences', 'Return to cinematic and creative experiences.']]
  const { ctx, page } = await newPage({ viewport: { width: 1440, height: 900 } })
  const res = await page.goto(BASE + '/my-journey', { waitUntil: 'networkidle' })
  const S = 'section[aria-labelledby="continuity-title"]'
  const m = await page.evaluate((S) => {
    const s = document.querySelector(S); if (!s) return null
    const t = (e) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim()
    const items = [...s.querySelectorAll(':scope > ul[role="list"] > li')]
    return {
      heading: t(s.querySelector('h2#continuity-title')), support: t(s.querySelector('header p')),
      domains: items.map((li) => [t(li.querySelector('h3')), t(li.querySelector('h3 + p'))]),
      notes: items.map((li) => { const n = li.querySelector('.face-v3-status'); return n && { text: t(n), state: n.dataset.capabilityState, tag: n.tagName, tab: n.tabIndex, role: n.getAttribute('role') } }),
      actionable: s.querySelectorAll('a, button, input, select, textarea, [tabindex], [role="button"], [role="link"]').length,
      headings: [...document.querySelectorAll('main h1, main h2, main h3')].map((h) => h.tagName + ':' + t(h)),
    }
  }, S)
  check('Q-P1', 'section heading and supporting copy verbatim (owner CD-J19-1)', m && m.heading === HEADING && m.support === SUPPORT, { m })
  check('Q-P2', 'four domains in order with the approved descriptions', m && JSON.stringify(m.domains) === JSON.stringify(DOMAINS), { domains: m?.domains })
  check('Q-P3', 'every domain states "Personal continuity not yet enabled." as an unavailable status note (plain <p>, not focusable, no role)', m && m.notes.length === 4 && m.notes.every((n) => n && n.text === UNAV && n.state === 'unavailable' && n.tag === 'P' && n.tab < 0 && !n.role), { notes: m?.notes })
  check('Q-P4', 'nothing in the section is actionable (no link, button or focus stop): no fabricated continue/resume', m && m.actionable === 0, { actionable: m?.actionable })
  const hi = m ? m.headings.findIndex((h) => h === 'H2:' + HEADING) : -1
  check('Q-P5', 'heading structure: the section is an h2 after the page h1, each domain an h3 inside it', m && m.headings[0]?.startsWith('H1:') && hi > 0 && DOMAINS.every(([n], i) => m.headings[hi + 1 + i] === 'H3:' + n), { headings: m?.headings })
  // FINAL-03A A02 (owner OD-K31-2): no repeated heading; the phrase is a heading once, the continuity h2.
  const ph = m ? m.headings.filter((h) => /One continuing journey/.test(h)) : []
  check('Q-P11', 'no repeated heading: "One continuing journey." is exactly one heading (h2); the page h1 is not the phrase', m && JSON.stringify(ph) === JSON.stringify(['H2:' + HEADING]) && /^H1:(My Journey|Welcome back(, Sample traveller)?)$/.test(m.headings[0]), { headings: m?.headings })
  const tree = await page.locator(S).ariaSnapshot()
  check('Q-P6', 'accessibility tree: named region-like section with a 4-item list; each status read as text', /heading "One continuing journey\." \[level=2\]/.test(tree) && (tree.match(/- listitem/g) ?? []).length === 4 && (tree.match(/Personal continuity not yet enabled\./g) ?? []).length === 4, { tree: tree.slice(0, 500) })
  const store = await page.evaluate(() => ({ ls: localStorage.length, ss: sessionStorage.length, ck: document.cookie }))
  const cookies = await ctx.cookies()
  check('Q-P7', 'no persistence: no Set-Cookie on /my-journey, no browser storage, no cookie of any kind after use', !res.headers()['set-cookie'] && store.ls === 0 && store.ss === 0 && store.ck === '' && cookies.length === 0, { store, cookies: cookies.map((c) => c.name), setCookie: res.headers()['set-cookie'] })
  check('Q-P8', '/my-journey stays private, no-store, noindex', /private/.test(res.headers()['cache-control'] ?? '') && /no-store/.test(res.headers()['cache-control'] ?? '') && /noindex/.test((await page.locator('meta[name="robots"]').getAttribute('content')) ?? ''), { cc: res.headers()['cache-control'] })
  const br = await page.request.get(BASE + '/auth/broker/start?next=/my-journey', { maxRedirects: 0 })
  check('Q-P9', 'Identity broker stays closed: sign-in start answers 503 not-connected, no redirect off-origin', br.status() === 503 && !br.headers()['location'], { status: br.status(), location: br.headers()['location'] })
  await ctx.close()
  const cols = []
  for (const w of [320, 360, 390, 768, 1024, 1280, 1440, 1920]) {
    const { ctx: c2, page: p2 } = await newPage({ viewport: { width: w, height: w < 768 ? 844 : 900 } })
    await p2.goto(BASE + '/my-journey', { waitUntil: 'networkidle' })
    const g = await p2.evaluate((S) => {
      const items = [...document.querySelectorAll(S + ' > ul > li')].map((li) => li.getBoundingClientRect())
      return { tops: new Set(items.map((r) => Math.round(r.top))).size, n: items.length, out: items.filter((r) => r.left < -1 || r.right > innerWidth + 1).length, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, minW: Math.round(Math.min(...items.map((r) => r.width))) }
    }, S)
    const perRow = g.n / g.tops
    const want = w >= 1280 ? 4 : w >= 768 ? 2 : 1
    const ax = await axe(p2)
    cols.push({ w, perRow, want, ...g, ax })
    await c2.close()
  }
  check('Q-P10', 'responsive 320-1920: 1 / 2 / 4 domains per row (<768 / 768-1279 / >=1280), no overflow or clipping, axe WCAG 2.2 A/AA 0 on /my-journey', cols.every((c) => c.perRow === c.want && c.out === 0 && c.overflow <= 0 && c.ax.length === 0), { cols })
}

// ---------- K21-K24: Book and Science discovery preserved; cross-pillar navigation (no restricted binding) ----------
if (sections.has('discovery')) {
  const { ctx, page } = await newPage({ viewport: { width: 1440, height: 900 } })
  const reqs = []
  page.on('request', (r) => reqs.push(r.url()))
  await page.goto(BASE + '/ideas', { waitUntil: 'networkidle' })
  const d = await page.evaluate(() => {
    const t = (e) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim()
    const sec = (id) => document.querySelector(`section[aria-labelledby="${id}"]`)
    const book = sec('book-title'), water = sec('water-title')
    const order = [...document.querySelectorAll('main section[aria-labelledby]')].map((s) => s.getAttribute('aria-labelledby'))
    const qual = water?.querySelector('[data-copy="OD-J03-qualification"]')
    const waterRest = water ? t(water).replace(t(qual), '') : ''
    return {
      order,
      bookTitle: t(book?.querySelector('#book-title')), bookText: t(book),
      bookDest: [...(book?.querySelectorAll('li.face-v3-destination') ?? [])].map((li) => [t(li.querySelector('.face-v3-destination__name')), t(li.querySelector('.face-v3-badge'))]),
      bookLinks: book ? book.querySelectorAll('a[href]').length : -1, excerpts: book ? book.querySelectorAll('blockquote').length : -1,
      sciDest: [...(sec('science-title')?.querySelectorAll('li.face-v3-destination') ?? [])].map((li) => [t(li.querySelector('.face-v3-destination__name')), t(li.querySelector('.face-v3-badge'))]),
      kicker: t(water?.querySelector('.face-v3-kicker')), qual: t(qual),
      domains: [...(water?.querySelectorAll(':scope .face-v3-list > li') ?? [])].map((li) => [t(li.querySelector('h3')), t(li.querySelector('h3 + .face-v3-item__meta')), t(li.querySelector('h3 ~ p.face-body'))]),
      waterRest,
      exps: sec('exp-title') ? sec('exp-title').querySelectorAll('li.face-v3-item').length : 0,
      mainLinks: [...document.querySelectorAll('main a[href]')].map((a) => a.getAttribute('href')),
    }
  })
  check('Q-D1', 'K21 Book discovery preserved: title, Manuscript In Development, five destinations with honest states, no excerpt, no link, no manuscript request', d.bookTitle === 'The Architecture of Adaptive Becoming' && /Manuscript In Development/.test(d.bookText) && JSON.stringify(d.bookDest) === JSON.stringify([['The Book', 'Manuscript In Development'], ['Read', 'Unavailable'], ['Living Companion', 'Unavailable'], ['Learning & Research', 'Planned Content'], ['My Reading', 'Unavailable']]) && d.excerpts === 0 && d.bookLinks === 0 && !reqs.some((u) => /manuscript|chapter|\/book\/|g-book/i.test(new URL(u).pathname)), { bookDest: d.bookDest, excerpts: d.excerpts, bookLinks: d.bookLinks })
  check('Q-D2', 'K22 Scientific Atlas placement and taxonomy: Book → Scientific Intelligence → Water (Scientific Atlas · EXP-01) → Living Engine → Applied Explorations; five science destinations; seven explorations', JSON.stringify(d.order) === JSON.stringify(['book-title', 'science-title', 'water-title', 'engine-title', 'exp-title']) && d.kicker === 'Scientific Atlas · EXP-01 · The Future of Water' && JSON.stringify(d.sciDest) === JSON.stringify([['Scientific Atlas', 'Planned Content'], ['Physical Systems Explorer', 'Unavailable'], ['Computational Laboratory', 'Planned Content'], ['Evidence Library', 'Unavailable'], ['My Investigations', 'Unavailable']]) && d.exps === 7, { order: d.order, kicker: d.kicker, sciDest: d.sciDest, exps: d.exps })
  check('Q-D3', 'K23 Water Across Civilizations: Afsluitdijk and Colorado existing, Kalpasar the only proposed; qualification verbatim', JSON.stringify(d.domains) === JSON.stringify([['Afsluitdijk, Netherlands', 'Historical & Existing Infrastructure', 'Existing Netherlands infrastructure.'], ['Colorado River, United States', 'Existing Basin Infrastructure', 'Existing United States basin and infrastructure.'], ['Kalpasar, India', 'Proposed Infrastructure', 'Proposed Gulf of Khambhat infrastructure.']]) && d.qual === 'A comparative research exploration of existing and proposed infrastructure. No institutional partnership or direct historical causality is implied.', { domains: d.domains, qual: d.qual })
  check('Q-D4', 'K23 no unsupported claim in the Water section outside the qualification: no partnership, causality, lineage, completion or numeric result', !/partner|collaborat|in association|led to|caused|causal|inspired|lineage|completed|operational|validated|\d+(\.\d+)?\s?(%|km|m³|GW|MW)/i.test(d.waterRest), { waterRest: d.waterRest.slice(0, 400) })
  const pills = d.mainLinks.filter((h) => h.startsWith('/worlds/'))
  const bad = d.mainLinks.filter((h) => !/^\/worlds\/living-[a-z]+$/.test(h))
  const statuses = []
  for (const h of [...new Set(pills)]) statuses.push([h, (await page.request.get(BASE + h, { maxRedirects: 0 })).status()])
  check('Q-D5', 'K24 /ideas links only to the four connected same-origin world pages (Sea, Frontier, Civilization, Engine), each 200 (no restricted manuscript, no external scientific artifact)', bad.length === 0 && JSON.stringify(statuses.map(([h]) => h).sort()) === JSON.stringify(['/worlds/living-civilization', '/worlds/living-engine', '/worlds/living-frontier', '/worlds/living-sea']) && statuses.every(([, s]) => s === 200), { bad, statuses })
  const hops = []
  for (const [label, path] of [['Discover', '/'], ['Living Worlds', '/worlds'], ['Watch', '/watch'], ['Ideas & Research', '/ideas'], ['Ecosystem', '/platforms'], ['My Journey', '/my-journey']]) {
    await page.goto(BASE + '/ideas', { waitUntil: 'networkidle' })
    await page.locator('header nav').getByRole('link', { name: label, exact: true }).first().click()
    await page.waitForFunction((p) => location.pathname === p, path, { timeout: 10000 }).catch(() => {})
    hops.push([label, new URL(page.url()).pathname, await page.locator('h1').count()])
  }
  check('Q-D6', 'K24 cross-pillar navigation from Ideas & Research reaches all six destinations, each with one h1', hops.every(([, p, h], i) => p === ['/', '/worlds', '/watch', '/ideas', '/platforms', '/my-journey'][i] && h === 1), { hops })
  await ctx.close()
}

await browser.close()
const passed = results.filter((r) => r.ok).length
console.log(`\nface-v3-f03 [${[...sections].join(',')}]: ${passed}/${results.length} passed`)
if (OUT) writeFileSync(OUT, JSON.stringify({ base: BASE, sections: [...sections], passed, total: results.length, results }, null, 1))
process.exit(passed === results.length ? 0 : 1)
