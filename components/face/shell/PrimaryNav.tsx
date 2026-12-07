'use client'

// AVK-FACE-V2-C02-3 (+ OWNER-REVIEW-01: Watch added, six): the primary destinations (desktop top nav + mobile bottom bar).
// Client only for usePathname -> aria-current; the links themselves work without JS.
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { PRIMARY_NAV, currentNavId } from '@/lib/face/navigation'
import { NAV_ICONS } from '../icons'

export function PrimaryNav() {
  const current = currentNavId(usePathname() ?? '/')
  return (
    <nav className="face-primary-nav" aria-label="Primary">
      <ul role="list">
        {PRIMARY_NAV.map((item) => (
          <li key={item.id}>
            {/* OWNER-REVIEW-01 OR04: six destinations; 768-1279 shows the concise label (a word of the full name,
                WCAG 2.5.3 Label in Name), from 1280 the full label. The accessible name is always the full label. */}
            <Link href={item.href} aria-current={current === item.id ? 'page' : undefined} aria-label={item.label}>
              <span className="face-primary-nav__full">{item.label}</span>
              <span className="face-primary-nav__short" aria-hidden="true">{item.shortLabel}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export function MobileBottomBar() {
  const current = currentNavId(usePathname() ?? '/')
  return (
    <nav className="face-bottom-bar" aria-label="Primary (mobile)">
      <ul role="list">
        {PRIMARY_NAV.map((item) => {
          const Icon = NAV_ICONS[item.id]
          return (
            <li key={item.id}>
              <Link href={item.href} aria-current={current === item.id ? 'page' : undefined} aria-label={item.label}>
                <Icon />
                <span>{item.shortLabel}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
