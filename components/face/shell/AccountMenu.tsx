'use client'

// AVK-FACE-V2-C02-3: account entry point (disclosure pattern). Escape closes and returns focus to the
// button; an outside click closes. No form, no credentials: sign-in is handed to AvatarK Identity.
import { useEffect, useId, useRef, useState } from 'react'
import { StatusNote } from '@/components/face/v3/StatusNote'
import { usePathname } from 'next/navigation'
import { FUTURE_ACCOUNT_SECTIONS, type ShellAccount } from '@/lib/face/identity/shellAccount'
import { IconExternal, IconUser } from '../icons'

export function AccountMenu({ account }: { account: ShellAccount }) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const pathname = usePathname() ?? '/'
  // The server re-validates `next` (lib/face/identity/returnPath.ts); an unknown path falls back to My Journey.
  const signInHref = account.state !== 'authenticated' && account.signInBase
    ? `${account.signInBase}?next=${encodeURIComponent(pathname)}`
    : null

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    const onPointer = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  const label = account.state === 'authenticated' ? account.displayName ?? 'Account' : account.state === 'expired' ? 'Sign in' : 'Sign in'

  return (
    <div className="face-account" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="face-account__button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        aria-label={label}
      >
        <IconUser />
        <span className="face-account__label">{label}</span>
      </button>
      <div id={panelId} className="face-account__panel" hidden={!open}>
        {account.state === 'authenticated' ? (
          <>
            <h2>Your AvatarK account</h2>
            <p>Account settings live in AvatarK Identity. Your journey across worlds lives here, in My Journey.</p>
            <ul role="list" className="face-account__list">
              {account.accountLinks.map((l) => (
                <li key={l.href}>
                  <a href={l.href} rel="noopener">
                    {l.label} <IconExternal width={16} height={16} />
                  </a>
                </li>
              ))}
              <li><a href="/my-journey">My Journey</a></li>
            </ul>
          </>
        ) : (
          <>
            <h2>{account.state === 'expired' ? 'Your session ended' : 'Sign in to AvatarK'}</h2>
            <p>
              {account.state === 'expired'
                ? 'Sign in again to see your journey. Where you were going is kept.'
                : 'One AvatarK account keeps your journey across worlds. Sign-in is handled by AvatarK Identity.'}
            </p>
            <div className="face-actions" style={{ marginTop: 12 }}>
              {signInHref ? (
                <a className="face-btn face-btn--primary" href={signInHref}>
                  Continue to AvatarK Identity
                </a>
              ) : (
                <StatusNote state="unavailable">Sign-in is not available in this build</StatusNote>
              )}
            </div>
          </>
        )}
        <p className="face-account__note">
          Coming later in your account: {FUTURE_ACCOUNT_SECTIONS.join(', ')}.
        </p>
      </div>
    </div>
  )
}
