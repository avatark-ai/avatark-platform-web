// AVK-FACE-V3-FINAL-02B: browser qualification for J05-J22 (complements f02a and the V3 suites; replaces nothing).
//   FACE_E2E_MODULES=/path/node_modules node scripts/v3/face-v3-e2e-f02b.mjs <base> [out.json] [sections]
// sections: editorial,status,visual,media,transitions,watch,worldk,identity,widths (default all). Loopback consumer build only.
// Check ids use the B- prefix (FINAL-02B) so they cannot collide with f02a (F-) or decision ids. Automated evidence only.
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const MODULES = process.env.FACE_E2E_MODULES
if (!MODULES) { console.error('set FACE_E2E_MODULES'); process.exit(2) }
const req = createRequire(join(MODULES, 'noop.js'))
const { chromium } = req('playwright')
const [BASE, OUT, SEC] = process.argv.slice(2)
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(BASE ?? '')) { console.error('loopback base required'); process.exit(2) }
const sections = new Set((SEC || 'editorial,status,visual,media,transitions,watch,worldk,identity,journeys,widths').split(','))
const results = []
const check = (id, name, ok, detail = {}) => { results.push({ id, name, ok: Boolean(ok), detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  ${name}${ok ? '' : '  -> ' + JSON.stringify(detail).slice(0, 600)}`) }
const browser = await chromium.launch()
const newPage = async (opts = {}) => { const ctx = await browser.newContext({ reducedMotion: 'reduce', ...opts }); const page = await ctx.newPage(); return { ctx, page } }
const tc = async (loc) => ((await loc.textContent()) ?? '').replace(/\s+/g, ' ')

// ---------- J05/J06: approved editorial and subject taxonomy ----------
if (sections.has('editorial')) {
  const { ctx, page } = await newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(BASE + '/ideas', { waitUntil: 'networkidle' })
  const water = await tc(page.locator('section[aria-labelledby="water-title"]'))
  check('B-E1', 'TR-16 (OD-J03): owner introduction and qualification verbatim; the replaced engineering line is gone', water.includes('Three regions. Three approaches to water. Explore how societies understand, manage and reshape their relationship with water across generations.') && water.includes('A comparative research exploration of existing and proposed infrastructure. No institutional partnership or direct historical causality is implied.') && !water.includes('Three water systems, compared side by side'))
  check('B-E2', 'TR-21 (OD-J04): composed scientific section labels unchanged', water.includes('Scientific Atlas · EXP-01 · The Future of Water') && (await tc(page.locator('section[aria-labelledby="engine-title"]'))).includes('Computational Laboratory · Principal Scientific & Industrial Demonstrator'))
  const SUBJ = ['Hydrology, water infrastructure and civilizational systems.', 'Geothermal energy and coupled physical systems.', 'Agricultural and industrial systems intelligence.', 'Acoustics, physical modeling and human expression.', 'Computational economics and scientific trust.', 'Human-centered intelligence and digital twins.', 'Collective modeling and participatory systems.']
  const exps = await page.locator('section[aria-labelledby="exp-title"] li.face-v3-item').evaluateAll((li) => li.map((x) => x.textContent.replace(/\s+/g, ' ')))
  check('B-E3', 'J06: seven subject classifications in order, each with Planned Content and Evidence not bound (subject implies no validation or availability)', exps.length === 7 && SUBJ.every((s, i) => exps[i].includes(s) && exps[i].includes('Planned Content') && exps[i].includes('Evidence not bound')) && !exps.some((e) => /Validated|Qualified scientific|Available now|Research program|Engineering prototype/.test(e)), { exps })
  await page.goto(BASE + '/', { waitUntil: 'networkidle' })
  const home = await tc(page.locator('main'))
  check('B-E4', 'accepted homepage copy preserved (headline, flagship line, CTA, threshold notice, TR-15)', ['The world is not finished.', 'Neither are we.', 'The forest calls. The forest remembers. The forest changes.', 'Discover Living Forest', 'Explore the story and landscape. World entry is not open to visitors yet.', 'Part of the Scientific Atlas in Ideas & Research.'].every((s) => home.includes(s)) && !/Enter Living Forest/.test(home))
  await ctx.close()
}

// ---------- J07: unavailable states are information, not controls ----------
if (sections.has('status')) {
  for (const w of [390, 1440]) {
    const { ctx, page } = await newPage({ viewport: { width: w, height: 900 } })
    const bad = []; const seen = {}
    for (const p of ['/', '/worlds', '/worlds/living-forest', '/worlds/living-vrindavan', '/worlds/living-symphony', '/ideas', '/platforms', '/my-journey', '/watch']) {
      await page.goto(BASE + p, { waitUntil: 'networkidle' })
      const r = await page.evaluate(() => ({
        btnLike: [...document.querySelectorAll('[aria-disabled="true"]')].filter((e) => !e.matches('button')).map((e) => e.outerHTML.slice(0, 90)),
        notes: [...document.querySelectorAll('.face-v3-status')].map((e) => ({ state: e.dataset.capabilityState, text: e.textContent.trim(), tab: e.tabIndex, role: e.getAttribute('role'), tag: e.tagName, cursor: getComputedStyle(e).cursor, border: parseFloat(getComputedStyle(e).borderTopWidth) + parseFloat(getComputedStyle(e).borderLeftWidth) })),
      }))
      if (r.btnLike.length) bad.push({ p, btnLike: r.btnLike })
      for (const n of r.notes) { seen[`${p}|${n.state}|${n.text}`] = n; if (n.tab >= 0 || n.role || n.tag !== 'P' || n.cursor === 'not-allowed' || n.cursor === 'pointer' || n.border > 0) bad.push({ p, n }) }
    }
    check('B-S1', `@${w} no aria-disabled button-like markers; every status note is non-focusable plain text with no control affordance`, bad.length === 0, { bad })
    const keys = Object.keys(seen)
    check('B-S2', `@${w} world entry states are distinct and accurate (Forest/Sea restricted, Vrindavan/Symphony planned); wording unchanged`, keys.includes('/worlds/living-forest|restricted|Not open to visitors yet') && keys.includes('/worlds/living-vrindavan|planned|Not open to visitors yet') && keys.includes('/worlds/living-symphony|planned|Not open to visitors yet'), { keys })
    check('B-S3', `@${w} My Journey sign-in is an informational "unavailable" status with its accurate sentence`, keys.includes('/my-journey|unavailable|Sign-in is not available in this build'), { keys })
    // keyboard: Tab never lands on a status note
    await page.goto(BASE + '/worlds/living-forest', { waitUntil: 'networkidle' })
    let landed = false
    for (let i = 0; i < 40; i++) { await page.keyboard.press('Tab'); if (await page.evaluate(() => Boolean(document.activeElement?.closest('.face-v3-status')))) landed = true }
    check('B-S4', `@${w} keyboard focus never lands on a status note`, !landed)
    await ctx.close()
  }
  // account menu (client component) shows the status note when opened
  const { ctx, page } = await newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(BASE + '/ideas', { waitUntil: 'networkidle' })
  await page.locator('.face-account__button').click()
  const note = page.locator('.face-account .face-v3-status')
  check('B-S5', 'account menu: sign-in unavailability is an informational status (not a disabled button) and Escape restores focus', (await note.count()) === 1 && (await note.getAttribute('data-capability-state')) === 'unavailable' && await (async () => { await page.keyboard.press('Escape'); return page.evaluate(() => document.activeElement?.classList.contains('face-account__button')) })())
  await ctx.close()
}

// ---------- J08: demonstrated visual defects corrected ----------
if (sections.has('visual')) {
  const { ctx, page } = await newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(BASE + '/ideas', { waitUntil: 'networkidle' })
  const cards = await page.locator('section[aria-labelledby="water-title"] li.face-v3-item').evaluateAll((li) => li.map((x) => { const f = x.querySelector('figure').getBoundingClientRect(); const a = x.querySelector('.face-v3-asset__art').getBoundingClientRect(); return { over: Math.round(a.right - f.right), h3: Math.round(x.querySelector('h3').getBoundingClientRect().top), art: Math.round(a.height) } }))
  check('B-V1', '@1440 Water cards: placeholder art stays inside its figure and headings align across the row', cards.every((c) => c.over <= 0) && new Set(cards.map((c) => c.h3)).size === 1 && new Set(cards.map((c) => c.art)).size === 1, { cards })
  const items = await page.locator('main li.face-v3-item').evaluateAll((li) => li.filter((x) => { const f = x.querySelector('figure, .face-v3-asset__art'); if (!f) return false; return f.getBoundingClientRect().right > x.getBoundingClientRect().right - 1 }).length)
  check('B-V2', '@1440 /ideas: no card content overflows its card', items === 0, { items })
  await page.goto(BASE + '/', { waitUntil: 'networkidle' })
  const spot = await page.evaluate(() => { const f = document.querySelector('.face-spotlight > figure'); const art = f.querySelector('.face-art').getBoundingClientRect(); const cap = f.querySelector('figcaption').getBoundingClientRect(); const fb = f.getBoundingClientRect(); return { gap: Math.round(cap.top - art.bottom), fill: Math.round(art.height / fb.height * 100), capInset: Math.round(cap.left - fb.left + parseFloat(getComputedStyle(f.querySelector('figcaption')).paddingLeft)) } })
  check('B-V3', '@1440 spotlight art fills its column (no blank band above the caption) and the caption is inset', spot.gap <= 16 && spot.fill >= 85 && spot.capInset >= 12, spot)
  await ctx.close()
  const m = await newPage({ viewport: { width: 390, height: 844 } })
  await m.page.goto(BASE + '/', { waitUntil: 'networkidle' })
  const ms = await m.page.evaluate(() => { const f = document.querySelector('.face-spotlight > figure'); const art = f.querySelector('.face-art').getBoundingClientRect(); return { ratio: Math.round(art.width / art.height * 100) / 100 } })
  check('B-V4', '@390 spotlight keeps its stacked 16:10 art', Math.abs(ms.ratio - 1.6) < 0.05, ms)
  // bottom bar: at every scroll position, any content can be scrolled clear of it; full-page capture placement is an artifact
  const r = await m.page.evaluate(async () => {
    const bar = document.querySelector('.face-bottom-bar'); const cs = getComputedStyle(bar)
    window.scrollTo(0, document.documentElement.scrollHeight); await new Promise((res) => setTimeout(res, 300))
    const barTop = bar.getBoundingClientRect().top
    const hidden = [...document.querySelectorAll('footer a, footer button, footer p, footer span, footer li, main a, main button')].filter((e) => { const b = e.getBoundingClientRect(); return b.height > 0 && b.bottom > barTop + 0.5 }).map((e) => e.textContent.trim().slice(0, 30))
    return { position: cs.position, barTop: Math.round(barTop), hiddenAtBottom: hidden }
  })
  check('B-V5', '@390 bottom bar is fixed (full-page captures paint it at the first-viewport position); at maximum scroll no footer text, link or control extends beneath it', r.position === 'fixed' && r.hiddenAtBottom.length === 0, r)
  await m.ctx.close()
}

// ---------- J11/J12: placements (honest fallback; no media is cleared) ----------
if (sections.has('media')) {
  const { MEDIA_PLACEMENTS } = await import(new URL('../../lib/face/v3/mediaPlacement.ts', import.meta.url).href)
  for (const [bp, w, h] of [['mobile', 390, 844], ['tablet', 768, 1024], ['desktop', 1440, 900]]) {
    const { ctx, page } = await newPage({ viewport: { width: w, height: h } })
    const external = []
    page.on('request', (r) => { const u = new URL(r.url()); if (!['127.0.0.1', 'localhost'].includes(u.hostname) && u.protocol !== 'data:') external.push(r.url()) })
    const rows = []
    for (const route of ['/', '/ideas']) {
      await page.goto(BASE + route, { waitUntil: 'networkidle' })
      for (const pl of MEDIA_PLACEMENTS.filter((x) => x.route === route)) {
        const m = await page.evaluate((rid) => {
          const f = [...document.querySelectorAll(`figure[data-requirement="${rid}"]`)]
          if (f.length !== 1) return { n: f.length }
          const fig = f[0]; const art = fig.classList.contains('face-v3-asset--hero') ? fig : (fig.querySelector('.face-art, .face-v3-asset__art') ?? fig)
          const r = art.getBoundingClientRect(); const cap = fig.querySelector('figcaption')
          return { n: 1, w: r.width, h: r.height, img: fig.querySelectorAll('img').length, cap: cap?.textContent.trim() ?? null, artHidden: (() => { const d = [...fig.querySelectorAll('canvas, .face-art, .face-v3-asset__art')]; return d.length > 0 && d.every((e) => e.getAttribute('aria-hidden') === 'true') ? 'true' : JSON.stringify(d.map((e) => e.getAttribute('aria-hidden'))) })() }
        }, pl.requirementId)
        const [a, b] = pl.crops[bp].aspect.split('/').map(Number)
        rows.push({ id: pl.placementId, ...m, guide: pl.crops[bp].aspect, dev: m.n === 1 ? Math.abs((m.w / m.h) / (a / b) - 1) : null, min2x: m.n === 1 ? pl.crops[bp].minRenditionWidth >= 2 * Math.round(m.w) : null })
      }
    }
    check('B-M1', `@${w} all ${MEDIA_PLACEMENTS.length} priority placements render once through the gate as the labelled placeholder (no <img>, decorative art hidden)`, rows.length === MEDIA_PLACEMENTS.length && rows.every((r) => r.n === 1 && r.img === 0 && r.cap === 'Illustrative placeholder image.' && r.artHidden === 'true'), { bad: rows.filter((r) => !(r.n === 1 && r.img === 0 && r.cap === 'Illustrative placeholder image.' && r.artHidden === 'true')) })
    check('B-M2', `@${w} (${bp}) crop guidance matches every rendered frame within 6 % and min rendition covers 2x CSS width`, rows.every((r) => r.dev !== null && r.dev <= 0.06 && r.min2x), { bad: rows.filter((r) => !(r.dev <= 0.06 && r.min2x)).map((r) => ({ id: r.id, guide: r.guide, w: Math.round(r.w), h: Math.round(r.h), dev: r.dev })) })
    check('B-M3', `@${w} no request leaves loopback (no stock, CDN or untrusted media origin)`, external.length === 0, { external: external.slice(0, 5) })
    await ctx.close()
  }
  // reduced motion: the hero canvas never animates; animated otherwise (decorative only)
  for (const rm of ['reduce', 'no-preference']) {
    const { ctx, page } = await newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: rm })
    await page.goto(BASE + '/', { waitUntil: 'networkidle' }); await page.waitForTimeout(400)
    const motion = await page.evaluate(() => [...document.querySelectorAll('canvas')].map((c) => c.dataset.motion))
    check('B-M4', `reduced-motion=${rm}: hero canvases are ${rm === 'reduce' ? 'static' : 'animated'} and decorative`, motion.length > 0 && motion.every((m) => m === (rm === 'reduce' ? 'static' : 'animated')), { motion })
    await ctx.close()
  }
}

// ---------- J15: cinematic transition compatibility (K-XLINK: no outbound product link is activated) ----------
const CRED = /[?&#](token|access_token|id_token|refresh_token|code|session|sid|key|apikey|password|secret|auth)=/i
const ROUTES = ['/', '/worlds', '/worlds/living-forest', '/worlds/living-forest/threshold', '/worlds/living-symphony', '/ideas', '/platforms', '/my-journey', '/watch', '/discover']
if (sections.has('transitions')) {
  const { ctx, page } = await newPage({ viewport: { width: 1440, height: 900 } })
  const off = []; const cred = []
  for (const r of ROUTES) {
    const res = await page.goto(BASE + r, { waitUntil: 'networkidle' })
    const inv = await page.evaluate(() => [...document.querySelectorAll('a[href], form[action], iframe[src], video, audio, source[src]')].map((e) => e.getAttribute('href') ?? e.getAttribute('action') ?? e.getAttribute('src') ?? e.tagName))
    for (const h of inv) { const u = new URL(h, BASE + r); if (u.origin !== new URL(BASE).origin) off.push({ r, h }); if (CRED.test(h)) cred.push({ r, h }) }
    if (res.status() !== 200) off.push({ r, status: res.status() })
  }
  check('B-T1', `outbound inventory over ${ROUTES.length} routes: no CinemaK, StreamK, WorldK or other off-origin link, form, frame or media source`, off.length === 0, { off })
  check('B-T2', 'no URL on any visited route carries a credential, token, code or session parameter', cred.length === 0, { cred })
  // inbound: a visitor returning from CinemaK/StreamK (or any referrer) with hostile parameters
  const hostile = '?src=cinemak&c=lf-premiere&returnTo=https%3A%2F%2Fevil.test%2Fx&next=%2F%2Fevil.test&redirect=https://evil.test&token=sk-secret-1&access_token=at-secret-2&code=c0de'
  const hops = []; const onResp = (x) => { if (x.request().isNavigationRequest() && x.request().frame() === page.mainFrame()) hops.push([x.status(), x.url()]) }
  page.on('response', onResp)
  const res = await page.goto(BASE + '/go/living-forest' + hostile, { waitUntil: 'networkidle' })
  page.off('response', onResp)
  const html = await page.content(); const url = new URL(page.url())
  const hrefs = await page.locator('a[href]').evaluateAll((as) => as.map((a) => a.getAttribute('href')))
  // The proxy canonicalises /go with a same-origin 307 that drops every non-allowlisted parameter (proxy.ts).
  check('B-T3', 'return path: /go/<world> with hostile return/redirect/token params: every hop same-origin, final URL and page carry none of them, links stay internal', res.status() === 200 && hops.every(([, u]) => new URL(u).origin === new URL(BASE).origin) && url.pathname === '/go/living-forest' && !/returnTo|next=|redirect=|token|code=/.test(url.search) && !/evil\.test|sk-secret|at-secret|c0de/.test(html) && hrefs.every((h) => (h.startsWith('/') && !h.startsWith('//')) || /^#[a-z-]+$/.test(h)), { hops, final: url.href, leaked: (html.match(/evil\.test|sk-secret|at-secret|c0de/g) ?? []).slice(0, 3) })
  const note = (await page.locator('.face-threshold, main').first().textContent() ?? '').replace(/\s+/g, ' ')
  check('B-T4', 'an unlisted referrer (cinemak) is shown generically, not trusted as a source; the world destination is the same-origin threshold', /a shared link/.test(note) || /You arrived from a shared link/.test(html), { note: note.slice(0, 160) })
  const nf = await page.goto(BASE + '/go/living-nowhere?src=streamk', { waitUntil: 'networkidle' })
  check('B-T5', 'unknown destination: /go/<unknown> is 404 with no redirect', nf.status() === 404 && new URL(page.url()).pathname === '/go/living-nowhere', { status: nf.status() })
  await ctx.close()
}

// ---------- J16: Watch (desktop and mobile) ----------
if (sections.has('watch')) {
  for (const w of [390, 1440]) {
    const { ctx, page } = await newPage({ viewport: { width: w, height: 900 } })
    await page.goto(BASE + '/watch', { waitUntil: 'networkidle' })
    const r = await page.evaluate(() => {
      const list = document.querySelector('section[aria-labelledby="watch-list-title"]')
      const cards = list ? [...list.querySelectorAll('article')].map((a) => ({ title: a.querySelector('h3')?.textContent.trim(), status: a.querySelector('.face-badge')?.textContent.trim(), links: a.querySelectorAll('a').length, labelled: a.getAttribute('aria-labelledby') === a.querySelector('h3')?.id })) : []
      return { cards, media: document.querySelectorAll('main img, main video, main iframe, main audio').length, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, text: list?.textContent ?? '' }
    })
    const titles = r.cards.map((c) => c.title)
    check('B-W1', `@${w} Watch lists exactly the 4 governed Adhi Yogi-family titles (preserved), each labelled by its heading with an honest status`, JSON.stringify(titles) === JSON.stringify(['Adhi Yogi — Origin', 'Adhi Yogi — Remembrance', 'Adhi Yogi — Alignment', 'Adhi Yogi']) && r.cards.every((c) => c.labelled && /^(In development|Not available to watch yet)$/.test(c.status)), { cards: r.cards })
    check('B-W2', `@${w} unavailable playback and missing posters: no play control, link, image, video or frame on any card; no Living Forest/Symphony film fabricated`, r.cards.every((c) => c.links === 0) && r.media === 0 && !/cinemak-lf-film|Living Forest|Living Symphony|Between Heartbeats/.test(r.text), { media: r.media })
    check('B-W3', `@${w} no horizontal overflow`, r.overflow <= 0, { overflow: r.overflow })
    await ctx.close()
  }
}

// ---------- J17: WorldK destination reconciliation (read-only; no entry activated) ----------
// Expected labels come from the J17 reconciliation with WorldK's portal registry (PREVIEW -> Protected Preview,
// COMING_SOON -> Planned Content); evidence/J17-worldk-reconciliation.json.
const WORLD_SLUGS = ['living-forest', 'living-vrindavan', 'living-sea', 'living-stillness', 'living-symphony', 'living-stage', 'living-forge', 'living-frontier', 'living-orchestra', 'living-oasis', 'living-civilization', 'living-kinship', 'living-engine', 'living-way', 'living-sun']
const PREVIEW = new Set(['living-forest', 'living-sea'])
if (sections.has('worldk')) {
  const { ctx, page } = await newPage({ viewport: { width: 1440, height: 900 } })
  const bad = []
  for (const slug of WORLD_SLUGS) {
    const res = await page.goto(`${BASE}/worlds/${slug}`, { waitUntil: 'domcontentloaded' })
    const r = await page.evaluate(() => ({ badge: document.querySelector('main .face-badge')?.textContent.trim(), off: [...document.querySelectorAll('main a[href]')].map((a) => a.href).filter((h) => new URL(h).origin !== location.origin), entry: [...document.querySelectorAll('main a[href]')].map((a) => a.getAttribute('href')).filter((h) => /\/(enter|arrival|living-worlds)\b/.test(h)) }))
    const want = PREVIEW.has(slug) ? 'Protected Preview' : 'Planned Content'
    if (res.status() !== 200 || r.badge !== want || r.off.length || r.entry.length) bad.push({ slug, status: res.status(), ...r, want })
  }
  check('B-K1', 'known slugs: all 15 world pages 200 with the availability WorldK reconciles to, no WorldK or off-origin link, no entry control', bad.length === 0, { bad })
  const denied = []
  for (const u of ['/worlds/living-nowhere', '/worlds/LIVING-FOREST', '/worlds/living-forest/enter', '/worlds/living-forest/arrival/golden-river-valley', '/worlds/living-sea/threshold', '/living-worlds/living-forest', '/enter/living-forest']) {
    const res = await page.goto(BASE + u, { waitUntil: 'domcontentloaded' })
    if (res.status() !== 404 || new URL(page.url()).origin !== new URL(BASE).origin) denied.push({ u, status: res.status(), at: page.url() })
  }
  check('B-K2', 'unknown, case-variant and unauthorized entry paths (enter, arrival, WorldK gateway) are 404 on origin', denied.length === 0, { denied })
  await page.goto(`${BASE}/worlds/living-forest?enter=1&token=x&returnTo=https%3A%2F%2Fevil.test`, { waitUntil: 'domcontentloaded' })
  const u = new URL(page.url())
  check('B-K3', 'entry/return parameters on a world page are dropped by a same-origin canonical redirect', u.origin === new URL(BASE).origin && u.pathname === '/worlds/living-forest' && u.search === '', { at: page.url() })
  await page.goto(`${BASE}/worlds/living-forest/threshold`, { waitUntil: 'networkidle' })
  const t = await page.evaluate(() => ({ text: document.querySelector('main')?.textContent.replace(/\s+/g, ' ') ?? '', back: [...document.querySelectorAll('main a[href]')].map((a) => a.getAttribute('href')) }))
  check('B-K4', 'threshold: discovery only, entry stated as not open, and a same-origin way back to discovery', /not open to visitors yet/i.test(t.text) && t.back.some((h) => h === '/worlds' || h === '/worlds/living-forest') && t.back.every((h) => h.startsWith('/') || h.startsWith('#')), { back: t.back })
  await ctx.close()
}

// ---------- J18/J20: identity compatibility and cross-platform security (anonymous build; synthetic personas are unit-tested) ----------
if (sections.has('identity')) {
  const { ctx, page } = await newPage({ viewport: { width: 1440, height: 900 } })
  const reqs = []; const setCookies = []
  page.on('request', (r) => reqs.push(r.url()))
  page.on('response', async (r) => { const sc = (await r.allHeaders())['set-cookie']; if (sc) setCookies.push({ url: r.url(), sc: sc.replace(/=[^;]*;/, '=<v>;') }) })
  for (const r of ROUTES) await page.goto(BASE + r, { waitUntil: 'networkidle' })
  const store = await page.evaluate(() => ({ ls: localStorage.length, ss: sessionStorage.length, cookie: document.cookie }))
  check('B-I1', `anonymous journey over ${ROUTES.length} routes: no cookie set, no localStorage/sessionStorage, nothing persisted`, setCookies.length === 0 && store.ls === 0 && store.ss === 0 && store.cookie === '', { setCookies, store })
  const offReq = reqs.filter((u) => new URL(u).origin !== new URL(BASE).origin)
  const credReq = reqs.filter((u) => CRED.test(u) || /manuscript|chapter-text|passport-summary/i.test(u))
  check('B-I2', 'no request leaves origin; no request URL carries a token, code, session, manuscript or passport payload', offReq.length === 0 && credReq.length === 0, { offReq: offReq.slice(0, 5), credReq: credReq.slice(0, 5) })
  await page.goto(BASE + '/my-journey', { waitUntil: 'networkidle' })
  const mj = await page.evaluate(() => ({ forms: document.querySelectorAll('main form, main input[type=password], main input[type=email]').length, status: [...document.querySelectorAll('main .face-v3-status')].map((e) => e.dataset.capabilityState) }))
  check('B-I3', 'My Journey (anonymous): no sign-in form or credential field; sign-in shown as an unavailable status (no competing provider in Face)', mj.forms === 0 && mj.status.includes('unavailable'), mj)
  const probe = async (path) => { const r = await page.request.get(BASE + path, { maxRedirects: 0 }); return { status: r.status(), location: r.headers()['location'] ?? null, setCookie: r.headers()['set-cookie'] ?? null } }
  const start = await probe('/auth/broker/start?next=https%3A%2F%2Fevil.test')
  const cb = await probe('/auth/broker/callback?code=c0de&state=s')
  const legacy = [await probe('/auth/sign-in'), await probe('/auth/callback')]
  check('B-I4', 'broker closed: start answers 503 with no cookie and ignores next; callback only clears the transaction cookie and returns home; Platform sign-in routes not re-exposed', start.status === 503 && !start.setCookie && cb.status === 303 && new URL(cb.location, BASE).origin === new URL(BASE).origin && new URL(cb.location, BASE).pathname === '/' && /Max-Age=0/.test(cb.setCookie ?? '') && legacy.every((x) => x.status === 404), { start, cb, legacy })
  await ctx.close()
}

// ---------- J21: integrated consumer journeys (actual = driven by clicks in this build; synthetic = not executable) ----------
const journeyLog = []
if (sections.has('journeys')) {
  for (const w of [390, 1440]) {
    const { ctx, page } = await newPage({ viewport: { width: w, height: 900 } })
    const nav = async (name) => { // header nav at desktop, bottom bar on mobile
      const scope = w < 768 ? page.locator('.face-bottom-bar') : page.locator('header')
      const label = name // the mobile bar shows short labels but its links are named by the full label (aria-label)
      const before = new URL(page.url()).pathname
      await scope.getByRole('link', { name: label, exact: true }).first().click()
      await page.waitForFunction((b) => location.pathname !== b, before, { timeout: 15000 })
      await page.waitForLoadState('networkidle')
    }
    const click = async (sel, name) => {
      const before = new URL(page.url()).pathname
      await page.locator(sel).getByRole('link', { name, exact: true }).first().click()
      await page.waitForFunction((b) => location.pathname !== b, before, { timeout: 15000 })
      await page.waitForLoadState('networkidle')
    }
    const at = () => new URL(page.url()).pathname
    const inView = async (sel) => { const l = page.locator(sel).first(); await l.scrollIntoViewIfNeeded(); return l.isVisible() }
    const run = async (id, name, steps) => {
      const trail = []; let ok = true
      try { await page.goto(BASE + '/', { waitUntil: 'networkidle' }); trail.push(at()); for (const st of steps) { const r = await st(); trail.push(r.at ?? at()); if (!r.ok) { ok = false; break } } } catch (e) { ok = false; trail.push('ERROR ' + String(e.message).split('\n')[0]) }
      journeyLog.push({ id, name, width: w, kind: 'actual', ok, trail })
      check(id, `@${w} ${name} (actual)`, ok, { trail })
    }
    await run('B-J1', 'Discover → Living Worlds → Living Forest', [
      async () => { await nav('Living Worlds'); return { ok: at() === '/worlds' } },
      async () => { await click('main', 'Living Forest'); return { ok: at() === '/worlds/living-forest' && /Protected Preview/.test(await page.locator('main').textContent()) } },
      async () => { await click('main', 'Step to the threshold'); return { ok: at() === '/worlds/living-forest/threshold' } },
    ])
    await run('B-J2', 'Discover → Ideas → Book', [
      async () => { await nav('Ideas & Research'); return { ok: at() === '/ideas' } },
      async () => ({ ok: await inView('section[aria-labelledby="book-title"]'), at: '/ideas#book' }),
    ])
    await run('B-J3', 'Ideas → Scientific Atlas → Water Across Civilizations → onward world', [
      async () => { await nav('Ideas & Research'); return { ok: at() === '/ideas' } },
      async () => ({ ok: await inView('section[aria-labelledby="science-title"]'), at: '/ideas#science' }),
      async () => ({ ok: await inView('section[aria-labelledby="water-title"]') && /Three regions\. Three approaches to water\./.test(await page.locator('section[aria-labelledby="water-title"]').textContent()), at: '/ideas#water' }),
      async () => { await click('section[aria-labelledby="water-title"]', 'Living Sea'); return { ok: at() === '/worlds/living-sea' } },
    ])
    await run('B-J4', 'Discover → Ecosystem', [async () => { await nav('Ecosystem'); return { ok: at() === '/platforms' && /One architecture\. Four pillars\./.test(await page.locator('main').textContent()) } }])
    await run('B-J5', 'Discover → Watch', [async () => { await click('main', 'Watch'); return { ok: at() === '/watch' && (await page.locator('section[aria-labelledby="watch-list-title"] article').count()) === 4 } }])
    await run('B-J6', 'Discover → My Journey', [async () => { await nav('My Journey'); return { ok: at() === '/my-journey' && (await page.locator('main .face-v3-status[data-capability-state="unavailable"]').count()) >= 1 } }])
    await run('B-J7', 'Platform return arrival: /go/<world> → threshold → back to discovery', [
      async () => { await page.goto(BASE + '/go/living-forest?src=share', { waitUntil: 'networkidle' }); return { ok: at() === '/go/living-forest' } },
      async () => { await click('main', 'All 15 Living Worlds').catch(async () => click('main', 'Explore all of AvatarK')); return { ok: at() === '/worlds' } },
    ])
    journeyLog.push({ id: 'B-J8', name: 'Face → permitted platform → return', width: w, kind: 'synthetic', ok: null, trail: ['no permitted outbound platform destination exists (K-XLINK: product and WorldK allowlists empty; DEP-B09/B10)', 'return leg executed actually as B-J7'] })
    await ctx.close()
  }
}

// ---------- J22: accessibility at the seven directive widths (Chromium only; Firefox/WebKit not installed) ----------
if (sections.has('widths')) {
  const { readFileSync: rf } = await import('node:fs')
  const AXE = rf(req.resolve('axe-core/axe.min.js'), 'utf8')
  const PAGES = ['/', '/worlds', '/worlds/living-forest', '/worlds/living-forest/threshold', '/ideas', '/platforms', '/watch', '/my-journey']
  for (const w of [320, 360, 390, 768, 1024, 1440, 1920]) {
    const { ctx, page } = await newPage({ viewport: { width: w, height: w < 768 ? 844 : 900 } })
    const fails = []
    for (const p of PAGES) {
      await page.goto(BASE + p, { waitUntil: 'networkidle' })
      await page.addScriptTag({ content: AXE })
      const ax = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] })).violations.map((v) => ({ id: v.id, n: v.nodes.length, t: v.nodes.slice(0, 2).map((x) => x.target.join(' ')) })))
      const m = await page.evaluate(() => {
        const vw = window.innerWidth
        const clipped = [...document.querySelectorAll('main *, header *, footer *')].filter((e) => {
          const r = e.getBoundingClientRect(); if (!r.width || !r.height) return false
          let a = e.parentElement; while (a && a !== document.body) { const o = getComputedStyle(a).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden' || o === 'clip') return false; a = a.parentElement }
          return r.right > vw + 1 || r.left < -1
        }).slice(0, 3).map((e) => `${e.tagName}.${e.className}`.slice(0, 60))
        const small = [...document.querySelectorAll('main a, main button, header a, header button, footer a, footer button, nav a')].filter((e) => {
          const r = e.getBoundingClientRect(); if (!r.width || getComputedStyle(e).visibility === 'hidden' || getComputedStyle(e).display === 'none') return false
          if (getComputedStyle(e).display === 'inline' && e.closest('p,li,dd,h1,h2,h3')) return false // WCAG 2.5.8 inline exception
          return r.height < 24 || r.width < 24
        }).slice(0, 3).map((e) => `${(e.textContent ?? '').trim().slice(0, 20)} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`)
        return { overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, clipped, small }
      })
      // keyboard: the first 8 Tab stops each show a visible focus indicator and are not hidden under the fixed mobile bar
      const focus = []; let reached = 0
      await page.locator('body').click({ position: { x: 1, y: 1 } }).catch(() => {})
      for (let i = 0; i < 8; i++) {
        await page.keyboard.press('Tab')
        const f = await page.evaluate(() => {
          const e = document.activeElement; if (!e || e === document.body) return null
          const cs = getComputedStyle(e); const r = e.getBoundingClientRect()
          const ring = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== 'none' || (getComputedStyle(e, '::after').outlineStyle !== 'none' && getComputedStyle(e, '::after').content !== 'none')
          const bar = document.querySelector('.face-bottom-bar'); const bt = bar && getComputedStyle(bar).display !== 'none' && !bar.contains(e) ? bar.getBoundingClientRect().top : Infinity
          return { ring, obscured: r.top >= bt - 1, what: `${e.tagName} ${(e.textContent ?? '').trim().slice(0, 16)}` }
        })
        if (f) reached++
        if (f && (!f.ring || f.obscured)) focus.push(f)
      }
      if (ax.length || m.overflow > 0 || m.clipped.length || m.small.length || focus.length || reached < 6) fails.push({ p, ax, ...m, reached, focus: focus.slice(0, 2) })
    }
    check('B-A1', `@${w}: ${PAGES.length} routes — axe WCAG 2.2 A/AA 0 violations, no overflow or clipping, targets >= 24 px, visible unobscured focus`, fails.length === 0, { fails })
    await ctx.close()
  }
}

await browser.close()
const passed = results.filter((r) => r.ok).length
console.log(`\nface-v3-f02b [${[...sections].join(',')}]: ${passed}/${results.length} passed`)
if (OUT) writeFileSync(OUT, JSON.stringify({ base: BASE, sections: [...sections], passed, total: results.length, results, journeys: journeyLog }, null, 1))
process.exit(passed === results.length ? 0 : 1)
