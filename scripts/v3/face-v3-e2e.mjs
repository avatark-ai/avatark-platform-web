// ====================================================================================================
// AVK-FACE-V3-ENG-02: V3-COMPATIBLE COPY of scripts/face-e2e.mjs (the original is preserved unchanged).
// Every deviation from the original, and the decision that authorises it:
//   * NAV: V3 primary destinations (G05 §1.2-2; V3-OD-03/04).
//   * CONSUMER_PAGES and the N-1 sweep also cover /ideas and /platforms (additive coverage).
//   * N-1 aria-current: '/' marks Discover (V3-OD-04); /watch marks Watch (OWNER-REVIEW-01 OR08: Watch is a primary destination).
//   * N-2: text inside [data-copy="G05-frozen"] regions (G05 CPY-PATH-01 / pillar platform names, which name StudioK) is
//   *   excluded from the vendor-language scan; N-2b separately pins those regions to the frozen G05 strings.
// AVK-FACE-V3-FINAL-02A pin moves (05-DECISION-REGISTER FD-1/FD-16), equal or stronger strictness:
//   * N-1 mobile: the bottom bar's accessible names must equal NAV (unchanged requirement) AND its visible text must
//   *   equal the approved short labels NAV_SHORT (new requirement; H07 mobile labels).
//   * N-2: [data-copy="OA4-approved"] regions (owner OA-4 pillar names + platforms, which name StudioK) are excluded
//   *   from the vendor-language scan exactly like G05-frozen regions; N-2c separately pins every line in them to the
//   *   exact OA-4 strings.
// Nothing else differs. No security, accessibility or regression assertion is removed or loosened.
// ====================================================================================================
// AVK-FACE-V2-C02-9: Face V2 browser certification harness (C01-H test matrix, browser rows).
//
// Runs against a local consumer-v2 `next start` server. Playwright and axe-core are NOT repo dependencies
// (no lockfile change): pass the directory that contains them.
//
//   FACE_E2E_MODULES=/path/to/node_modules node scripts/face-e2e.mjs http://127.0.0.1:3460 [out.json]
//
// Exit 1 if any check fails. Every check is listed in the JSON report with its evidence.
import { createRequire } from 'node:module'
import { gzipSync } from 'node:zlib'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const MODULES = process.env.FACE_E2E_MODULES
if (!MODULES) { console.error('set FACE_E2E_MODULES to a node_modules dir containing playwright and axe-core'); process.exit(2) }
const req = createRequire(join(MODULES, 'noop.js'))
const { chromium } = req('playwright')
const AXE_SOURCE = readFileSync(req.resolve('axe-core/axe.min.js'), 'utf8')

const BASE = process.argv[2] ?? 'http://127.0.0.1:3460'
const OUT = process.argv[3]
const CONSUMER_PAGES = ['/', '/ideas', '/platforms', '/worlds', '/worlds/living-forest', '/worlds/living-symphony', '/worlds/living-civilization', '/worlds/living-forest/threshold', '/watch', '/play', '/discover', '/my-journey', '/go/living-forest?src=tiktok&c=e2e', '/go/living-civilization?src=youtube']
const NAV = ['Discover', 'Living Worlds', 'Watch', 'Ideas & Research', 'Ecosystem', 'My Journey']
const NAV_SHORT = ['Discover', 'Worlds', 'Watch', 'Research', 'Ecosystem', 'Journey']
const FORBIDDEN = ['G05', 'Gemini', 'Simulated', 'simulated', 'Central Command', 'Claude', 'StudioK', 'WorldK Access', 'Aarav', 'Lorem', 'Mock Data']
const EXPECTED_CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'"

