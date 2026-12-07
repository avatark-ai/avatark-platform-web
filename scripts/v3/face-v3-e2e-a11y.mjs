// AVK-FACE-V3-FINAL-02A pin moves (owner OA-2/OA-4, equal strictness, nothing removed): V3-T1 CTA name; V3-E1 additionally requires Continuum and WorldK (strengthened); V3-N checks accessible names = full labels and mobile visible text = approved short labels (strengthened).
// AVK-FACE-V3-ENG-02: Face V3 browser, accessibility and responsive qualification (new; complements the recovered
// C02 / VP01 / C03 / H-FACE-2 suites and their V3 copies in this directory).
//
//   FACE_E2E_MODULES=/path/node_modules node scripts/v3/face-v3-e2e-a11y.mjs <base> [out.json]
//   FACE_E2E_MODULES=/path/node_modules node scripts/v3/face-v3-e2e-a11y.mjs <base> asset-probe [out.json]
//
// Default mode runs against the normal consumer build (fixture identity allowed, no asset projections).
// asset-probe runs ONLY against a disposable build whose home page is test-patched to pass two synthetic
// projections (see the ENG-02 harness): one approved but pointing at a missing /face-assets/ file (exercises
// image failure + one retry), one pointing at an untrusted origin (must stay a placeholder). Never ship that patch.
// Playwright and axe-core are not repo dependencies. Exit 1 if any check fails. Automated evidence only: it does
// not establish full WCAG conformance.
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const MODULES = process.env.FACE_E2E_MODULES
if (!MODULES) { console.error('set FACE_E2E_MODULES'); process.exit(2) }
const req = createRequire(join(MODULES, 'noop.js'))
const { chromium } = req('playwright')
const AXE = readFileSync(req.resolve('axe-core/axe.min.js'), 'utf8')
const args = process.argv.slice(2)
const BASE = args[0]
const MODE = args[1] === 'asset-probe' ? 'asset-probe' : 'default'
const OUT = MODE === 'asset-probe' ? args[2] : args[1]
const NAV = ['Discover', 'Living Worlds', 'Watch', 'Ideas & Research', 'Ecosystem', 'My Journey']
const NAV_SHORT = ['Discover', 'Worlds', 'Watch', 'Research', 'Ecosystem', 'Journey']
const WIDTHS = [360, 390, 768, 1024, 1440]

