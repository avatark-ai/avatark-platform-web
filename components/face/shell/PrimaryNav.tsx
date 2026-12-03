'use client'

// AVK-FACE-V2-C02-3: the five primary destinations (desktop top nav + mobile bottom bar).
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
            <Link href={item.href} aria-current={current === item.id ? 'page' : undefined}>
              {item.label}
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
