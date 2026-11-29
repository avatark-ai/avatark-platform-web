import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createDialogStack, trapTab, type InertTarget } from './dialogStack.ts'

function el(attrs: Record<string, string> = {}, children: unknown[] = []): InertTarget & { attrs: Record<string, string> } {
  return {
    attrs: { ...attrs },
    hasAttribute(n) { return n in this.attrs },
    getAttribute(n) { return n in this.attrs ? this.attrs[n]! : null },
    setAttribute(n, v) { this.attrs[n] = v },
    removeAttribute(n) { delete this.attrs[n] },
    contains(o) { return children.includes(o) },
  }
}

test('D-1: first dialog inerts the background; the last close restores the prior attributes exactly', () => {
  const st = createDialogStack()
  const bg = el()
  st.push('a', bg, {})
  assert.deepEqual(bg.attrs, { inert: '', 'aria-hidden': 'true' })
  st.push('b', bg, {})
  st.remove('b')
  assert.deepEqual(bg.attrs, { inert: '', 'aria-hidden': 'true' }, 'still inert while a is open')
  st.remove('a')
  assert.deepEqual(bg.attrs, {})
})

test('D-2: a background that was already inert / aria-hidden keeps its prior values', () => {
  const st = createDialogStack()
  const bg = el({ inert: '', 'aria-hidden': 'false' })
  st.push('a', bg, {})
  st.remove('a')
  assert.deepEqual(bg.attrs, { inert: '', 'aria-hidden': 'false' })
})

test('D-3: only the topmost dialog handles keys; out-of-order removal is safe', () => {
  const st = createDialogStack()
  st.push('a', null, {})
  st.push('b', null, {})
  assert.equal(st.isTopmost('b'), true)
  assert.equal(st.isTopmost('a'), false)
  st.remove('a')
  assert.equal(st.isTopmost('b'), true)
  st.remove('b')
  st.remove('b')
  assert.equal(st.depth(), 0)
})

test('D-4: a dialog rendered inside the container it would inert is refused (CE03 defect)', () => {
  const node = {}
  const st = createDialogStack()
  assert.throws(() => st.push('a', el({}, [node]), node), /outside the inert background/)
  assert.equal(st.depth(), 0)
})

test('D-5: Tab / Shift+Tab wrap at the ends and recover escaped focus', () => {
  const f = ['x', 'y', 'z']
  assert.equal(trapTab(f, 'z', false), 'x')
  assert.equal(trapTab(f, 'x', true), 'z')
  assert.equal(trapTab(f, 'y', false), null)
  assert.equal(trapTab(f, 'outside', false), 'x')
  assert.equal(trapTab(f, null, true), 'z')
  assert.equal(trapTab([], 'x', false), null)
})
