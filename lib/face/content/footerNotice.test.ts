import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { footerNotice } from './footerNotice.ts'
import { PROD_SCOPE_I_COPY } from '../../content/prodScopeICopy.ts'

test('Track H: the footer notice is a verbatim sentence of approved AVK-PROD-GK-01', () => {
  assert.equal(footerNotice(), 'Public access is not yet available.')
  assert.ok(PROD_SCOPE_I_COPY['AVK-PROD-GK-01'].endsWith(footerNotice()))
})

test('Track H: the consumer footer no longer claims a local build and renders the register sentence', () => {
  const src = readFileSync(new URL('../../../components/face/shell/ConsumerFooter.tsx', import.meta.url), 'utf8')
  assert.doesNotMatch(src, /Local review build/)
  assert.match(src, /\{footerNotice\(\)\}/)
})
