'use client'

// AVK-FACE-V31-OWNER-REVIEW-01 OR03: secondary editorial navigation for the institutional reading pages
// (Foundation, Canon, Founder) inside the unified consumer shell. Client only for usePathname -> aria-current.
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { aboutNavItems } from '@/lib/face/navigation'

export function AboutSubnav() {
  const path = usePathname() ?? ''
  const items = aboutNavItems()
  return (
    <nav className="face-about-subnav" aria-label="About AvatarK">
      <div className="face-container face-about-subnav__inner">
        <span className="face-eyebrow">About AvatarK</span>
        <ul role="list">
          {items.map((i) => (
            <li key={i.href}>
              <Link href={i.href} aria-current={path === i.href || path.startsWith(`${i.href}/`) ? 'page' : undefined}>{i.label}</Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  )
}