const results = []
const check = (id, name, pass, evidence) => {
  results.push({ id, name, pass: Boolean(pass), evidence })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${id}  ${name}${pass ? '' : `  -> ${JSON.stringify(evidence).slice(0, 400)}`}`)
}
const browser = await chromium.launch({ args: ['--disable-dev-shm-usage'] })
const newPage = async (opts = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opts })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)) })
  return { ctx, page, errors }
}
const activeInfo = (page) => page.evaluate(() => {
  const a = document.activeElement
  return a ? { tag: a.tagName, text: (a.getAttribute('aria-label') ?? a.textContent ?? '').trim().slice(0, 40), inDialog: Boolean(a.closest('dialog')) } : null
})

if (MODE === 'default') {
  // ---------- V3-N: navigation on every V3 surface, both bars ----------
  for (const [w, sel] of [[1440, 'nav[aria-label="Primary"] a'], [390, 'nav[aria-label="Primary (mobile)"] a']]) {
    const { ctx, page } = await newPage({ viewport: { width: w, height: 900 } })
    for (const [p, cur] of [['/', 'Discover'], ['/worlds', 'Living Worlds'], ['/ideas', 'Ideas & Research'], ['/platforms', 'Ecosystem'], ['/my-journey', 'My Journey'], ['/watch', 'Watch'], ['/play', null]]) {
      await page.goto(BASE + p, { waitUntil: 'load' })
      // FINAL-02A H07: accessible names must be the five full G05 labels at every width; on the mobile bar the
      // visible text must additionally be the approved concise label, a word of the name (Label in Name).
      const nameOf = (as) => as.map((a) => (a.getAttribute('aria-label') ?? a.innerText).replace(/\s+/g, ' ').trim())
      const labels = await page.locator(sel).evaluateAll(nameOf)
      const visible = (await page.locator(sel).allInnerTexts()).map((s) => s.replace(/\s+/g, ' ').trim())
      const current = await page.locator(`${sel}[aria-current="page"]`).evaluateAll(nameOf)
      const visOk = JSON.stringify(visible) === JSON.stringify(w < 768 ? NAV_SHORT : NAV)
      check('V3-N', `@${w} ${p}: six owner-approved destinations (OR04), aria-current ${cur ?? 'none (contextual)'}`, JSON.stringify(labels) === JSON.stringify(NAV) && visOk && JSON.stringify(current) === JSON.stringify(cur ? [cur] : []), { labels, visible, current })
    }
    await ctx.close()
  }

  // ---------- V3-K: keyboard order through the header ----------
  {
    const { ctx, page } = await newPage()
    await page.goto(BASE + '/ideas', { waitUntil: 'load' })
    const seq = []
    for (let i = 0; i < 9; i++) { await page.keyboard.press('Tab'); seq.push((await activeInfo(page))?.text) }
    check('V3-K1', 'Tab order: skip link, brand, then the six destinations in order, then account', seq[0] === 'Skip to content' && JSON.stringify(seq.slice(2, 8)) === JSON.stringify(NAV), { seq })
    const ring = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return { style: s.outlineStyle, width: s.outlineWidth } })
    check('V3-K2', 'keyboard focus is visible (outline on the focused control)', ring.style !== 'none' && parseFloat(ring.width) >= 2, ring)
    await ctx.close()
  }

  // ---------- V3-D: dialog lifecycle (keyboard, trap, Escape, restore, inert, centring) ----------
  for (const w of [390, 1440]) {
    const { ctx, page, errors } = await newPage({ viewport: { width: w, height: 844 } })
    await page.goto(BASE + '/', { waitUntil: 'load' })
    const trigger = page.getByRole('button', { name: 'What do these labels mean?' })
    await trigger.focus()
    await page.keyboard.press('Enter')
    await page.waitForTimeout(200)
    const dlg = page.getByRole('dialog', { name: 'Availability labels' })
    const open = await dlg.isVisible()
    const first = await activeInfo(page)
    check('V3-D1', `@${w} Enter opens a named modal dialog and moves focus inside it`, open && first?.inDialog === true && (await dlg.evaluate((d) => d.open && d.matches(':modal'))), { open, first })
    await page.keyboard.press('Tab'); const t1 = await activeInfo(page)
    await page.keyboard.press('Shift+Tab'); const t2 = await activeInfo(page)
    check('V3-D2', `@${w} Tab and Shift+Tab stay inside the dialog`, t1?.inDialog && t2?.inDialog, { t1, t2 })
    const bgFocus = await page.evaluate(() => { const a = document.querySelector('header a'); a?.focus(); return document.activeElement === a })
    const bgClick = await page.evaluate(() => { const r = document.querySelector('dialog').getBoundingClientRect(); const x = r.left > 20 ? 5 : window.innerWidth - 5; const el = document.elementFromPoint(x, window.innerHeight - 5); return el ? el.tagName : null })
    check('V3-D3', `@${w} background is inert while open (cannot take focus; pointer hits the backdrop)`, !bgFocus && bgClick === 'DIALOG', { bgFocus, bgClick })
    const box = await dlg.boundingBox()
    const centred = box && Math.abs(box.x + box.width / 2 - w / 2) <= 2 && box.x >= 15 && box.x + box.width <= w - 15
    check('V3-D4', `@${w} dialog is centred with >= 16 px side margins`, centred, { box })
    const closeH = await page.getByRole('button', { name: 'Close' }).evaluate((b) => b.getBoundingClientRect().height)
    check('V3-D5', `@${w} close control is a 44 px target with a text label`, closeH >= 44, { closeH })
    await page.keyboard.press('Escape'); await page.waitForTimeout(150)
    const after = await activeInfo(page)
    check('V3-D6', `@${w} Escape closes and focus returns to the trigger`, !(await dlg.isVisible().catch(() => false)) && after?.text === 'What do these labels mean?', { after })
    await trigger.click(); await page.waitForTimeout(150)
    await page.mouse.click(3, 3); await page.waitForTimeout(150)
    check('V3-D7', `@${w} backdrop click closes the dialog`, !(await dlg.isVisible().catch(() => false)), {})
    check('V3-D8', `@${w} no page errors during the dialog lifecycle`, errors.length === 0, { errors })
    await ctx.close()
  }

  // ---------- V3-M: motion (OS preference, user toggle) ----------
  {
    const rate = async (page) => { const a = await page.evaluate(() => window.__raf); await page.waitForTimeout(1000); return (await page.evaluate(() => window.__raf)) - a }
    const counting = (c) => c.addInitScript(() => { window.__raf = 0; const o = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (cb) => { window.__raf++; return o(cb) } })
    const { ctx, page } = await newPage({ viewport: { width: 1440, height: 900 } })
    await counting(ctx)
    await page.goto(BASE + '/', { waitUntil: 'load' }); await page.waitForTimeout(2500)
    const before = await rate(page)
    // The toggle sits in the footer; clicking it scrolls the hero out of view, where the canvas pauses by design.
    // Return to the hero before every measurement so only the toggle's effect is measured.
    const toggle = page.getByRole('button', { name: 'Reduce motion' })
    const back = async () => { await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(600) }
    const p0 = await toggle.getAttribute('aria-pressed')
    await toggle.click(); await back()
    const off = await rate(page)
    const motions = await page.locator('canvas').evaluateAll((cs) => cs.map((c) => c.dataset.motion))
    const p1 = await toggle.getAttribute('aria-pressed')
    await toggle.click(); await back()
    const resumed = await rate(page)
    const storage = await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie])
    check('V3-M1', 'user toggle: animated -> static (no frames) -> animated, aria-pressed follows', before >= 20 && off <= 2 && motions.every((m) => m === 'static') && resumed >= 20 && p0 === 'false' && p1 === 'true', { before, off, resumed, motions, p0, p1 })
    check('V3-M2', 'the toggle persists nothing in the browser', storage[0] === 0 && storage[1] === 0 && storage[2] === '', { storage })
    await ctx.close()
    const r = await newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
    await r.page.goto(BASE + '/', { waitUntil: 'load' }); await r.page.waitForTimeout(800) // state syncs after hydration
    const t = r.page.getByRole('button', { name: 'Reduce motion' })
    check('V3-M3', 'OS reduced motion: toggle shown pressed and disabled (cannot re-enable motion)', (await t.getAttribute('aria-pressed')) === 'true' && (await t.isDisabled()), {})
    await r.ctx.close()
  }

  // ---------- V3-I / V3-E: Ideas & Research, Ecosystem ----------
  {
    const { ctx, page, errors } = await newPage()
    await page.goto(BASE + '/ideas', { waitUntil: 'load' })
    const main = (await page.locator('main').innerText()).replace(/\s+/g, ' ')
    check('V3-I1', 'Ideas: book unavailable state (title, Manuscript In Development, notice), no excerpts', /The Architecture of Adaptive Becoming/.test(main) && /Manuscript In Development/.test(main) && /once they are released/.test(main), {})
    check('V3-I2', 'Ideas: Living Engine stages 4 and 5 inactive; no numeric results', (main.match(/Inactive\./g) ?? []).length === 2 && !/0\.000|residual|validated/i.test(main), {})
    check('V3-I3', 'Ideas: three water domains and seven explorations, every one Planned Content', ['Afsluitdijk, Netherlands', 'Colorado River, United States', 'Kalpasar, India', 'The Future of Water', 'Collective Futures'].every((s) => main.includes(s)) && (main.match(/Planned Content/g) ?? []).length >= 10, {})
    const imgs = await page.locator('main img').count()
    const ph = await page.locator('figure.face-v3-asset--placeholder').count()
    // FINAL-02B J11 (AC-J11-1): /ideas has four gated placements (3 Water + Engine W13); exact count kept.
    check('V3-A1', 'asset governance: no <img> rendered, four labelled placeholders (empty origin allowlist)', imgs === 0 && ph === 4 && (await page.locator('figcaption', { hasText: 'Illustrative placeholder image.' }).count()) === 4, { imgs, ph })
    const pills = await page.locator('main .face-pill a').evaluateAll((as) => as.map((a) => [a.getAttribute('href'), Math.round(a.getBoundingClientRect().height)]))
    check('V3-I4', 'connected-world links are same-origin world pages with 44 px targets', pills.length === 7 && pills.every(([h, ht]) => /^\/worlds\/living-[a-z]+$/.test(h) && ht >= 44), { pills })
    await page.goto(BASE + '/platforms', { waitUntil: 'load' })
    const eco = (await page.locator('main').innerText()).replace(/\s+/g, ' ')
    const out = await page.locator('main a[href]').evaluateAll((as) => as.map((a) => a.getAttribute('href')))
    // OWNER-REVIEW-01 OR17: pillar + WorldK pathways and the four Ways in, all same-origin Face destinations.
    const OR17 = ['/my-journey', '/ideas', '/watch', '/play', '/worlds', '/worlds', '/ideas', '/watch', '/play']
    check('V3-E1', 'Ecosystem: four pillars with platforms; links are only the OR17 same-origin pathways (+ the overview link)', ['DT4H', 'DT4I', 'DT4M', 'DT4C', 'ArenaK', 'Continuum', 'WorldK'].every((s) => eco.includes(s)) && JSON.stringify(out.filter((h) => h !== '/ecosystem')) === JSON.stringify(OR17) && out.every((h) => h.startsWith('/')), { out })
    check('V3-E2', 'no page errors on /ideas and /platforms', errors.length === 0, { errors })
    await ctx.close()
  }

  // ---------- V3-T: threshold, unavailable destinations ----------
  {
    const { ctx, page } = await newPage()
    await page.goto(BASE + '/', { waitUntil: 'load' })
    await page.getByRole('link', { name: 'Discover Living Forest' }).click()
    await page.waitForURL('**/worlds/living-forest/threshold', { timeout: 5000 }).catch(() => {})
    const u = new URL(page.url())
    check('V3-T1', '"Discover Living Forest" lands on the same-origin threshold (no WorldK hop)', u.origin === new URL(BASE).origin && u.pathname === '/worlds/living-forest/threshold', { url: page.url() })
    const thr = (await page.locator('main').innerText()).replace(/\s+/g, ' ')
    const enter = await page.locator('main a, main button').evaluateAll((els) => els.filter((e) => /^(Enter|Resume|Play|Continue)\b/.test((e.textContent ?? '').trim())).length)
    check('V3-T2', 'threshold is honest: not open to visitors, no Enter/Resume/Play action', /No Living World is open to visitors yet\./.test(thr) && enter === 0, { enter })
    for (const p of ['/worlds/w99', '/worlds/living-atlantis', '/go/W01', '/ideas/x', '/platforms/x']) {
      const r = await page.goto(BASE + p, { waitUntil: 'load' })
      check('V3-T3', `unknown destination ${p} -> 404 (no flagship fallback)`, r.status() === 404, { status: r.status() })
    }
    await ctx.close()
  }

  // ---------- V3-R: responsive (5 widths) + V3-AX axe on V3 surfaces ----------
  for (const w of WIDTHS) {
    const { ctx, page } = await newPage({ viewport: { width: w, height: w < 768 ? 844 : 900 }, reducedMotion: 'reduce' })
    for (const p of ['/', '/worlds', '/worlds/living-forest', '/ideas', '/platforms', '/my-journey']) {
      await page.goto(BASE + p, { waitUntil: 'load' }); await page.waitForTimeout(200)
      const m = await page.evaluate(() => {
        const vw = window.innerWidth
        const clipped = [...document.querySelectorAll('main *, header *, footer *')].filter((e) => {
          const r = e.getBoundingClientRect(); if (!r.width || !r.height) return false
          let a = e.parentElement; while (a && a !== document.body) { const o = getComputedStyle(a).overflowX; if (o === 'auto' || o === 'scroll') return false; a = a.parentElement }
          return r.right > vw + 1 || r.left < -1
        }).slice(0, 3).map((e) => `${e.tagName}.${e.className}`.slice(0, 60))
        const nav = (s) => { const e = document.querySelector(s); return Boolean(e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height) }
        const tooSmall = [...document.querySelectorAll('main a, main button, header a, header button, footer a, footer button, nav a')].filter((e) => {
          const r = e.getBoundingClientRect(); if (!r.width || getComputedStyle(e).visibility === 'hidden') return false
          if (getComputedStyle(e).display === 'inline' && e.closest('p,li,dd,h1,h2,h3')) return false // WCAG 2.5.8 inline exception
          return r.height < 44 || r.width < 24
        }).slice(0, 4).map((e) => `${(e.textContent ?? '').trim().slice(0, 24)} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`)
        const minFont = Math.min(...[...document.querySelectorAll('main p, main li, main span, main a')].filter((e) => e.getBoundingClientRect().width && e.textContent.trim()).map((e) => parseFloat(getComputedStyle(e).fontSize)))
        return { over: document.documentElement.scrollWidth - vw, clipped, desk: nav('nav[aria-label="Primary"]'), mob: nav('nav[aria-label="Primary (mobile)"]'), tooSmall, minFont }
      })
      check('V3-R1', `@${w} ${p}: no horizontal overflow and nothing clipped at the viewport edge`, m.over <= 0 && m.clipped.length === 0, m)
      check('V3-R2', `@${w} ${p}: ${w < 768 ? 'mobile bottom bar shown, desktop nav hidden' : 'desktop nav shown, bottom bar hidden'}`, w < 768 ? m.mob && !m.desk : m.desk && !m.mob, m)
      check('V3-R3', `@${w} ${p}: non-inline targets >= 44 px high (G05 ENG-FACE-01)`, m.tooSmall.length === 0, m.tooSmall)
      check('V3-R4', `@${w} ${p}: body text >= 12 px`, m.minFont >= 12, { minFont: m.minFont })
      if (w === 390 || w === 1440) {
        await page.addScriptTag({ content: AXE })
        const ax = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] })).violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, t: v.nodes.slice(0, 2).map((x) => x.target.join(' ')) })))
        check('V3-AX', `@${w} ${p}: axe WCAG 2.2 A/AA, 0 violations of any impact (incl. color-contrast)`, ax.length === 0, ax)
      }
    }
    await ctx.close()
  }

  // ---------- V3-L: long text resilience (simulated 2x copy length, no clipping) ----------
  {
    const { ctx, page } = await newPage({ viewport: { width: 360, height: 844 } })
    await page.goto(BASE + '/ideas', { waitUntil: 'load' })
    const r = await page.evaluate(() => {
      document.querySelectorAll('main h2, main h3, main p, .face-v3-badge, .face-pill a').forEach((e) => { if (e.children.length === 0) e.textContent = `${e.textContent} ${e.textContent} Supercalifragilisticexpialidocious` })
      return document.documentElement.scrollWidth - window.innerWidth
    })
    check('V3-L1', '@360 /ideas: doubled copy plus a long unbroken word causes no horizontal overflow', r <= 0, { over: r })
    await ctx.close()
  }
}

if (MODE === 'asset-probe') {
  const { ctx, page } = await newPage({ viewport: { width: 1440, height: 900 } })
  const reqs = []
  page.on('request', (r) => { if (/face-assets|evil/.test(r.url())) reqs.push(new URL(r.url()).pathname + new URL(r.url()).host) })
  await page.goto(BASE + '/', { waitUntil: 'load' }); await page.waitForTimeout(800)
  const failed = page.locator('figure.face-v3-asset--placeholder', { hasText: 'could not be loaded' })
  check('AP-1', 'approved projection whose image fails to load degrades to a labelled fallback', (await failed.count()) === 1, {})
  const retry = page.getByRole('button', { name: 'Try again' })
  check('AP-2', 'exactly one "Try again" control is offered after the first failure', (await retry.count()) === 1, {})
  await retry.click(); await page.waitForTimeout(800)
  check('AP-3', 'after the retry also fails, no further retry is offered (bounded at 2 attempts)', (await page.getByRole('button', { name: 'Try again' }).count()) === 0 && (await failed.count()) === 1, { reqs })
  check('AP-4', 'the image was requested exactly twice (initial + one retry), same-origin /face-assets/ only', reqs.filter((r) => r.includes('/face-assets/')).length === 2 && !reqs.some((r) => /evil/.test(r)), { reqs })
  const caption = await page.locator('figure.face-v3-asset').allInnerTexts()
  await page.goto(BASE + '/ideas', { waitUntil: 'load' }); await page.waitForTimeout(800)
  check('AP-5', '/ideas: untrusted-origin projections (all three water domains) stay placeholders and are never requested', (await page.locator('figure.face-v3-asset--placeholder', { hasText: 'Illustrative placeholder image.' }).count()) === 3 && (await page.locator('main img').count()) === 0 && !reqs.some((r) => /evil/.test(r)), { reqs })
  check('AP-6', 'no asset version or receipt id is ever printed to the visitor', !caption.some((c) => /av-|cr-|receipt|version/i.test(c)), { caption })
  await ctx.close()
}

await browser.close()
const failedN = results.filter((r) => !r.pass).length
if (OUT) writeFileSync(OUT, JSON.stringify({ base: BASE, mode: MODE, total: results.length, failed: failedN, results }, null, 2))
console.log(`\nface-v3-a11y (${MODE}): ${results.length - failedN}/${results.length} passed`)
process.exit(failedN ? 1 : 0)
