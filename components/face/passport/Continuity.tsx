// AVK-FACE-V3-FINAL-03 K09 (owner CD-J19-1): the Living Passport's four-domain continuity, one continuing journey.
// Server component; no client state, no browser storage, no cookies. Each domain shows only what its own source
// supplied (lib/face/passport/continuity.ts). In this build no source is connected (Identity broker closed, Book
// reader and Scientific Atlas not available in Face, no CinemaK/StreamK history contract), so every domain shows the
// approved unavailable status for every visitor.
import Link from 'next/link'
import { StatusNote } from '@/components/face/v3/StatusNote'
import { CONTINUITY_COPY, JOURNEY_DOMAINS, continueTo, type DomainView } from '@/lib/face/passport/continuity'

function DomainStatus({ view }: { view: DomainView }) {
  switch (view.state) {
    case 'entries':
      return (
        <ul role="list" className="face-continuity__entries">
          {view.anchors.map((a) => {
            const to = continueTo(a)
            return (
              <li key={a.ref}>
                {to ? <Link className="face-link" href={to}>{a.label}</Link> : <span>{a.label}</span>}
                {a.historical ? <span className="face-meta"> · Earlier edition</span> : null}
              </li>
            )
          })}
        </ul>
      )
    case 'unavailable':
    case 'discovery':
    case 'consent-required':
      // Approved copy: continuity is not enabled (in this build, or for this visitor until consent exists).
      return <StatusNote state="unavailable">{CONTINUITY_COPY.unavailable}</StatusNote>
    // Not reachable in this build (no connected source). Generic state labels only; dedicated copy is pending owner
    // review (FINAL-03 ED-K09-2). None of them shows personal data.
    case 'restricted':
    case 'expired':
      return <StatusNote state="restricted" />
    default: // 'empty' | 'storage-failed'
      return <StatusNote state="unavailable" />
  }
}

export function Continuity({ views }: { views: readonly DomainView[] }) {
  const byId = new Map(views.map((v) => [v.domain, v]))
  return (
    <section className="face-continuity" aria-labelledby="continuity-title">
      <header className="face-continuity__head">
        <h2 id="continuity-title" className="face-h3">{CONTINUITY_COPY.heading}</h2>
        <p className="face-body">{CONTINUITY_COPY.supporting}</p>
      </header>
      <ul role="list" className="face-continuity__domains">
        {JOURNEY_DOMAINS.map((d) => (
          <li key={d.id} className="face-continuity__domain">
            <h3 id={`continuity-${d.id}`} className="face-continuity__name">{d.name}</h3>
            <p className="face-body">{d.description}</p>
            <DomainStatus view={byId.get(d.id)!} />
          </li>
        ))}
      </ul>
    </section>
  )
}
