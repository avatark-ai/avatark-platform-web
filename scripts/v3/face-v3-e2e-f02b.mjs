// AVK-FACE-V3-FINAL-02B: browser qualification for J05-J22 (complements f02a and the V3 suites; replaces nothing).
//   FACE_E2E_MODULES=/path/node_modules node scripts/v3/face-v3-e2e-f02b.mjs <base> [out.json] [sections]
// sections: editorial,status,visual,media,watch,transitions,passport,widths (default all). Loopback consumer build only.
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
const sections = new Set((SEC || 'editorial,status,visual,media,watch,transitions,passport,widths').split(','))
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

// SECTIONS watch, transitions, passport, widths are appended by later FINAL-02B assignments.

await browser.close()
const passed = results.filter((r) => r.ok).length
console.log(`\nface-v3-f02b [${[...sections].join(',')}]: ${passed}/${results.length} passed`)
if (OUT) writeFileSync(OUT, JSON.stringify({ base: BASE, sections: [...sections], passed, total: results.length, results }, null, 1))
process.exit(passed === results.length ? 0 : 1)
