// AVK-FACE-V3-FINAL-02A: browser qualification for the consumer convergence (complements the V3 suites; does not replace them).
//   FACE_E2E_MODULES=/path/node_modules node scripts/v3/face-v3-e2e-f02a.mjs <base> [out.json] [sections]
// sections: comma list of home,worlds,book,science,watch,journeys (default all). Loopback consumer build only.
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
const sections = new Set((SEC ?? 'home,worlds,book,science,watch,journeys').split(','))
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
    check('F-H9', 'mobile bar: full accessible names, concise single-line labels, 44 px targets', JSON.stringify(names.map((x) => x[0])) === JSON.stringify(['Discover', 'Living Worlds', 'Ideas & Research', 'Ecosystem', 'My Journey']) && JSON.stringify(names.map((x) => x[1])) === JSON.stringify(['Discover', 'Worlds', 'Research', 'Ecosystem', 'Journey']) && names.every((x) => !x[1].includes('\n') && x[2] >= 44), { names })
    await page.getByRole('link', { name: 'Discover Living Forest' }).click()
    await page.waitForURL('**/worlds/living-forest/threshold', { timeout: 5000 }).catch(() => {})
    const thr = await text(page)
    const enter = await page.locator('main a, main button').evaluateAll((els, re) => els.filter((e) => new RegExp(re).test((e.textContent ?? '').trim())).length, ENTRY.source)
    check('F-H10', 'threshold: approved W01 notice + AVK-FR-026, no entry control, same origin', new URL(page.url()).pathname === '/worlds/living-forest/threshold' && thr.includes('Explore the story and landscape. World entry is not open to visitors yet.') && thr.includes('No Living World is open to visitors yet.') && enter === 0, { url: page.url(), enter })
    await ctx.close()
  }
}

await browser.close()
const passed = results.filter((r) => r.ok).length
console.log(`\nface-v3-f02a [${[...sections].join(',')}]: ${passed}/${results.length} passed`)
if (OUT) writeFileSync(OUT, JSON.stringify({ base: BASE, sections: [...sections], passed, total: results.length, results }, null, 1))
process.exit(passed === results.length ? 0 : 1)
