// AVK-FACE-V3-ENG-01 (V12): dialog stack + background-inert bookkeeping, extracted from CE03
// AccessibleDialog so the lifecycle rules are unit-testable without a DOM.
//   * only the topmost dialog handles Escape / Tab;
//   * the background is made inert once (first open) and its PRIOR inert / aria-hidden values are restored
//     when the last dialog closes (CE03 behaviour, kept);
//   * focus is restored only to an element that is still connected and focusable (CE03 behaviour, kept).
// Correction vs CE03: CE03 rendered the dialog in place, i.e. INSIDE the container it then marked inert, which
// makes the dialog itself inert in browsers that honour `inert` on ancestors. The component now portals to
// document.body; `assertOutside` makes that an enforced invariant.
//
// Pure module (DOM-shaped interfaces only): node --test safe.

export interface InertTarget {
  hasAttribute(name: string): boolean
  getAttribute(name: string): string | null
  setAttribute(name: string, value: string): void
  removeAttribute(name: string): void
  contains(other: unknown): boolean
}

interface Saved {
  readonly target: InertTarget
  readonly hadInert: boolean
  readonly priorAriaHidden: string | null
}

export interface DialogStack {
  push(id: string, background: InertTarget | null, dialogNode: unknown): void
  remove(id: string): void
  isTopmost(id: string): boolean
  depth(): number
}

export function createDialogStack(): DialogStack {
  const ids: string[] = []
  let saved: Saved | null = null
  return {
    push(id, background, dialogNode) {
      if (background && dialogNode && background.contains(dialogNode)) {
        throw new Error('AccessibleDialog must render outside the inert background container')
      }
      ids.push(id)
      if (ids.length === 1 && background) {
        saved = { target: background, hadInert: background.hasAttribute('inert'), priorAriaHidden: background.getAttribute('aria-hidden') }
        background.setAttribute('inert', '')
        background.setAttribute('aria-hidden', 'true')
      }
    },
    remove(id) {
      const i = ids.lastIndexOf(id)
      if (i !== -1) ids.splice(i, 1)
      if (ids.length === 0 && saved) {
        const { target, hadInert, priorAriaHidden } = saved
        if (!hadInert) target.removeAttribute('inert')
        if (priorAriaHidden === null) target.removeAttribute('aria-hidden')
        else target.setAttribute('aria-hidden', priorAriaHidden)
        saved = null
      }
    },
    isTopmost(id) {
      return ids.length > 0 && ids[ids.length - 1] === id
    },
    depth() {
      return ids.length
    },
  }
}

/** Tab wrap target: given the focusables and the current element, where focus must go (or null to allow default). */
export function trapTab<T>(focusables: readonly T[], active: T | null, shift: boolean): T | null {
  if (focusables.length === 0) return null
  const first = focusables[0] as T
  const last = focusables[focusables.length - 1] as T
  if (!focusables.includes(active as T)) return shift ? last : first
  if (shift && active === first) return last
  if (!shift && active === last) return first
  return null
}

/** The page-wide stack shared by every AccessibleDialog instance. */
export const pageDialogStack: DialogStack = createDialogStack()
