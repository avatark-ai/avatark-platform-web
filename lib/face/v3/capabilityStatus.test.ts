// AVK-FACE-V3-FINAL-02B J07 (OD-J08): unavailable capabilities are informational text, never button-like controls.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { CAPABILITY_STATE_LABEL, worldEntryState } from './capabilityStatus.ts'

test('CS-1: five distinct states with distinct labels; none is a generic "coming soon"', () => {
  assert.deepEqual(Object.keys(CAPABILITY_STATE_LABEL), ['planned', 'blocked', 'unavailable', 'restricted', 'withdrawn'])
  const labels = Object.values(CAPABILITY_STATE_LABEL)
  assert.equal(new Set(labels).size, 5)
  for (const l of labels) assert.doesNotMatch(l, /coming soon/i)
  assert.deepEqual(CAPABILITY_STATE_LABEL, { planned: 'Planned experience', blocked: 'Research in progress', unavailable: 'Not available yet', restricted: 'Access not enabled', withdrawn: 'No longer available' })
})

test('CS-2: world entry state follows the registry availability label', () => {
  assert.equal(worldEntryState('Planned Content'), 'planned')
  assert.equal(worldEntryState('Protected Preview'), 'restricted')
})

test('CS-3: no Face consumer surface renders a button-styled or aria-disabled unavailable marker', () => {
  const root = process.cwd(); const bad: string[] = []
  const walk = (d: string) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else if (/\.tsx$/.test(n)) {
    const s = readFileSync(p, 'utf8')
    if (/aria-disabled\s*=|className="face-btn"[^>]*>\s*(Not|Sign-in is not)/.test(s)) bad.push(relative(root, p))
  } } }
  for (const d of ['components/face', 'app/(consumer)']) walk(join(root, d))
  assert.deepEqual(bad, [])
})

test('CS-4: StatusNote is plain informational text (no role, tabindex, button, link or disabled semantics)', () => {
  const s = readFileSync(join(process.cwd(), 'components/face/v3/StatusNote.tsx'), 'utf8')
  const jsx = s.slice(s.indexOf('return ('))
  assert.match(jsx, /<p className=\{`face-v3-status/)
  assert.doesNotMatch(jsx, /role=|tabIndex|<button|<a\b|<Link|aria-disabled|disabled|onClick|face-btn/)
  const css = readFileSync(join(process.cwd(), 'components/face/v3/face-v3.css'), 'utf8')
  const rule = css.slice(css.indexOf('.face .face-v3-status {'), css.indexOf('}', css.indexOf('.face .face-v3-status {')))
  assert.doesNotMatch(rule, /not-allowed|pointer|border:/)
})
