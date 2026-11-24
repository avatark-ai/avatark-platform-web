import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// AVK-FACE-V2-C03-1A PF-1c: the Echo-only shell parts are loaded lazily (PF-1/PF-1b, so non-Echo routes never
// download them) and from ONE module (so their shared code is emitted once, C03-1A-C).
const SHELL = readFileSync(new URL('./EchoShell.tsx', import.meta.url), 'utf8')
const PARTS = ['EchoHeader', 'EchoBottomNav', 'EchoContextNav', 'EchoFooter'] as const

export function lazyShellIssues(src: string): string[] {
  const issues: string[] = []
  const specifiers = [...src.matchAll(/dynamic\(\s*\(\)\s*=>\s*import\(\s*["']([^"']+)["']\s*\)/g)].map((m) => m[1])
  if (specifiers.length !== PARTS.length) issues.push(`expected ${PARTS.length} dynamic imports, found ${specifiers.length}`)
  if (new Set(specifiers).size > 1) issues.push(`dynamic imports use ${new Set(specifiers).size} modules: ${[...new Set(specifiers)].join(', ')}`)
  for (const p of PARTS) {
    if (new RegExp(`^import[^\\n]*\\b${p}\\b[^\\n]*from`, 'm').test(src)) issues.push(`${p} is statically imported`)
    if (!new RegExp(`const ${p} = dynamic\\(`).test(src)) issues.push(`${p} is not loaded with next/dynamic`)
  }
  return issues
}

test('PF-1c: the four Echo-only shell parts load lazily from a single module', () => {
  assert.deepEqual(lazyShellIssues(SHELL), [])
  const parts = readFileSync(new URL('./EchoShellParts.tsx', import.meta.url), 'utf8')
  assert.match(parts, /^"use client";/)
  for (const p of PARTS) assert.match(parts, new RegExp(`export \\{ ${p} \\} from "\\./${p}";`))
})

test('PF-1c negative controls: the PF-1b form (one module per part) and a static import are rejected', () => {
  const pf1b = PARTS.map((p) => `const ${p} = dynamic(() => import("./${p}").then((m) => m.${p}));`).join('\n')
  assert.match(lazyShellIssues(pf1b).join(';'), /dynamic imports use 4 modules/)
  const eager = `import { EchoFooter } from "./EchoFooter";\n` + SHELL
  assert.ok(lazyShellIssues(eager).includes('EchoFooter is statically imported'))
})
