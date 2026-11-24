import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

// AVK-FACE-V2-C03-1A (F-C03-1): the registry barrel must not re-export a 'use client' module.
//
// hooks.ts is 'use client'. While index.ts re-exported it, any Server Component that imported anything
// from '@avatark/product-registry' made hooks.ts a client reference, and its client chunk carried the whole
// PRODUCT_REGISTRY (long descriptions and the Platform project's default Vercel domain) to the browser on
// every such page. The hooks stay available from the '@avatark/product-registry/hooks' subpath.

const SRC = new URL('.', import.meta.url).pathname
const read = (f: string) => readFileSync(join(SRC, f), 'utf8')

const isClientModule = (src: string) => /^\s*(['"])use client\1/.test(src)

/** Relative modules re-exported by a barrel (`export ... from './x.ts'`), excluding type-only re-exports. */
export function reexportedModules(barrel: string): string[] {
  const out: string[] = []
  for (const m of barrel.matchAll(/^export\s+(type\s+)?(?:\{[^}]*\}|\*(?:\s+as\s+\w+)?)\s+from\s+['"](\.\/[^'"]+)['"]/gm)) {
    if (!m[1]) out.push(m[2])
  }
  return out
}

export function clientModulesReexported(barrel: string, sources: Record<string, string>): string[] {
  return reexportedModules(barrel).filter((p) => {
    const src = sources[p.replace(/^\.\//, '')]
    return src !== undefined && isClientModule(src)
  })
}

const sources = Object.fromEntries(readdirSync(SRC).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts')).map((f) => [f, read(f)]))

test('hooks.ts is still a client module (the guard below would be vacuous otherwise)', () => {
  assert.equal(isClientModule(sources['hooks.ts']), true)
})

test('the package barrel re-exports no client module', () => {
  assert.deepEqual(clientModulesReexported(read('index.ts'), sources), [])
})

test('negative control: the pre-C03-1A barrel (hooks re-exported) is rejected', () => {
  const before = read('index.ts') + "\nexport {\n  useProductRegistry,\n  useProduct,\n} from './hooks.ts'\n"
  assert.deepEqual(clientModulesReexported(before, sources), ['./hooks.ts'])
  // type-only re-exports of a client module are erased at build time and are allowed
  assert.deepEqual(clientModulesReexported("export type { X } from './hooks.ts'\n", sources), [])
})

test('the hooks remain reachable through the ./hooks subpath export', () => {
  const pkg = JSON.parse(readFileSync(join(SRC, '..', 'package.json'), 'utf8'))
  assert.equal(pkg.exports['./hooks'].default, './src/hooks.ts')
  assert.equal(pkg.exports['.'].default, './src/index.ts')
  for (const name of ['useProductRegistry', 'useProduct', 'useProductsByCategory', 'useVisibleProducts', 'useProductCapability']) {
    assert.match(sources['hooks.ts'], new RegExp(`export function ${name}\\b`))
  }
})
