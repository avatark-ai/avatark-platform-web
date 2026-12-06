// AVK-FACE-V3-FINAL-03C A09: destination regression qualification for A08 (owner OD-A05-1).
//   FACE_E2E_MODULES=/path/node_modules node scripts/v3/face-v3-e2e-f03c.mjs <base> <mode> [out.json]
// modes:
//   destinations  any loopback build (institutional or consumer-v2): PrometheusK and StreamK render as non-interactive
//                 plain text on every institutional URL; products stay visible with their descriptions; no off-origin
//                 link remains; keyboard traversal never reaches them; axe WCAG 2.x A/AA clean on / and /ecosystem.
//   identity-returning  consumer fixture build served with FACE_FIXTURE_PERSONA=returning: the Identity broker account
//                 links are unchanged (exact four hrefs and labels).
//   identity-anonymous  consumer fixture build, anonymous: no Identity account link is rendered.
// Check ids use the R- prefix (FINAL-03C). Automated Chromium evidence only; not WCAG conformance.
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const MODULES = process.env.FACE_E2E_MODULES
if (!MODULES) { console.error('set FACE_E2E_MODULES'); process.exit(2) }
const req = createRequire(join(MODULES, 'noop.js'))
const { chromium } = req('playwright')
const AXE = readFileSync(req.resolve('axe-core/axe.min.js'), 'utf8')
const [BASE, MODE, OUT] = process.argv.slice(2)
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(BASE ?? '')) { console.error('loopback base required'); process.exit(2) }
if (!['destinations', 'identity-returning', 'identity-anonymous'].includes(MODE)) { console.error('mode required'); process.exit(2) }

