// AVK-FACE-V2-C02-3: the Face V2 consumer shell (server component). Wraps every consumer route and the
// consumer-scope home. All styles are scoped under .face (components/face/face.css).
import type { ReactNode } from 'react'
import Link from 'next/link'
import '../face.css'
import '../v3/face-v3.css'
import { faceFontVariables } from '../fonts'
import { PrimaryNav, MobileBottomBar } from './PrimaryNav'
import { AccountMenu } from './AccountMenu'
import { ConsumerFooter } from './ConsumerFooter'
import type { ShellAccount } from '@/lib/face/identity/shellAccount'

export function ConsumerShell({ account, children }: { account: ShellAccount; children: ReactNode }) {
  return (
    <div className={`face ${faceFontVariables}`}>
      <a className="face-skip" href="#face-main">Skip to content</a>
      <header className="face-header">
        <div className="face-container face-header__inner">
          {/* FINAL-02A: the name comes from the visible text (WCAG 2.5.3 Label in Name; axe label-content-name-mismatch). */}
          <Link href="/" className="face-brand">
            <span className="face-brand__mark" aria-hidden="true">A</span>
            <span className="face-brand__name">AvatarK</span>{' '}
            <span className="face-brand__tag">One continuing journey</span>
          </Link>
          <PrimaryNav />
          <AccountMenu account={account} />
        </div>
      </header>
      <main id="face-main" className="face-main" tabIndex={-1}>
        {children}
      </main>
      <ConsumerFooter />
      <MobileBottomBar />
    </div>
  )
}