const results = []
const check = (id, name, pass, evidence) => {
  results.push({ id, name, pass: Boolean(pass), evidence })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${id}  ${name}${pass ? '' : `  -> ${JSON.stringify(evidence).slice(0, 400)}`}`)
}

const browser = await chromium.launch()
const ctx = (opts = {}) => browser.newContext({ viewport: { width: 1440, height: 900 }, ...opts })

async function open(context, path) {
  const page = await context.newPage()
  const errors = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)) })
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)))
  const res = await page.goto(BASE + path, { waitUntil: 'load' })
  await page.waitForTimeout(500)
  return { page, res, errors }
}

// ---------- N-1 navigation (desktop + mobile) ----------
{
  const c = await ctx()
  for (const path of ['/', '/worlds', '/watch', '/my-journey', '/ideas', '/platforms']) {
    const { page } = await open(c, path)
    const labels = await page.locator('nav[aria-label="Primary"] a').allInnerTexts()
    const current = await page.locator('nav[aria-label="Primary"] a[aria-current="page"]').allInnerTexts()
    const expectCurrent = { '/': ['Discover'], '/worlds': ['Living Worlds'], '/watch': ['Watch'], '/my-journey': ['My Journey'], '/ideas': ['Ideas & Research'], '/platforms': ['Ecosystem'] }[path]
    check('N-1', `desktop nav on ${path}: exactly the six owner-approved destinations (OWNER-REVIEW-01 OR04), aria-current correct`, JSON.stringify(labels) === JSON.stringify(NAV) && JSON.stringify(current) === JSON.stringify(expectCurrent), { labels, current })
    await page.close()
  }
  await c.close()
  const m = await ctx({ viewport: { width: 390, height: 844 } })
  const { page } = await open(m, '/worlds')
  const mob = await page.locator('nav[aria-label="Primary (mobile)"] a').allInnerTexts()
  const mobNames = await page.locator('nav[aria-label="Primary (mobile)"] a').evaluateAll((as) => as.map((a) => a.getAttribute('aria-label') ?? a.textContent.trim()))
  const desktopVisible = await page.locator('nav[aria-label="Primary"]').isVisible()
  check('N-1', 'mobile 390px: bottom bar has the six destinations (names = NAV, visible = short labels); desktop nav hidden', JSON.stringify(mobNames) === JSON.stringify(NAV) && JSON.stringify(mob.map((s) => s.trim())) === JSON.stringify(NAV_SHORT) && !desktopVisible, { mob, mobNames, desktopVisible })
  await m.close()
}

// ---------- page sweep: status, console, forbidden strings, mobile overflow, axe ----------
for (const [label, viewport] of [['desktop', { width: 1440, height: 900 }], ['mobile-390', { width: 390, height: 844 }]]) {
  const c = await ctx({ viewport })
  for (const path of CONSUMER_PAGES) {
    const { page, res, errors } = await open(c, path)
    const status = res?.status()
    if (label === 'desktop') {
      check('B-1', `${path} returns 200 with no console errors`, status === 200 && errors.length === 0, { status, errors })
      const text = await page.evaluate(() => { const c = document.body.cloneNode(true); c.querySelectorAll('[data-copy="G05-frozen"], [data-copy="OA4-approved"]').forEach((e) => e.remove()); document.body.after(c); const t = c.innerText; c.remove(); return t })
      const hits = FORBIDDEN.filter((f) => text.includes(f))
      check('N-2', `${path} has no internal/process/vendor language (outside G05-frozen copy regions)`, hits.length === 0, hits)
      const frozen = await page.locator('[data-copy="G05-frozen"]').allInnerTexts()
      const FROZEN_OK = /^(Explore|Understand|Create|Participate|DT4[HIMC]|Persistent Living Worlds|Ideas, research, science and the book|StudioK, CinemaK, StreamK, music and artistic participation|DT4C, ArenaK and collective modeling|Human-centered intelligence and adaptation|Intelligence, AI × Physics, scientific computation|Media and creative manufacturing|Collective intelligence and modeling|SETPOINT|AtlasK · Navigator · StateK|StudioK · CinemaK · StreamK|ArenaK|Living Symphony — Between Heartbeats portrays human life itself across birth, childhood, relationships, love, separation, loss, memory, renewal, and becoming—with music as an expressive emotional medium\.)$/
      const lines = frozen.flatMap((t) => t.split('\n')).map((l) => l.trim()).filter(Boolean)
      check('N-2b', `${path} G05-frozen regions contain only the frozen G05 strings`, lines.every((l) => FROZEN_OK.test(l)), lines.filter((l) => !FROZEN_OK.test(l)))
      const oa4 = (await page.locator('[data-copy="OA4-approved"]').allInnerTexts()).flatMap((t) => t.split('\n')).map((l) => l.trim()).filter(Boolean)
      const OA4_OK = /^(DT4[HIMC]|Human Becoming|Scientific Intelligence|Media & Experiences|Collective Becoming|Human-centered intelligence and adaptation|Intelligence, AI × Physics, scientific computation|Media and creative manufacturing|Collective intelligence and modeling|SETPOINT|AtlasK · Navigator · StateK|StudioK · CinemaK · StreamK|ArenaK · Continuum)$/
      // OWNER-REVIEW-01 OR17: each pillar also carries its same-origin pathway, labelled with an existing destination name.
      const OR17_OK = /^(My Journey|Ideas & Research|Watch|Play)( →)?$|^→$/
      check('N-2c', `${path} OA4-approved regions contain only the owner-approved OA-4 pillar strings (+ OR17 pathway labels)`, oa4.every((l) => OA4_OK.test(l) || OR17_OK.test(l)), oa4.filter((l) => !OA4_OK.test(l) && !OR17_OK.test(l)))
    } else {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      check('M-1', `${path} at 390px has no horizontal scroll`, overflow <= 0, { overflow })
    }
    await page.addScriptTag({ content: AXE_SOURCE })
    const axe = await page.evaluate(async () => {
      const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] })
      return r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, target: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) }))
    })
    const serious = axe.filter((v) => v.impact === 'serious' || v.impact === 'critical')
    check('A-1', `axe WCAG 2.2 AA (${label}) ${path}: 0 serious/critical`, serious.length === 0, axe)
    await page.close()
  }
  await c.close()
}

// ---------- A-2 keyboard ----------
{
  const c = await ctx()
  // Skip link
  let { page } = await open(c, '/worlds')
  await page.keyboard.press('Tab')
  const first = await page.evaluate(() => document.activeElement?.textContent?.trim())
  await page.keyboard.press('Enter')
  await page.waitForTimeout(150)
  const afterSkip = await page.evaluate(() => document.activeElement?.id || location.hash)
  check('A-2', 'first Tab reaches "Skip to content" and it moves to main', first === 'Skip to content' && /face-main/.test(afterSkip), { first, afterSkip })
  await page.close()

  // World switcher: open, filter, arrows, Enter navigates; Escape returns focus
  ;({ page } = await open(c, '/worlds/living-forest'))
  const toggle = page.getByRole('button', { name: 'Change world' })
  await toggle.focus()
  await page.keyboard.press('Enter')
  await page.waitForTimeout(150)
  const inputFocused = await page.evaluate(() => document.activeElement?.getAttribute('role'))
  await page.keyboard.type('sym')
  await page.waitForTimeout(100)
  const activeDesc = await page.evaluate(() => { const el = document.activeElement; const id = el?.getAttribute('aria-activedescendant'); return id ? document.getElementById(id)?.textContent : null })
  await page.keyboard.press('Escape')
  await page.waitForTimeout(100)
  const backOnToggle = await page.evaluate(() => document.activeElement?.textContent?.trim())
  const panelHidden = await page.locator('.face-switcher__panel').first().isHidden()
  check('A-2', 'switcher: Enter opens & focuses combobox, filter sets active option, Escape closes and returns focus', inputFocused === 'combobox' && /Living Symphony/.test(activeDesc ?? '') && backOnToggle === 'Change world' && panelHidden, { inputFocused, activeDesc, backOnToggle, panelHidden })
  await toggle.focus()
  await page.keyboard.press('Enter')
  await page.waitForTimeout(100)
  await page.keyboard.type('civil')
  await page.keyboard.press('Enter')
  await page.waitForURL('**/worlds/living-civilization', { timeout: 5000 }).catch(() => {})
  check('A-2', 'switcher: Enter on the active option navigates to that world', page.url().endsWith('/worlds/living-civilization'), { url: page.url() })
  await page.close()

  // Tabs
  ;({ page } = await open(c, '/worlds/living-forest'))
  const tabs = page.getByRole('tab')
  await tabs.first().focus()
  await page.keyboard.press('ArrowRight')
  const sel1 = await page.evaluate(() => [document.activeElement?.textContent, document.activeElement?.getAttribute('aria-selected')])
  await page.keyboard.press('End')
  const sel2 = await page.evaluate(() => document.activeElement?.textContent)
  await page.keyboard.press('Home')
  const sel3 = await page.evaluate(() => document.activeElement?.textContent)
  const visiblePanels = await page.locator('[role="tabpanel"]:visible').count()
  check('A-2', 'tabs: ArrowRight/End/Home move selection; exactly one visible tabpanel', sel1[0] === 'Places' && sel1[1] === 'true' && sel2 === 'My Memories' && sel3 === 'Explore' && visiblePanels === 1, { sel1, sel2, sel3, visiblePanels })

  // Account menu
  const acct = page.locator('.face-account__button')
  await acct.focus()
  await page.keyboard.press('Enter')
  const expanded = await acct.getAttribute('aria-expanded')
  await page.keyboard.press('Escape')
  const collapsed = await acct.getAttribute('aria-expanded')
  const focusBack = await page.evaluate(() => document.activeElement?.classList.contains('face-account__button'))
  check('A-2', 'account menu: Enter opens, Escape closes and returns focus', expanded === 'true' && collapsed === 'false' && focusBack, { expanded, collapsed, focusBack })
  await page.close()

  // Directory search keeps focus and announces results
  ;({ page } = await open(c, '/worlds'))
  const search = page.getByLabel('Search worlds')
  await search.focus()
  await page.keyboard.type('music')
  await page.waitForTimeout(150)
  const status = await page.locator('.face-result-count[role="status"]').innerText()
  const stillFocused = await page.evaluate(() => document.activeElement?.id === 'world-search')
  const url = page.url()
  check('S-1', 'directory: typing filters live, keeps focus, announces count, syncs URL', /Showing \d+ of 15/.test(status) && stillFocused && url.includes('q=music'), { status, stillFocused, url })
  await page.close()
  await c.close()
}

// ---------- S-2 injection ----------
{
  const c = await ctx()
  const { page } = await open(c, '/worlds')
  const payload = '<img src=x onerror="window.__xss=1">'
  await page.getByLabel('Search worlds').fill(payload)
  await page.getByRole('button', { name: 'Change world' }).click()
  await page.getByLabel('Filter worlds').fill(payload)
  await page.waitForTimeout(300)
  const xss = await page.evaluate(() => [window.__xss ?? null, document.querySelectorAll('img[src="x"]').length])
  check('S-2', 'search and switcher input never becomes markup', xss[0] === null && xss[1] === 0, { xss })
  const { page: p2 } = await open(c, `/worlds?q=${encodeURIComponent(payload)}`)
  const xss2 = await p2.evaluate(() => [window.__xss ?? null, document.querySelectorAll('img[src="x"]').length])
  check('S-2', 'query-string payload is rendered as text only', xss2[0] === null && xss2[1] === 0, { xss2 })
  await c.close()
}

// ---------- A-3 reduced motion ----------
{
  const count = async (reducedMotion) => {
    const c = await ctx({ reducedMotion })
    await c.addInitScript(() => {
      window.__raf = 0
      const orig = window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame = (cb) => { window.__raf++; return orig(cb) }
    })
    const { page } = await open(c, '/worlds/living-forest/threshold')
    // VP01-E: the loop deliberately starts after load + idle (requestIdleCallback, timeout 1.5 s); wait it out.
    await page.waitForTimeout(2000)
    const before = await page.evaluate(() => window.__raf)
    await page.waitForTimeout(1000)
    const after = await page.evaluate(() => window.__raf)
    const motion = await page.locator('canvas').first().getAttribute('data-motion')
    await c.close()
    return { perSecond: after - before, motion }
  }
  const reduce = await count('reduce')
  const normal = await count('no-preference')
  check('A-3', 'prefers-reduced-motion: canvas static and no animation loop running', reduce.motion === 'static' && reduce.perSecond <= 2, reduce)
  check('A-3', 'without the preference the ambient animation runs at ~30 fps (control)', normal.motion === 'animated' && normal.perSecond >= 20, normal)
}

// ---------- X-1 headers & third-party hosts ----------
{
  for (const path of ['/', '/worlds', '/my-journey', '/go/living-forest']) {
    const r = await fetch(BASE + path)
    const html = await r.text()
    const csp = r.headers.get('content-security-policy')
    const ext = [...html.matchAll(/<(?:script|link|img|iframe|source)[^>]+(?:src|href)="(https?:\/\/[^"]+)"/g)].map((m) => m[1])
    check('X-1', `${path}: enforced consumer CSP, nosniff, frame DENY, no third-party subresources`,
      csp === EXPECTED_CSP && r.headers.get('x-content-type-options') === 'nosniff' && r.headers.get('x-frame-options') === 'DENY' && ext.length === 0,
      { csp, ext })
  }
  const v1 = await fetch(BASE + '/founder')
  check('X-1', 'V1-I page keeps report-only CSP and gets no enforced consumer CSP', v1.headers.get('content-security-policy') === null && Boolean(v1.headers.get('content-security-policy-report-only')), { enforced: v1.headers.get('content-security-policy') })
  for (const [path, status] of [['/worlds/unknown', 404], ['/go/unknown', 404], ['/admin', 404], ['/auth/sign-in', 404], ['/account', 404], ['/echo/discover', 404]]) {
    const r = await fetch(BASE + path, { redirect: 'manual' })
    check('R-3', `${path} is ${status}`, r.status === status, { status: r.status })
  }
  const post = await fetch(BASE + '/worlds', { method: 'POST' })
  check('X-1', 'non-GET on a consumer page is 405', post.status === 405, { status: post.status })
}

// ---------- F-1 JS weight per route (gzip) ----------
{
  const weights = {}
  const budgets = { '/': 170_000, '/worlds': 150_000, '/worlds/living-forest': 150_000, '/my-journey': 150_000 }
  const c = await ctx()
  for (const [path, budget] of Object.entries(budgets)) {
    const page = await c.newPage()
    const bodies = []
    page.on('response', async (r) => { if (r.request().resourceType() === 'script') { try { bodies.push(gzipSync(await r.body()).length) } catch {} } })
    await page.goto(BASE + path, { waitUntil: 'load' })
    await page.waitForTimeout(800)
    const total = bodies.reduce((a, b) => a + b, 0)
    check('F-1', `${path}: JavaScript ${Math.round(total / 1024)} KB gz <= ${Math.round(budget / 1024)} KB budget (C01-G)`, total <= budget, { bytesGz: total, scripts: bodies.length })
    weights[path] = total
    await page.close()
  }
  // F-1b: what Face V2 itself adds on top of the shared root-layout baseline, measured on a V1-I page of the
  // same build. The baseline is pre-existing (Echo shell client auth bundles the Supabase browser client into
  // every route, V1 included) and is reported separately (C02-H / C02-J), not hidden.
  const page = await c.newPage()
  const base = []
  page.on('response', async (r) => { if (r.request().resourceType() === 'script') { try { base.push(gzipSync(await r.body()).length) } catch {} } })
  await page.goto(BASE + '/founder', { waitUntil: 'load' })
  await page.waitForTimeout(800)
  const baseline = base.reduce((a, b) => a + b, 0)
  for (const [path, total] of Object.entries(weights)) {
    check('F-1b', `${path}: Face adds ${Math.round((total - baseline) / 1024)} KB gz over the V1 /founder baseline (${Math.round(baseline / 1024)} KB) <= 30 KB`, total - baseline <= 30_000, { total, baseline })
  }
  await c.close()
}

await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\nface-e2e: ${results.length - failed.length}/${results.length} passed`)
if (OUT) writeFileSync(OUT, JSON.stringify({ base: BASE, at: new Date().toISOString(), total: results.length, failed: failed.length, results }, null, 2))
process.exit(failed.length ? 1 : 0)
