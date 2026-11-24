// AVK-FACE-V2-C03-0 (PF-1 gate R-4/R-5/R-7): Echo shell regression probe for a local `platform`-scope server.
//
// Records, per Echo route, everything PF-1 must not change: HTTP status, the normalised server HTML hash
// (same normalisation as the V1 parity tool), the hydrated header/bottom-nav text, keyboard behaviour of the
// mobile menu button, console/hydration errors and CLS; plus whether the Supabase browser client was
// downloaded. `compare` diffs two recordings (before/after) and exits 1 on any behavioural difference.
//
//   FACE_E2E_MODULES=/path/node_modules node scripts/echo-shell-regression.mjs record <base> <out.json>
//   node scripts/echo-shell-regression.mjs compare <before.json> <after.json>
//
// Playwright is not a repo dependency (no lockfile change).
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { normalise } from './v1-route-parity.mjs'

export const ECHO_PATHS = ['/start', '/today', '/echo/discover', '/stories', '/community', '/what-is-an-echo', '/watch-first', '/enter', '/my/echo', '/account']
const SUPABASE_MARKER = 'GoTrueClient'

const [MODE, A, B] = process.argv.slice(2)

if (MODE === 'record') {
  const { chromium } = createRequire(join(process.env.FACE_E2E_MODULES ?? '', 'noop.js'))('playwright')
  const browser = await chromium.launch({ args: ['--disable-dev-shm-usage'] })
  const out = {}
  for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    for (const path of ECHO_PATHS) {
      const key = `${path}@${vp.width}`
      const html = await fetch(A + path, { redirect: 'manual' })
      const body = await html.text()
      const ctx = await browser.newContext({ viewport: vp })
      const page = await ctx.newPage()
      const errors = []
      let supabase = false
      page.on('console', (m) => { if (m.type() === 'error' || /hydrat/i.test(m.text())) errors.push(m.text().replace(/https?:\/\/127\.0\.0\.1:\d+/g, '').slice(0, 160)) })
      page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)))
      page.on('response', async (r) => { if (r.request().resourceType() === 'script') { try { if ((await r.text()).includes(SUPABASE_MARKER)) supabase = true } catch {} } })
      await page.addInitScript(() => { window.__cls = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value }).observe({ type: 'layout-shift', buffered: true }) })
      await page.goto(A + path, { waitUntil: 'load' })
      await page.waitForTimeout(2500)
      const finalPath = new URL(page.url()).pathname
      const headerText = (await page.locator('header').first().innerText().catch(() => '')).replace(/\s+/g, ' ').trim()
      const bottomNav = (await page.locator('nav[aria-label="Primary"]').last().innerText().catch(() => '')).replace(/\s+/g, ' ').trim()
      let menu = null
      const btn = page.locator('button[aria-controls="echo-mobile-nav"]')
      if (vp.width < 1024 && (await btn.count())) {
        await btn.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(200)
        const opened = await btn.getAttribute('aria-expanded')
        await page.keyboard.press('Enter'); await page.waitForTimeout(200)
        menu = { opened, closed: await btn.getAttribute('aria-expanded') }
      }
      const cls = await page.evaluate(() => Math.round(window.__cls * 1000) / 1000)
      out[key] = {
        status: html.status, location: html.headers.get('location'), finalPath,
        htmlHash: html.status === 200 ? createHash('sha256').update(normalise(body)).digest('hex').slice(0, 16) : null,
        headerText, bottomNav, menu, errors, cls, supabaseDownloaded: supabase,
      }
      console.log(`${key.padEnd(24)} ${html.status} ${out[key].htmlHash ?? out[key].location} sb=${supabase} cls=${cls} err=${errors.length} menu=${JSON.stringify(menu)}`)
      await ctx.close()
    }
  }
  await browser.close()
  writeFileSync(B, JSON.stringify(out, null, 2))
}

if (MODE === 'compare') {
  const before = JSON.parse(readFileSync(A, 'utf8'))
  const after = JSON.parse(readFileSync(B, 'utf8'))
  let diffs = 0
  for (const key of Object.keys(before)) {
    const x = before[key]
    const y = after[key]
    for (const f of ['status', 'location', 'finalPath', 'htmlHash', 'headerText', 'bottomNav', 'menu', 'supabaseDownloaded']) {
      if (JSON.stringify(x[f]) !== JSON.stringify(y?.[f])) { diffs++; console.log(`DIFF ${key} ${f}: ${JSON.stringify(x[f]).slice(0, 120)} -> ${JSON.stringify(y?.[f]).slice(0, 120)}`) }
    }
    const newErrors = (y?.errors ?? []).filter((e) => !x.errors.includes(e))
    if (newErrors.length) { diffs++; console.log(`DIFF ${key} new errors: ${JSON.stringify(newErrors)}`) }
    if ((y?.cls ?? 1) > Math.max(x.cls, 0.1)) { diffs++; console.log(`DIFF ${key} cls ${x.cls} -> ${y?.cls}`) }
  }
  console.log(diffs ? `${diffs} difference(s)` : `no behavioural difference on ${Object.keys(before).length} route/viewport pairs`)
  process.exit(diffs ? 1 : 0)
}
