// AVK-FACE-V3-FINAL-02A: browser qualification for the consumer convergence (complements the V3 suites; does not replace them).
//   FACE_E2E_MODULES=/path/node_modules node scripts/v3/face-v3-e2e-f02a.mjs <base> [out.json] [sections]
// sections: comma list of home,worlds,book,science,watch,journeys,a11y (default all). Loopback consumer build only.
// Playwright and axe-core are not repo dependencies. Exit 1 if any check fails. Automated evidence only.
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const MODULES = process.env.FACE_E2E_MODULES
if (!MODULES) { console.error('set FACE_E2E_MODULES'); process.exit(2) }
const req = createRequire(join(MODULES, 'noop.js'))
const { chromium } = req('playwright')
const [BASE, OUT, SEC] = process.argv.slice(2)
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(BASE ?? '')) { console.error('loopback base required'); process.exit(2) }
const sections = new Set((SEC ?? 'home,worlds,book,science,watch,journeys,a11y').split(','))
const results = []
const check = (id, name, ok, detail = {}) => { results.push({ id, name, ok: Boolean(ok), detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  ${name}${ok ? '' : '  -> ' + JSON.stringify(detail)}`) }
const browser = await chromium.launch()
const newPage = async (opts = {}) => { const ctx = await browser.newContext({ reducedMotion: 'reduce', ...opts }); const page = await ctx.newPage(); return { ctx, page } }
const text = async (page, sel = 'main') => (await page.locator(sel).innerText()).replace(/\s+/g, ' ')
const ENTRY = /^(Enter|Resume|Play now|Continue|Start)\b/

if (sections.has('home')) {
  for (const w of [320, 360, 390, 768, 1024, 1440, 1920]) {
    const { ctx, page } = await newPage({ viewport: { width: w, height: w < 768 ? 800 : 900 } })
    await page.goto(BASE + '/', { waitUntil: 'networkidle' })
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    check('F-H1', `@${w} / no horizontal overflow`, ov <= 0, { ov })
    const h1 = page.locator('h1#home-title')
    const box = await h1.boundingBox()
    check('F-H2', `@${w} hero headline visible within the first viewport and not clipped`, box && box.x >= 0 && box.x + box.width <= w + 1 && box.y < (w < 768 ? 800 : 900), { box })
    const cta = page.getByRole('link', { name: 'Discover Living Forest', exact: true })
    check('F-H3', `@${w} "Discover Living Forest" is the flagship CTA and opens the same-origin threshold`, (await cta.count()) === 1 && (await cta.getAttribute('href')) === '/worlds/living-forest/threshold')
    const entry = await page.locator('main a, main button').evaluateAll((els, re) => els.map((e) => (e.textContent ?? '').trim()).filter((t) => new RegExp(re).test(t)), ENTRY.source)
    check('F-H4', `@${w} no misleading entry control on the homepage`, entry.length === 0, { entry })
    const t = await text(page)
    check('F-H5', `@${w} approved flagship copy and the honest entry notice are rendered`, ['The forest calls. The forest remembers. The forest changes.', 'Explore the story and landscape. World entry is not open to visitors yet.', 'Protected Preview'].every((s) => t.includes(s)))
    const hero = await page.locator('section.face-hero figure[data-requirement="AVK-FACE-REQ-W01"]').evaluateAll((f) => f.map((x) => ({ cls: x.className, img: x.querySelectorAll('img').length, cap: x.querySelector('figcaption')?.textContent?.trim() })))
    check('F-H6', `@${w} hero media is the governed W01 placement, rendered as the labelled placeholder (no image)`, hero.length === 1 && hero[0].img === 0 && /placeholder/.test(hero[0].cls) && hero[0].cap === 'Illustrative placeholder image.', { hero })
    await ctx.close()
  }
  // focus visibility and obstruction (mobile bar + sticky header) across every focusable element on the homepage
  for (const w of [390, 1440]) {
    const { ctx, page } = await newPage({ viewport: { width: w, height: 800 } })
    await page.goto(BASE + '/', { waitUntil: 'networkidle' })
    const bad = []; const invisible = []; let n = 0
    for (let i = 0; i < 80; i++) {
      await page.keyboard.press('Tab')
      const r = await page.evaluate(() => {
        const e = document.activeElement; if (!e || e === document.body) return null
        // stop when the tab order wraps (the skip link is only meaningful from the top of the page)
        if (e.dataset.f2aSeen) return null
        e.dataset.f2aSeen = '1'
        const b = e.getBoundingClientRect(); const cs = getComputedStyle(e)
        const bar = document.querySelector('.face-bottom-bar'); const barTop = bar && getComputedStyle(bar).display !== 'none' ? bar.getBoundingClientRect().top : innerHeight
        const hdr = document.querySelector('.face-header'); const hdrBottom = hdr ? hdr.getBoundingClientRect().bottom : 0
        const inChrome = Boolean(e.closest('.face-bottom-bar, .face-header, .face-skip')) // the skip link overlays the header by design (z-index 100)
        return { tag: e.tagName, txt: (e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 40), top: b.top, bottom: b.bottom, barTop, hdrBottom, inChrome,
          // a stretched card link draws its ring on ::after (face.css .face-card__link:focus-visible::after)
          ring: [cs, getComputedStyle(e, '::after')].some((c) => (c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0) || (c.boxShadow && c.boxShadow !== 'none')) }
      })
      if (!r) break
      n++
      if (!r.ring) invisible.push(r.txt)
      if (!r.inChrome && (r.bottom > r.barTop + 1 || r.top < r.hdrBottom - 1)) bad.push(r)
    }
    check('F-H7', `@${w} every focused homepage element is clear of the sticky header and the bottom bar (${n} stops)`, n > 10 && bad.length === 0, { bad: bad.slice(0, 5) })
    check('F-H8', `@${w} every focused homepage element shows a visible focus indicator`, n > 10 && invisible.length === 0, { invisible: invisible.slice(0, 8) })
    await ctx.close()
  }
  {
    const { ctx, page } = await newPage({ viewport: { width: 390, height: 844 } })
    await page.goto(BASE + '/', { waitUntil: 'networkidle' })
    const names = await page.locator('nav[aria-label="Primary (mobile)"] a').evaluateAll((as) => as.map((a) => [a.getAttribute('aria-label'), a.innerText.trim(), a.getBoundingClientRect().height]))
    check('F-H9', 'mobile bar: full accessible names, concise single-line labels, 44 px targets', JSON.stringify(names.map((x) => x[0])) === JSON.stringify(['Discover', 'Living Worlds', 'Watch', 'Ideas & Research', 'Ecosystem', 'My Journey']) && JSON.stringify(names.map((x) => x[1])) === JSON.stringify(['Discover', 'Worlds', 'Watch', 'Research', 'Ecosystem', 'Journey']) && names.every((x) => !x[1].includes('\n') && x[2] >= 44), { names })
    await page.getByRole('link', { name: 'Discover Living Forest' }).click()
    await page.waitForURL('**/worlds/living-forest/threshold', { timeout: 5000 }).catch(() => {})
    const thr = await text(page)
    const enter = await page.locator('main a, main button').evaluateAll((els, re) => els.filter((e) => new RegExp(re).test((e.textContent ?? '').trim())).length, ENTRY.source)
    check('F-H10', 'threshold: approved W01 notice + AVK-FR-026, no entry control, same origin', new URL(page.url()).pathname === '/worlds/living-forest/threshold' && thr.includes('Explore the story and landscape. World entry is not open to visitors yet.') && thr.includes('No Living World is open to visitors yet.') && enter === 0, { url: page.url(), enter })
    await ctx.close()
  }
}

if (sections.has('worlds')) {
  const SLUGS = ['living-forest', 'living-vrindavan', 'living-sea', 'living-stillness', 'living-symphony', 'living-stage', 'living-forge', 'living-frontier', 'living-orchestra', 'living-oasis', 'living-civilization', 'living-kinship', 'living-engine', 'living-way', 'living-sun']
  const TAX = { 'living-symphony': 'Human life, relationships, memory and renewal.', 'living-orchestra': 'Discover, learn, compose and participate in music.', 'living-stage': 'Experience the art of performance.' }
  const { ctx, page } = await newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(BASE + '/worlds', { waitUntil: 'networkidle' })
  const hrefs = await page.locator('main a[href^="/worlds/living-"]').evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute('href')))])
  check('F-W1', '/worlds lists all fifteen stable slugs exactly once each', hrefs.length === 15 && SLUGS.every((s) => hrefs.includes(`/worlds/${s}`)), { hrefs })
  await page.goto(BASE + '/', { waitUntil: 'networkidle' })
  const order = await page.locator('main').evaluate((m) => { const t = m.innerText; return ['Living Forest', 'Living Symphony', 'Living Sea', 'Living Stillness'].map((n) => t.indexOf(n)) })
  // OWNER-REVIEW-01 OR09 (owner approved) supersedes the FINAL-02A featured order (Vrindavan, Sea, Civilization).
  check('F-W2', 'home: Living Forest flagship first, then Symphony spotlight, then Sea, Stillness (OR09)', order.every((x) => x >= 0) && order.every((x, i) => i === 0 || x > order[i - 1]), { order })
  const homeT = await text(page)
  check('F-W3', 'home spotlight shows the Symphony taxonomy line and "Between Heartbeats" only as a subtitle', homeT.includes(TAX['living-symphony']) && (await page.locator('h1, h2, h3').filter({ hasText: 'Between Heartbeats' }).count()) === 0)
  for (const s of SLUGS) {
    const r = await page.goto(BASE + `/worlds/${s}`, { waitUntil: 'load' })
    const t = await text(page)
    const entry = await page.locator('main a, main button').evaluateAll((els, re) => els.map((e) => (e.textContent ?? '').trim()).filter((x) => new RegExp(re).test(x)), ENTRY.source)
    const off = await page.locator('main a[href]').evaluateAll((as) => as.map((a) => a.href).filter((h) => !h.startsWith(location.origin)))
    const ok = r.status() === 200 && entry.length === 0 && off.length === 0 && /Protected Preview|Planned Content/.test(t) && (TAX[s] ? t.includes(TAX[s]) : true)
    check('F-W4', `/worlds/${s}: 200, honest availability label, ${TAX[s] ? 'approved taxonomy line, ' : ''}no entry control, no off-origin link`, ok, { status: r.status(), entry, off })
  }
  // No conflation: the world's own header shows only its own line, and any other taxonomy line on the page sits
  // inside the card of the world it belongs to (related-world cards).
  const NAME = { 'living-symphony': 'Living Symphony', 'living-orchestra': 'Living Orchestra', 'living-stage': 'Living Stage' }
  const conflict = []
  for (const s of Object.keys(TAX)) {
    await page.goto(BASE + `/worlds/${s}`, { waitUntil: 'load' })
    const head = (await page.locator('main section').first().innerText()).replace(/\s+/g, ' ')
    const own = Object.entries(TAX).filter(([, v]) => head.includes(v)).map(([k]) => k)
    if (JSON.stringify(own) !== JSON.stringify([s])) conflict.push({ s, head: own })
    const cards = await page.locator('.face-card').evaluateAll((cs) => cs.map((c) => c.innerText.replace(/\s+/g, ' ')))
    for (const c of cards) for (const [k, v] of Object.entries(TAX)) if (c.includes(v) && !c.includes(NAME[k])) conflict.push({ s, card: c.slice(0, 80), line: k })
  }
  check('F-W5', 'Symphony, Orchestra and Stage: own header shows only its own line; card lines sit with their own world (no conflation)', conflict.length === 0, { conflict })
  await page.goto(BASE + '/platforms', { waitUntil: 'networkidle' })
  const eco = await text(page)
  const pillars = await page.locator('.face-v3-pillars > li').evaluateAll((li) => li.map((x) => x.innerText.replace(/\s+/g, ' ')))
  check('F-W6', 'Ecosystem: approved headline and supporting line', eco.includes('One architecture. Four pillars.') && eco.includes('AvatarK brings together human intelligence, scientific understanding, creative expression and collective participation.'))
  check('F-W7', 'Ecosystem: four pillars with approved names; Continuum under DT4C only', pillars.length === 4 && ['Human Becoming', 'Scientific Intelligence', 'Media & Experiences', 'Collective Becoming'].every((n, i) => pillars[i].includes(n)) && /ArenaK · Continuum/.test(pillars[3]) && pillars.filter((p) => p.includes('Continuum')).length === 1, { pillars })
  const wk = await page.locator('section[aria-labelledby="worldk-title"]').innerText().catch(() => '')
  check('F-W8', 'Ecosystem: WorldK presented once, as the cross-pillar environment (not a pillar, not linked)', /Where the four pillars converge\./.test(wk) && /Persistent Living Worlds that connect understanding, creation and experience\./.test(wk) && !pillars.some((p) => p.includes('WorldK')) && (await page.locator('main a[href*="worldk"]').count()) === 0, { wk })
  const out = await page.locator('main a[href]').evaluateAll((as) => as.map((a) => a.getAttribute('href')))
  // OWNER-REVIEW-01 OR17/OR03: only same-origin Face pathways (pillars, WorldK -> Living Worlds, Ways in); no second Ecosystem destination.
  check('F-W9', 'Ecosystem: no product or WorldK host links (K-XLINK); exactly the OR17 same-origin pathways', JSON.stringify(out) === JSON.stringify(['/my-journey', '/ideas', '/watch', '/play', '/worlds', '/worlds', '/ideas', '/watch', '/play']), { out })
  await ctx.close()
}

// ---------- H16: Book discovery (selective, server-only; nothing bound in this build) ----------
if (sections.has('book')) {
  const { ctx, page } = await newPage({ viewport: { width: 1440, height: 900 } })
  const res = await page.goto(BASE + '/ideas', { waitUntil: 'networkidle' })
  const html = await res.text()
  const sec = page.locator('section[aria-labelledby="book-title"]')
  const bt = ((await sec.textContent()) ?? '').replace(/\s+/g, ' ') // textContent: the kicker is CSS-uppercased
  check('F-B1', 'Book identity: series, title, subtitle, Manuscript In Development, source notice', ['AI × Physics', 'The Architecture of Adaptive Becoming', 'From Scientific Intelligence to Persistent Living Worlds', 'Manuscript In Development', 'once they are released'].every((t) => bt.includes(t)), { bt: bt.slice(0, 300) })
  const dests = await page.locator('ul[aria-label="Book destinations"] > li').evaluateAll((li) => li.map((x) => ({ t: x.innerText.replace(/\s+/g, ' ').trim(), links: x.querySelectorAll('a,button').length })))
  const EXP = [['The Book', 'Manuscript In Development'], ['Read', 'Unavailable'], ['Living Companion', 'Unavailable'], ['Learning & Research', 'Planned Content'], ['My Reading', 'Unavailable']]
  check('F-B2', 'five Book destinations in order, each with its honest state; none is a link or control', dests.length === 5 && EXP.every(([n, l], i) => dests[i].t.startsWith(n) && dests[i].t.includes(l)) && dests.every((d) => d.links === 0), { dests })
  const hrefs = await page.locator('main a[href]').evaluateAll((as) => as.map((a) => a.getAttribute('href')))
  check('F-B3', 'no Reader, Companion or Book route is linked (unavailable destinations are not activated)', !hrefs.some((h) => /^\/(ideas\/|read|reader|companion|book|my-reading)/.test(h)), { hrefs })
  check('F-B4', 'no restricted content: no excerpts, equation markup, payload fields, refusal digests or loader marker in the served HTML', (await sec.locator('blockquote').count()) === 0 && !/approved_summary|approved_excerpts|excerpt_id|verbatim_text|katex|\$\$|\\\(|BR-GBOOK|9b31394c|972cbfdb|AVK-F2A-BOOK-LOADER|content\/face\/book-discovery/.test(html))
  const scripts = [...new Set(await page.locator('script[src]').evaluateAll((ss) => ss.map((s) => s.getAttribute('src'))))]
  const leaks = []
  for (const src of scripts) { const body = await (await page.request.get(new URL(src, BASE).href)).text(); for (const m of ['AVK-F2A-BOOK-LOADER-SERVER-ONLY', 'bookDiscoveryLoader', 'book-discovery/ro-v1.0', '9b31394cd28a5ef0', '972cbfdb354b24ed', 'HISTORICAL_REFUSALS', 'BOOK_EDITORIAL_RELEASE_APPROVALS']) if (body.includes(m)) leaks.push({ src, m }) }
  check('F-B5', 'public bundle exclusion: no client chunk carries the Book loader, gates or refusal digests', scripts.length > 0 && leaks.length === 0, { scripts: scripts.length, leaks })
  await ctx.close()
  for (const w of [320, 390]) {
    const m = await newPage({ viewport: { width: w, height: 800 } })
    await m.page.goto(BASE + '/ideas', { waitUntil: 'networkidle' })
    const ov = await m.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    const clipped = await m.page.locator('ul[aria-label="Book destinations"] > li').evaluateAll((li, vw) => li.filter((x) => { const b = x.getBoundingClientRect(); return b.left < 0 || b.right > vw + 1 }).length, w)
    check('F-B6', `@${w} /ideas Book destinations fit with no horizontal overflow`, ov <= 0 && clipped === 0, { ov, clipped })
    await m.ctx.close()
  }
}

// ---------- H20: Scientific Intelligence (five destinations, Water, explorations; nothing bound) ----------
if (sections.has('science')) {
  const { ctx, page } = await newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(BASE + '/ideas', { waitUntil: 'networkidle' })
  const dests = await page.locator('ul[aria-label="Scientific Intelligence destinations"] > li').evaluateAll((li) => li.map((x) => ({ t: x.innerText.replace(/\s+/g, ' ').trim(), links: x.querySelectorAll('a,button').length })))
  const EXP = [['Scientific Atlas', 'Planned Content'], ['Physical Systems Explorer', 'Unavailable'], ['Computational Laboratory', 'Planned Content'], ['Evidence Library', 'Unavailable'], ['My Investigations', 'Unavailable']]
  check('F-S1', 'five Scientific Intelligence destinations in order with honest states; none is a link or control', dests.length === 5 && EXP.every(([n, l], i) => dests[i].t.startsWith(n) && dests[i].t.includes(l)) && dests.every((d) => d.links === 0), { dests })
  check('F-S1b', 'no destination claims bound evidence', dests.every((d) => !/Qualified|Validated|Evidence bound/i.test(d.t)) && dests.filter((d) => d.t.includes('Evidence not bound')).length === 3, { dests })
  const st = {}
  for (const p of ['/ideas/atlas', '/ideas/scientific-atlas', '/ideas/explorer', '/ideas/laboratory', '/ideas/evidence', '/ideas/investigations', '/atlas', '/science', '/book', '/read']) st[p] = (await page.request.get(BASE + p, { maxRedirects: 0 })).status()
  check('F-S2', 'missing destination routes are not activated (404)', Object.values(st).every((s) => s === 404), st)
  const water = ((await page.locator('section[aria-labelledby="water-title"]').textContent()) ?? '').replace(/\s+/g, ' ') // textContent: kicker is CSS-uppercased
  const D = [['Afsluitdijk, Netherlands', 'Existing Netherlands infrastructure.'], ['Colorado River, United States', 'Existing United States basin and infrastructure.'], ['Kalpasar, India', 'Proposed Gulf of Khambhat infrastructure.']]
  check('F-S3', 'Water within the Scientific Atlas: three domains with descriptors verbatim and the owner-approved introduction and qualification (OD-J03; FINAL-02B pin move)', /Scientific Atlas/.test(water) && D.every(([a, b]) => water.includes(a) && water.includes(b)) && water.includes('Three regions. Three approaches to water. Explore how societies understand, manage and reshape their relationship with water across generations.') && water.includes('A comparative research exploration of existing and proposed infrastructure. No institutional partnership or direct historical causality is implied.'), { water: water.slice(0, 400) })
  const kal = (await page.locator('section[aria-labelledby="water-title"] li.face-v3-item', { hasText: 'Kalpasar, India' }).innerText()).replace(/\s+/g, ' ')
  const main = await text(page)
  check('F-S4', 'Kalpasar is proposed, never completed; no causal, partnership, coastal or restricted-aspiration claim on the page', kal.includes('Proposed Infrastructure') && !/\b(completed|operational)\b/i.test(kal) && !/\bMAF\b|acre[- ]feet|in partnership|inspired by|coastal applicab/i.test(main), { kal })
  const exps = await page.locator('section[aria-labelledby="exp-title"] li.face-v3-item').evaluateAll((li) => li.map((x) => x.innerText.replace(/\s+/g, ' ')))
  check('F-S5', 'seven explorations: each a planned experience with evidence not bound; none claims availability or qualified evidence', exps.length === 7 && exps.every((e) => e.includes('Planned Content') && e.includes('Evidence not bound') && !/Available|Qualified|Prototype|Validated/.test(e)), { exps })
  check('F-S6', 'Computational Laboratory: Living Engine stages 4 and 5 inactive; no numeric result or validation claim', /Computational Laboratory/.test(main) && (main.match(/Inactive\./g) ?? []).length === 2 && !/0\.000|residual|validated/i.test(main))
  check('F-S7', 'science media stays three labelled placeholders (no image requested)', (await page.locator('section[aria-labelledby="water-title"] figure.face-v3-asset--placeholder').count()) === 3 && (await page.locator('main img').count()) === 0)
  await ctx.close()
  for (const w of [320, 390]) {
    const m = await newPage({ viewport: { width: w, height: 800 } })
    await m.page.goto(BASE + '/ideas', { waitUntil: 'networkidle' })
    const ov = await m.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    check('F-S8', `@${w} /ideas science sections have no horizontal overflow`, ov <= 0, { ov })
    await m.ctx.close()
  }
}

// ---------- H24: Watch (catalogue-honest; OA-8 priority only where the catalogue permits) ----------
if (sections.has('watch')) {
  const { ctx, page } = await newPage({ viewport: { width: 1440, height: 900 } })
  const res = await page.goto(BASE + '/watch', { waitUntil: 'networkidle' })
  const html = await res.text()
  const t = await text(page)
  // the catalogue list only (the page also shows world navigation cards, which are not Watch titles)
  const titles = await page.locator('section[aria-labelledby="watch-list-title"] article [id^="watch-"]').allInnerTexts()
  check('F-V1', 'Watch lists the reconciled catalogue titles (4 Adhi Yogi) with honest status; no invented Forest or Symphony film', res.status() === 200 && titles.length === 4 && ['Adhi Yogi — Origin', 'Adhi Yogi — Remembrance', 'Adhi Yogi — Alignment'].every((x) => t.includes(x)) && !/Living Forest|Living Symphony|Between Heartbeats/.test(titles.join(' ')), { titles })
  check('F-V2', 'no playback surface or media URL is fabricated (no video/audio/iframe/source, no stream or trailer URL)', (await page.locator('main video, main audio, main iframe, main source').count()) === 0 && !/\.m3u8|\.mp4|\.webm|trailer|playback_url|poster=/i.test(html))
  const ctrls = await page.locator('main a, main button').evaluateAll((els, re) => els.map((e) => (e.textContent ?? '').trim()).filter((x) => new RegExp(re).test(x) || /^(Watch now|Play)\b/.test(x)), ENTRY.source)
  check('F-V3', 'no "Watch now", "Play" or entry control for a title that is not watchable', ctrls.length === 0, { ctrls })
  const m = await newPage({ viewport: { width: 390, height: 800 } })
  await m.page.goto(BASE + '/watch', { waitUntil: 'networkidle' })
  const ov = await m.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  check('F-V4', '@390 /watch has no horizontal overflow', ov <= 0, { ov })
  await m.ctx.close(); await ctx.close()
}

// ---------- H25: consumer journeys (keyboard/pointer navigation through real links only) ----------
if (sections.has('journeys')) {
  const SECRET = /token|code=|session|password|secret|email=|access_token|id_token|state=/i
  const urls = []
  const go = async (page, link, expect) => {
    await Promise.all([page.waitForURL((u) => u.pathname === expect, { timeout: 15000 }), link.click()])
    await page.waitForLoadState('networkidle'); urls.push(page.url())
    return page
  }
  for (const w of [1440, 390]) {
    const { ctx, page } = await newPage({ viewport: { width: w, height: w < 768 ? 800 : 900 } })
    const nav = (name) => (w < 768 ? page.locator('.face-bottom-bar') : page.locator('header.face-header')).getByRole('link', { name, exact: true })
    const tag = `@${w}`
    // J-1 Discover -> Worlds -> Forest
    await page.goto(BASE + '/', { waitUntil: 'networkidle' }); urls.push(page.url())
    await go(page, nav('Living Worlds'), '/worlds')
    await go(page, page.locator('main a[href="/worlds/living-forest"]').first(), '/worlds/living-forest')
    const forest = await text(page)
    const forestEntry = await page.locator('main a, main button').evaluateAll((els) => els.map((e) => (e.textContent ?? '').trim()).filter((x) => /^Enter Living Forest\b/.test(x)))
    check('F-J1', `${tag} Discover → Worlds → Forest reaches the Forest page; no "Enter Living Forest" control`, /Living Forest/.test(forest) && forestEntry.length === 0, { forestEntry })
    // J-2 Discover -> Ideas -> Book
    await page.goto(BASE + '/', { waitUntil: 'networkidle' })
    await go(page, nav('Ideas & Research'), '/ideas')
    const book = page.locator('#book-title')
    check('F-J2', `${tag} Discover → Ideas → Book: the Book is presented, unavailable, with its destinations`, (await book.count()) === 1 && (await page.locator('ul[aria-label="Book destinations"] > li').count()) === 5)
    // J-3 Ideas -> Atlas ; J-4 Ideas -> Water -> connected world
    const atlas = await page.locator('ul[aria-label="Scientific Intelligence destinations"] > li[data-destination="atlas"]').innerText().catch(() => '')
    check('F-J3', `${tag} Ideas → Scientific Atlas is named with its honest state (no route activated)`, /Scientific Atlas/.test(atlas) && /Planned Content/.test(atlas))
    await page.locator('#water-title').scrollIntoViewIfNeeded()
    await go(page, page.locator('section[aria-labelledby="water-title"] .face-pill a[href="/worlds/living-frontier"]').first(), '/worlds/living-frontier')
    check('F-J4', `${tag} Ideas → Water → connected world (Colorado River → Living Frontier) navigates same-origin`, new URL(page.url()).origin === BASE)
    // J-5 Discover -> Ecosystem
    await page.goto(BASE + '/', { waitUntil: 'networkidle' })
    await go(page, nav('Ecosystem'), '/platforms')
    check('F-J5', `${tag} Discover → Ecosystem shows the four pillars`, (await page.locator('.face-v3-pillars > li').count()) === 4)
    // J-6 Discover -> My Journey
    await page.goto(BASE + '/', { waitUntil: 'networkidle' })
    await go(page, nav('My Journey'), '/my-journey')
    check('F-J6', `${tag} Discover → My Journey renders (200, main present)`, (await page.locator('main h1').count()) >= 1)
    // J-7 Discover -> Watch (homepage link)
    await page.goto(BASE + '/', { waitUntil: 'networkidle' })
    // OR08: Watch is also in the (hidden on mobile) header nav now; follow the homepage's own link.
    await go(page, page.locator('main a[href="/watch"]').first(), '/watch')
    check('F-J7', `${tag} Discover → Watch reaches the catalogue-honest Watch page`, (await page.locator('main h1').count()) >= 1)
    // Back navigation restores the previous destination
    await page.goBack({ waitUntil: 'networkidle' })
    check('F-J8', `${tag} browser Back returns to Discover`, new URL(page.url()).pathname === '/')
    await ctx.close()
  }
  const bad = urls.filter((u) => SECRET.test(u) || new URL(u).origin !== BASE)
  check('F-J9', 'no journey URL carries private state, tokens or credentials, or leaves the origin', bad.length === 0, { bad, n: urls.length })
}

// ---------- H26: integrated accessibility (automated evidence only; Chromium; not WCAG conformance) ----------
if (sections.has('a11y')) {
  const { readFileSync } = await import('node:fs')
  const AXE = readFileSync(req.resolve('axe-core/axe.min.js'), 'utf8')
  const PAGES = ['/', '/worlds', '/worlds/living-forest', '/ideas', '/platforms', '/my-journey', '/watch']
  const SPACING = '*{line-height:1.5 !important;letter-spacing:0.12em !important;word-spacing:0.16em !important}p{margin-bottom:2em !important}'
  const clippedText = (page) => page.evaluate(() => [...document.querySelectorAll('main h1, main h2, main h3, main p, main li, main a, main button, main span.face-v3-badge')].filter((e) => {
    const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return false
    const hides = (v) => v === 'hidden' || v === 'clip'
    return (hides(cs.overflowX) && e.scrollWidth > e.clientWidth + 1) || (hides(cs.overflowY) && e.scrollHeight > e.clientHeight + 1)
  }).map((e) => (e.textContent ?? '').trim().slice(0, 40)))
  for (const w of [390, 1440]) {
    const { ctx, page } = await newPage({ viewport: { width: w, height: 900 } })
    const bad = []
    for (const p of PAGES) {
      await page.goto(BASE + p, { waitUntil: 'networkidle' }); await page.addStyleTag({ content: SPACING }); await page.waitForTimeout(150)
      const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      const cl = await clippedText(page)
      if (ov > 0 || cl.length) bad.push({ p, ov, cl: cl.slice(0, 4) })
    }
    check('F-A1', `@${w} text spacing (WCAG 1.4.12 overrides): no horizontal overflow and no clipped text on ${PAGES.length} pages`, bad.length === 0, { bad })
    await ctx.close()
  }
  {
    // 200% enlargement: (a) 1280 px at 200% browser zoom == 640 CSS px; (b) root font size doubled at 1280 px.
    const bad = []
    for (const [w, fs] of [[640, null], [1280, '200%']]) {
      const { ctx, page } = await newPage({ viewport: { width: w, height: 900 } })
      for (const p of PAGES) {
        await page.goto(BASE + p, { waitUntil: 'networkidle' })
        if (fs) { await page.addStyleTag({ content: `html{font-size:${fs} !important}` }); await page.waitForTimeout(150) }
        const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        const cl = await clippedText(page)
        if (ov > 0 || cl.length) bad.push({ w, fs, p, ov, cl: cl.slice(0, 4) })
      }
      await ctx.close()
    }
    check('F-A2', 'text enlargement 200% (zoom-equivalent 640 px, and doubled root font at 1280 px): no overflow or clipped text', bad.length === 0, { bad })
  }
  {
    const { ctx, page } = await newPage({ viewport: { width: 1440, height: 900 } })
    const unnamed = []; const fakeCtl = []
    for (const p of PAGES) {
      await page.goto(BASE + p, { waitUntil: 'networkidle' })
      const r = await page.evaluate(() => {
        const name = (e) => (e.getAttribute('aria-label') ?? (e.getAttribute('aria-labelledby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent ?? '').join(' ').trim() ?? '').trim()
          || [...(e.labels ?? [])].map((l) => l.textContent).join(' ').trim() || (e.getAttribute('title') ?? '').trim()
          || (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.tagName) ? '' : (e.textContent ?? '').trim()) || [...e.querySelectorAll('img[alt]')].map((i) => i.alt).join('')
        const ctl = [...document.querySelectorAll('a[href], button, [role="button"], [role="link"], input, select, textarea')]
        return { unnamed: ctl.filter((e) => !name(e)).map((e) => e.outerHTML.slice(0, 80)),
          // an unavailable state must never be reachable as a control: aria-disabled markers must not be focusable or be a/button;
          // no href-less links; Book/Science destinations contain no control. (Button-STYLED non-focusable state markers
          // pre-exist at 3908d96 and are recorded as an observation for manual review, not asserted here.)
          fake: [...document.querySelectorAll('[aria-disabled="true"]')].filter((e) => e.tabIndex >= 0 || e.matches('a[href], button, [role="button"], [role="link"]'))
            .concat([...document.querySelectorAll('a:not([href]), [role="link"]:not([href]), .face-v3-destination[tabindex], .face-v3-destination a, .face-v3-destination button')]).map((e) => e.outerHTML.slice(0, 80)) }
      })
      if (r.unnamed.length) unnamed.push({ p, u: r.unnamed }); if (r.fake.length) fakeCtl.push({ p, f: r.fake })
    }
    check('F-A3', 'every link and control on the consumer pages has an accessible name', unnamed.length === 0, { unnamed })
    check('F-A4', 'unavailable semantics: unavailable destinations are plain text (no disabled links, no href-less links, not focusable)', fakeCtl.length === 0, { fakeCtl })
    // focus restoration from the labels dialog on /ideas
    await page.goto(BASE + '/ideas', { waitUntil: 'networkidle' })
    const trig = page.getByRole('button', { name: 'What do these labels mean?' }).first()
    await trig.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(200)
    const open = await page.getByRole('dialog').isVisible().catch(() => false)
    await page.keyboard.press('Escape'); await page.waitForTimeout(200)
    const back = await page.evaluate(() => document.activeElement?.textContent?.trim())
    check('F-A5', '/ideas: label dialog opens by keyboard and Escape restores focus to its trigger', open && back === 'What do these labels mean?', { open, back })
    // placeholder media fallback is labelled and not announced as an image
    const figs = await page.locator('main figure.face-v3-asset--placeholder').evaluateAll((fs) => fs.map((f) => ({ cap: f.querySelector('figcaption')?.textContent?.trim(), img: f.querySelectorAll('img').length, role: f.getAttribute('role') })))
    // FINAL-02B J11 (AC-J11-2): 3 Water + Engine W13 placements; exact count kept.
    check('F-A6', 'media fallback: every placeholder has a visible caption and no image element', figs.length === 4 && figs.every((f) => f.cap === 'Illustrative placeholder image.' && f.img === 0), { figs })
    await ctx.close()
  }
  for (const w of [390, 1440]) {
    const { ctx, page } = await newPage({ viewport: { width: w, height: 900 } })
    const v = []
    for (const p of ['/ideas', '/watch', '/platforms', '/']) {
      await page.goto(BASE + p, { waitUntil: 'networkidle' }); await page.addScriptTag({ content: AXE })
      const r = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'rule', values: ['color-contrast', 'link-name', 'button-name', 'list', 'listitem', 'heading-order', 'aria-allowed-attr', 'region'] } })).violations.map((x) => ({ id: x.id, n: x.nodes.length, t: x.nodes.slice(0, 2).map((n) => n.target.join(' ')) })))
      if (r.length) v.push({ p, r })
    }
    check('F-A7', `@${w} axe (contrast, names, list semantics, heading order, regions) on /, /ideas, /platforms, /watch: no violations`, v.length === 0, { v })
    await ctx.close()
  }
}

await browser.close()
const passed = results.filter((r) => r.ok).length
console.log(`\nface-v3-f02a [${[...sections].join(',')}]: ${passed}/${results.length} passed`)
if (OUT) writeFileSync(OUT, JSON.stringify({ base: BASE, sections: [...sections], passed, total: results.length, results }, null, 1))
process.exit(passed === results.length ? 0 : 1)
