// AVK-FACE-V2-C02-3: consumer footer. "About AvatarK" links every protected V1-I page, with the V1 labels
// read from the sha-pinned registers (lib/face/navigation.ts -> components/foundation/institutionalNav.ts).
import Link from 'next/link'
import { PRIMARY_NAV } from '@/lib/face/navigation'
import { aboutNavItems } from '@/lib/face/aboutNav'
import { UNIFICATION_COPY } from '@/lib/content/unificationCopy'
// C03-1A Track H (owner decision OD-C03-1A-H): approved AVK-PROD-GK-01 sentence 2, read by id.
import { footerNotice } from '@/lib/face/content/footerNotice'
import { MotionToggle } from '../v3/MotionToggle'

export function ConsumerFooter() {
  const about = aboutNavItems()
  return (
    <footer className="face-footer">
      <div className="face-container">
        <div className="face-footer__grid">
          <div style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
            <p className="face-brand__name">AvatarK</p>
            {/* AVK-U03-HH-03, verbatim from the V1-I register */}
            <p className="face-meta">{UNIFICATION_COPY['AVK-U03-HH-03']}</p>
          </div>
          <nav aria-label="Experiences">
            <h2>Experiences</h2>
            <ul role="list">
              {PRIMARY_NAV.map((i) => (
                <li key={i.id}><Link href={i.href}>{i.label}</Link></li>
              ))}
            </ul>
          </nav>
          <nav aria-label="About AvatarK">
            <h2>About AvatarK</h2>
            <ul role="list">
              {about.map((i) => (
                <li key={i.href}><Link href={i.href}>{i.label}</Link></li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="face-footer__base">
          <span>AvatarK</span>
          {/* AVK-FACE-V3-ENG-02: user-level motion control (in the footer: the header has no room at 768 px). */}
          <MotionToggle />
          <span>{footerNotice()}</span>
        </div>
      </div>
    </footer>
  )
}