const results = []
const check = (id, name, ok, detail = {}) => { results.push({ id, name, ok: Boolean(ok), detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  ${name}${ok ? '' : '  -> ' + JSON.stringify(detail).slice(0, 700)}`) }
const browser = await chromium.launch()
const newPage = async (opts = {}) => { const ctx = await browser.newContext({ reducedMotion: 'reduce', ...opts }); return { ctx, page: await ctx.newPage() } }
const axe = async (page) => { await page.addScriptTag({ content: AXE }); return page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] })).violations.map((v) => ({ id: v.id, n: v.nodes.length }))) }

const HOSTS = /(^|\/\/)(www\.)?(prometheusk\.avatark\.io|streamk\.ai)(\/|$|:)/i
const NAMES = ['PrometheusK', 'StreamK']
// Must mirror lib/release/scope.ts INSTITUTIONAL_URLS (13 pages + 12 plates).
const PLATES = ['orientation', 'symmetry', 'repetition', 'verticality', 'threshold', 'precision', 'circumambulation', 'material-logic', 'fractals', 'time', 'erosion', 'synthesis']
const INSTITUTIONAL_URLS = ['/', '/living-worlds', '/foundation', '/ecosystem', '/canon', '/canon/alignment', '/canon/dynamics', '/canon/operators', '/canon/sacred-geometry', '/founder', '/founder/question', '/founder/synthesis', '/founder/future', ...PLATES.map((s) => `/canon/sacred-geometry/${s}`)]

// Everything in the document that could navigate or activate: any [href], [src] on frames, form actions,
// formaction, data-href, inline onclick, role=link/button, and tabindex >= 0.
const scanDom = () => {
  const base = location.origin
  const out = { offOrigin: [], targets: [], interactiveNamed: [] }
  for (const el of document.querySelectorAll('[href],[action],[formaction],[data-href],[onclick],iframe[src],frame[src]')) {
    for (const a of ['href', 'action', 'formaction', 'data-href', 'src']) {
      const v = el.getAttribute(a)
      if (!v || v.startsWith('#')) continue
      let u; try { u = new URL(v, base) } catch { continue }
      if (!/^https?:$/.test(u.protocol)) continue
      if (u.origin !== base && el.tagName !== 'LINK' && el.tagName !== 'SCRIPT') out.offOrigin.push(`${el.tagName}[${a}]=${v}`)
      out.targets.push(v)
    }
  }
  const t = (e) => (e.textContent ?? '').replace(/\s+/g, ' ').trim()
  for (const el of document.querySelectorAll('a,button,[role="link"],[role="button"],[tabindex],summary,[onclick]')) {
    const ti = el.getAttribute('tabindex')
    if (el.hasAttribute('tabindex') && !(Number(ti) >= 0) && !['A', 'BUTTON', 'SUMMARY'].includes(el.tagName)) continue
    const text = t(el)
    if (/PrometheusK|StreamK/.test(text) && text.length < 80) out.interactiveNamed.push({ tag: el.tagName, role: el.getAttribute('role'), text, href: el.getAttribute('href') })
  }
  return out
}

if (MODE === 'destinations') {
  const { ctx, page } = await newPage({ viewport: { width: 1440, height: 900 } })
  const perRoute = []
  for (const r of INSTITUTIONAL_URLS) {
    const res = await page.goto(BASE + r, { waitUntil: 'networkidle' })
    const html = await res.text()
    const dom = await page.evaluate(scanDom)
    const rawAnchors = [...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/gi)].map((m) => m[1]).filter((h) => HOSTS.test(h))
    const ctaText = (html.match(/Open (PrometheusK|StreamK)/g) || []).length
    perRoute.push({ route: r, status: res.status(), offOrigin: dom.offOrigin, hostTargets: dom.targets.filter((h) => HOSTS.test(h)), rawAnchors, interactiveNamed: dom.interactiveNamed, ctaText })
  }
  check('R-1', `all ${INSTITUTIONAL_URLS.length} institutional URLs return 200`, perRoute.every((p) => p.status === 200), perRoute.filter((p) => p.status !== 200).map((p) => [p.route, p.status]))
  check('R-2', 'no element on any institutional URL targets prometheusk.avatark.io or (www.)streamk.ai (href, action, formaction, data-href, frame src; DOM and served HTML)', perRoute.every((p) => p.hostTargets.length === 0 && p.rawAnchors.length === 0), perRoute.filter((p) => p.hostTargets.length || p.rawAnchors.length))
  check('R-3', 'no off-origin link, form, frame or data-href remains on any institutional URL (nothing else became clickable)', perRoute.every((p) => p.offOrigin.length === 0), perRoute.filter((p) => p.offOrigin.length).map((p) => [p.route, p.offOrigin]))
  check('R-4', 'no "Open PrometheusK"/"Open StreamK" call to action and no link, button, role=link/button or tabbable element named PrometheusK/StreamK', perRoute.every((p) => p.ctaText === 0 && p.interactiveNamed.length === 0), perRoute.filter((p) => p.ctaText || p.interactiveNamed.length).map((p) => [p.route, p.ctaText, p.interactiveNamed]))

  for (const w of [1440, 390]) {
    await page.setViewportSize({ width: w, height: 900 })
    await page.goto(BASE + '/ecosystem', { waitUntil: 'networkidle' })
    const m = await page.evaluate((NAMES) => {
      const t = (e) => (e.textContent ?? '').replace(/\s+/g, ' ').trim()
      const visible = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' }
      const body = t(document.body)
      const occ = {}
      for (const n of NAMES) {
        // leaf-ish elements whose own text is exactly the product name
        const els = [...document.querySelectorAll('h2,h3,h4,span,li,p,strong,b,div')].filter((e) => t(e) === n && ![...e.children].some((c) => t(c) === n))
        occ[n] = els.map((e) => {
          const s = getComputedStyle(e)
          const anc = e.closest('a,button,[role="link"],[role="button"]')
          return { tag: e.tagName, visible: visible(e), cursor: s.cursor, underline: /underline/.test(s.textDecorationLine), linkClass: /link-underline/.test(e.className || ''), tabindex: e.getAttribute('tabindex'), inInteractive: Boolean(anc) }
        })
      }
      return {
        occ, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        pkDesc: body.includes('Structured practices that change behavior.'), skDesc: body.includes('Witness journeys, practices, and stories as they unfold.'),
        pkHeading: [...document.querySelectorAll('h3')].some((h) => t(h) === 'PrometheusK' && visible(h)),
        skHeading: [...document.querySelectorAll('h3')].some((h) => t(h) === 'StreamK' && visible(h)),
      }
    }, NAMES)
    const all = [...m.occ.PrometheusK, ...m.occ.StreamK]
    check('R-5', `@${w} /ecosystem keeps PrometheusK and StreamK visible (engine/platform headings and descriptions present)`, m.pkHeading && m.skHeading && m.pkDesc && m.skDesc && m.occ.PrometheusK.some((o) => o.visible) && m.occ.StreamK.some((o) => o.visible), { pkHeading: m.pkHeading, skHeading: m.skHeading, pkDesc: m.pkDesc, skDesc: m.skDesc, counts: [m.occ.PrometheusK.length, m.occ.StreamK.length] })
    check('R-6', `@${w} no misleading clickable treatment: no product-name occurrence sits in an interactive element, is tabbable, uses a pointer cursor, underline or the link-underline style`, all.length > 0 && all.every((o) => !o.inInteractive && o.cursor !== 'pointer' && !o.underline && !o.linkClass && !(Number(o.tabindex) >= 0 && o.tabindex !== null)), { offenders: all.filter((o) => o.inInteractive || o.cursor === 'pointer' || o.underline || o.linkClass || (o.tabindex !== null && Number(o.tabindex) >= 0)) })
    check('R-7', `@${w} /ecosystem no horizontal overflow`, m.overflow <= 0, { overflow: m.overflow })

    // Keyboard: Tab through the whole page; nothing focused may be (or point at) PrometheusK/StreamK.
    await page.goto(BASE + '/ecosystem', { waitUntil: 'networkidle' })
    await page.evaluate(() => document.activeElement?.blur())
    const seen = []
    for (let i = 0; i < 400; i++) {
      await page.keyboard.press('Tab')
      const f = await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; return { tag: e.tagName, text: (e.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 60), href: e.getAttribute('href'), key: e.outerHTML.slice(0, 120) } })
      if (!f) break
      if (seen.length && seen[0].key === f.key) break
      seen.push(f)
    }
    const hit = seen.filter((f) => /PrometheusK|StreamK/.test(f.text) && f.text.length < 40 || HOSTS.test(f.href ?? ''))
    check('R-8', `@${w} keyboard traversal of /ecosystem (${seen.length} stops) never reaches a PrometheusK/StreamK destination; Enter on their names cannot navigate`, seen.length > 0 && hit.length === 0, { stops: seen.length, hit })
  }
  // Enter/click on the plain names does not navigate
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(BASE + '/ecosystem', { waitUntil: 'networkidle' })
  const before = page.url()
  for (const n of NAMES) { await page.getByText(n, { exact: true }).first().click({ timeout: 5000 }).catch(() => {}); await page.keyboard.press('Enter'); await page.waitForTimeout(300) }
  check('R-9', 'clicking the plain product names (then Enter) leaves the page where it was (no navigation, no popup)', page.url() === before && ctx.pages().length === 1, { before, after: page.url(), pages: ctx.pages().length })

  for (const [r, w] of [['/', 1440], ['/', 390], ['/ecosystem', 1440], ['/ecosystem', 390]]) {
    await page.setViewportSize({ width: w, height: 900 })
    await page.goto(BASE + r, { waitUntil: 'networkidle' })
    const v = await axe(page)
    check('R-10', `@${w} ${r} axe WCAG 2.x A/AA: 0 violations`, v.length === 0, { v })
  }
  await ctx.close()
} else {
  const { ctx, page } = await newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(BASE + '/my-journey', { waitUntil: 'networkidle' })
  const links = await page.evaluate(() => [...document.querySelectorAll('a[href^="http"]')].map((a) => ({ label: (a.textContent ?? '').replace(/\s+/g, ' ').trim(), href: a.getAttribute('href'), rel: a.getAttribute('rel'), target: a.getAttribute('target') })))
  const O = 'https://avatark-identity-web-git-identity-preview-avatark.vercel.app'
  const expected = [['Overview', `${O}/account`], ['Profile', `${O}/account/profile`], ['Security', `${O}/account/security`], ['Privacy', `${O}/account/privacy`]]
  if (MODE === 'identity-returning') {
    // The four links render in more than one place (account card and account menu); require exactly these four
    // destinations, each with its established label, and nothing else off-origin. The count is recorded so a
    // before/after run (A09) can prove it unchanged.
    const got = links.map((l) => [l.label, l.href])
    const uniq = [...new Map(got.map((g) => [g.join('|'), g])).values()]
    const exp = new Set(expected.map((e) => e.join('|')))
    check('R-11', 'returning persona: Identity broker account links unchanged (Overview, Profile, Security, Privacy at the established Identity origin) and no other off-origin link', uniq.length === 4 && uniq.every((g) => exp.has(g.join('|'))) && got.every((g) => exp.has(g.join('|'))), { total: got.length, uniq })
  } else {
    check('R-12', 'anonymous: no Identity account link and no other off-origin link on /my-journey', links.length === 0, { links })
  }
  await ctx.close()
}

await browser.close()
const passed = results.filter((r) => r.ok).length
console.log(`\nface-v3-f03c [${MODE}]: ${passed}/${results.length} passed`)
if (OUT) writeFileSync(OUT, JSON.stringify({ base: BASE, mode: MODE, passed, total: results.length, results }, null, 1))
process.exit(passed === results.length ? 0 : 1)
