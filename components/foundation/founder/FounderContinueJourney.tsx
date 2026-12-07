import Link from 'next/link'
import { ecosystemHref } from '@/lib/face/ecosystemHref'
import { listPractices } from '@/lib/content/echo'
import { practiceDetailHref } from '@/lib/echo/links'
import { DISCOVER_ECHO_HREF } from '@/lib/content/links'
import { PROD_SCOPE_I_COPY as P } from '@/lib/content/prodScopeICopy'
import { isInstitutionalScope, servesFaceConsumer } from '@/lib/release/scope'

// RC4: replaces the Founder Letter's single "Enter Echo" button ending with
// a small, lightweight set of equally-weighted next actions -- the letter
// shouldn't end abruptly into one CTA when several natural continuations
// exist. "Read the First Practice" only appears when a real practice
// exists to link to (today, exactly one seed practice) -- never a
// fabricated destination.
//
// AVK-PROD-03B CD-2: the practice detail route belongs to the Echo application, which is excluded
// from the institutional release, so Scope I renders no practice action (no replacement copy).
// The practice content and the Scope II behaviour are unchanged.
//
// AVK-FACE-V31-OWNER-REVIEW-01 OR05/OR07: in the consumer scopes the letter ends into the unified architecture
// (Canon, the single Ecosystem destination, Living Worlds). "Discover Echo" (/ecosystem#echo) and the Echo practice
// route belong to the superseded architecture and are not offered there. The letter text itself is unchanged.
function consumerActions() {
  return [
    { label: 'Explore the Canon', href: '/canon' },
    { label: 'Explore the Ecosystem', href: ecosystemHref() },
    { label: 'Explore the Living Worlds', href: '/worlds' },
  ]
}

export function FounderContinueJourney() {
  const firstPractice = isInstitutionalScope() ? undefined : listPractices()[0]
  const actions = servesFaceConsumer() ? consumerActions() : [
    { label: 'Explore the Canon', href: '/canon' },
    { label: 'Explore the Ecosystem', href: ecosystemHref() },
    // AVK-PROD-03A CD-1: "Discover Echo" supersedes the executable "Enter Echo" action in Scope I.
    { label: P['AVK-PROD-CD1-01'], href: DISCOVER_ECHO_HREF },
    ...(firstPractice ? [{ label: 'Read the First Practice', href: practiceDetailHref(firstPractice.slug) }] : []),
  ]

  return (
    <nav aria-label="Continue the journey" className="mt-10 border-t pt-8" style={{ borderColor: 'var(--paper-line)' }}>
      <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--gold-ink)' }}>
        Continue the Journey
      </p>
      <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {actions.map((action) => (
          <li key={action.label}>
            <Link
              href={action.href}
              className="link-underline-draw inline-block rounded-sm text-sm font-semibold transition-colors duration-200 hover:text-[var(--gold-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{ color: 'var(--ink)', outlineColor: 'var(--focus-ring)' }}
            >
              {action.label} →
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
