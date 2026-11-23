import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { createHash } from 'node:crypto'
import { INSTITUTIONAL_URLS } from './scope.ts'

// AVK-FACE-V2-C02-0: V1 institutional (V1-I) preservation certification.
//
// C01-B gap G-1: content/foundation/canon.md (the Four Axes) and architecture.md had no hash pin, so
// an edit to the Canon text would not have failed any test. These pins are the bytes at the owner-
// accepted RC 8d61a85. They may change ONLY through an owner-approved V1 copy amendment -- never to
// make a Face V2 change pass.
const sha = (s: string | Buffer) => createHash('sha256').update(s).digest('hex')
const root = process.cwd()

const V1_FILE_PINS: Record<string, string> = {
  'content/foundation/canon.md': '847088e4982ef63612ff281d9797a22bdd37cb524ed2530a1d5ade4f878085d0',
  'content/foundation/architecture.md': 'ad9b70069cc30b1dae09642c1c7e004d6540c301c4043faba477e3c69cba9952',
  // Whole-file pin in addition to lib/content/founderLetter.test.ts's chapter/paragraph pins.
  'content/foundation/founder-letter.md': '13da5b0d143bc569b598cf91b56fb73f9bde4d85ead4e0fd627ec59cc08ee0e5',
}

for (const [file, expected] of Object.entries(V1_FILE_PINS)) {
  test(`V1-I ${file} is byte-identical to 8d61a85`, () => {
    assert.equal(sha(readFileSync(join(root, file))), expected)
  })
}

test('the Four Canon axes remain Awareness, Wisdom, Responsibility, Creation (in order)', () => {
  const canon = readFileSync(join(root, 'content/foundation/canon.md'), 'utf8')
  const headings = canon.split('\n').filter((l) => /^## /.test(l)).map((l) => l.slice(3).trim())
  assert.deepEqual(headings.slice(0, 4), ['Awareness', 'Wisdom', 'Responsibility', 'Creation'])
})

// C01-B §3 / C01-C X-8: Gemini G05 invented Canon axis and "DT4 pillar" names that contradict V1-I.
// They must never enter the product, in any scope.
export const G05_FORBIDDEN_CANON_STRINGS = [
  'Living Presence over Passive Consumption',
  'Cultural Depth & Universal Human Resonance',
  'Cultural Depth &amp; Universal Human Resonance',
  'Continuity of Memory & Personal Becoming',
  'Continuity of Memory &amp; Personal Becoming',
  'Stewardship of Nature, Art & Future Civilization',
  'Stewardship of Nature, Art &amp; Future Civilization',
  // NOTE: G05's pillar 01 "Persistent Living Worlds" is deliberately NOT listed: that phrase is genuine V1-I copy
  // (founder-letter.md, unificationCopy.ts). The "DT4 Pillar 0" label pattern below catches G05's pillar scheme.
  'Adaptive Personal Journey',
  'Shared Identity & Continuity',
  'Co-Creative Ecosystem Evolution',
  'DT4 Pillar 0',
  'Architecture of Becoming Vault',
] as const

const SCANNED_DIRS = ['app', 'components', 'lib', 'content', 'packages']
const SCANNED_EXT = /\.(tsx?|mjs|md|mdx|json|css)$/

function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist' || name.startsWith('.')) continue
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (SCANNED_EXT.test(name)) out.push(p)
  }
  return out
}

test('no Gemini G05 invented Canon/DT4 text exists anywhere in product source', () => {
  const self = join(root, 'lib/release/v1Preservation.test.ts')
  const hits: string[] = []
  for (const d of SCANNED_DIRS) {
    for (const f of walk(join(root, d))) {
      if (f === self) continue
      const src = readFileSync(f, 'utf8')
      for (const s of G05_FORBIDDEN_CANON_STRINGS) if (src.includes(s)) hits.push(`${relative(root, f).split(sep).join('/')}: "${s}"`)
    }
  }
  assert.deepEqual(hits, [])
})

test('V1-I route-parity baseline covers exactly the 25 frozen institutional URLs from 8d61a85', () => {
  const doc = JSON.parse(readFileSync(join(root, 'lib/release/v1RouteParity.baseline.json'), 'utf8'))
  assert.equal(doc.sourceCommit, '8d61a85a6dcef161c0e29329cf452bee0af41253')
  assert.deepEqual(Object.keys(doc.routes).sort(), [...INSTITUTIONAL_URLS].sort())
  for (const [url, r] of Object.entries(doc.routes) as [string, { status: number; sha256: string }][]) {
    assert.equal(r.status, 200, url)
    assert.match(r.sha256, /^[0-9a-f]{64}$/, url)
  }
})

test('CI runs the unit suite (pnpm test), so these pins actually gate merges', () => {
  const ci = readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8')
  assert.match(ci, /- run: pnpm test\n/)
})
