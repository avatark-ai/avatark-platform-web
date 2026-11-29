'use client'

// AVK-FACE-V3-ENG-01 (V07/V12, G05 ENG-FACE-04): accessible modal dialog.
// From CE03 src/primitives/AccessibleDialog.tsx (REUSE_WITH_ADAPTER). Kept: topmost-only Escape/Tab, prior
// inert/aria-hidden snapshot+restore, onClose held in a ref, focus restored only to a connected focusable.
// Corrected:
//   * portals to document.body so the dialog is never inside the container it inerts (lib/face/v3/dialogStack.ts);
//   * Tab trapping is the pure `trapTab`, which also recovers focus that escaped the dialog;
//   * the fallback (no native showModal) path is dropped: every browser this build supports has <dialog>,
//     and native showModal already provides top-layer + inert semantics; the fallback was untested in CE03;
//   * the close control has a visible text label, not a bare glyph.
import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { pageDialogStack, trapTab } from '@/lib/face/v3/dialogStack'

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

function focusables(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => !el.closest('[inert],[hidden]') && el.getClientRects().length > 0)
}

export interface AccessibleDialogProps {
  open: boolean
  title: string
  onClose: () => void
  /** The page region to inert while the dialog is open (e.g. the consumer shell root). */
  backgroundRef?: RefObject<HTMLElement | null>
  children: ReactNode
}

export function AccessibleDialog({ open, title, onClose, backgroundRef, children }: AccessibleDialogProps) {
  const id = useId()
  const titleId = `${id}-title`
  const ref = useRef<HTMLDialogElement | null>(null)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    const dialog = ref.current
    if (!open || !dialog) return
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null
    pageDialogStack.push(id, backgroundRef?.current ?? null, dialog)
    if (!dialog.open) dialog.showModal()
    focusables(dialog)[0]?.focus()

    const onCancel = (e: Event) => {
      e.preventDefault()
      if (pageDialogStack.isTopmost(id)) onCloseRef.current()
    }
    const onKey = (e: KeyboardEvent) => {
      if (!pageDialogStack.isTopmost(id)) return
      if (e.key === 'Escape') {
        e.preventDefault()
        onCloseRef.current()
      } else if (e.key === 'Tab') {
        const target = trapTab(focusables(dialog), document.activeElement as HTMLElement | null, e.shiftKey)
        if (target) {
          e.preventDefault()
          target.focus()
        }
      }
    }
    dialog.addEventListener('cancel', onCancel)
    document.addEventListener('keydown', onKey, true)
    return () => {
      dialog.removeEventListener('cancel', onCancel)
      document.removeEventListener('keydown', onKey, true)
      if (dialog.open) dialog.close()
      pageDialogStack.remove(id)
      if (previouslyFocused?.isConnected && !previouslyFocused.closest('[inert],[hidden]')) previouslyFocused.focus()
    }
  }, [open, id, backgroundRef])

  // `open` only becomes true from a user action on the client, so the portal never renders on the server.
  if (!open || typeof document === 'undefined') return null
  return createPortal(
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className="face-v3-dialog"
      onClick={(e) => {
        if (e.target === ref.current) onCloseRef.current()
      }}
    >
      <div className="face-v3-dialog__head">
        <h2 id={titleId} className="face-h3">{title}</h2>
        <button type="button" className="face-btn face-btn--ghost" onClick={() => onCloseRef.current()}>
          Close
        </button>
      </div>
      <div className="face-v3-dialog__body">{children}</div>
    </dialog>,
    document.body,
  )
}

/** A button that opens an explanatory dialog. Used for the availability explainer. */
export function DialogTrigger({ label, title, children }: { label: string; title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="face-link face-v3-dialog-trigger" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {label}
      </button>
      <AccessibleDialog open={open} title={title} onClose={() => setOpen(false)}>
        {children}
      </AccessibleDialog>
    </>
  )
}
