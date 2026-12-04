// AVK-FACE-V2-C02-7: the Living Passport inside My Journey (G04/G05, C01-F). Four areas:
//   A. Continue My Journey   B. My Places   C. My Memories & Discoveries   D. Discover Next
// Server component; no client state and no browser storage of any kind.
import Link from 'next/link'
import { StatusNote } from '@/components/face/v3/StatusNote'
import type { PassportView } from '@/lib/face/passport/model'
import { worldByCode } from '@/lib/face/registry/catalogue'
import { worldView } from '@/lib/face/registry/view'
import { faceCopy } from '@/lib/face/content/faceCopy'
import { identityAccountLinks } from '@/lib/face/identity/account'
import { WorldCard } from '../worlds/WorldCard'
import { FLAGSHIP_WORLD } from '@/lib/face/content/discovery'
import { IconExternal, IconInfo } from '../icons'

const formatDate = (iso: string) =>
  new Intl.DateTimeFormat('en', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso))

function Area({ letter, title, id, wide = false, children }: { letter: string; title: string; id: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <section className={`face-passport__area${wide ? ' face-passport__area--wide' : ''}`} aria-labelledby={id}>
      <header>
        <span className="face-passport__letter">{letter}</span>
        <h2 id={id} className="face-h3">{title}</h2>
      </header>
      {children}
    </section>
  )
}

function SignInAction({ signInHref }: { signInHref: string | null }) {
  return signInHref ? (
    <a className="face-btn face-btn--primary" href={signInHref}>Sign in with AvatarK Identity</a>
  ) : (
    <StatusNote state="unavailable">Sign-in is not available in this build</StatusNote>
  )
}

function DiscoverNext({ view }: { view: Exclude<PassportView, { state: 'expired' }> }) {
  return (
    <Area letter="D" title="Discover Next" id="area-d" wide>
      <p className="face-body">
        {view.state === 'returning' ? 'Worlds that share interests with where you have been.' : 'A few worlds to begin with.'}
      </p>
      <ul role="list" className="face-grid face-grid--4">
        {view.discoverNext.slice(0, 4).map((d) => (
          <li key={d.worldCode}><WorldCard world={worldView(d.worldCode)} /></li>
        ))}
      </ul>
    </Area>
  )
}

function Memories() {
  return (
    // VP01-G: full width, so area C no longer sits alone beside an empty grid cell on desktop.
    <Area letter="C" title="My Memories & Discoveries" id="area-c" wide>
      <p className="face-body">{faceCopy.memoriesUnavailable}</p>
    </Area>
  )
}

export function Passport({ view, signInHref }: { view: PassportView; signInHref: string | null }) {
  if (view.state === 'expired') {
    // C01-F §3: destination preserved, NO personal data of any kind.
    return (
      <div className="face-passport__area" role="status" aria-labelledby="expired-title" style={{ maxWidth: 720 }}>
        <span className="face-passport__letter">Session ended</span>
        <h2 id="expired-title" className="face-h3">Sign in to continue your journey</h2>
        <p className="face-body">Your session has ended, so your journey is hidden. Sign in again and you will come back here.</p>
        <div className="face-actions"><SignInAction signInHref={signInHref} /></div>
        <p className="face-meta">Nothing from your journey is shown or kept on this device while you are signed out.</p>
      </div>
    )
  }

  const fixture = 'summary' in view && view.summary.fixture

  return (
    <div style={{ display: 'grid', gap: 24 }}>
      {fixture ? (
        <div className="face-notice face-notice--info" role="note">
          <IconInfo aria-hidden="true" />
          <p><span className="face-sample">Sample data</span> This journey is local sample data for review. It is not a real visitor&apos;s journey.</p>
        </div>
      ) : null}

      {view.state === 'projection-unavailable' ? (
        <div className="face-notice" role="alert">
          <IconInfo aria-hidden="true" />
          <div style={{ display: 'grid', gap: 8 }}>
            <p>We couldn&apos;t load your journey right now. Nothing has changed in your journey.</p>
            <div><Link className="face-link" href="/my-journey">Try again</Link></div>
          </div>
        </div>
      ) : null}

      {view.state === 'not-permitted' ? (
        <div className="face-notice" role="status">
          <IconInfo aria-hidden="true" />
          <p>Your account can&apos;t show a journey here right now. You can still explore every world.</p>
        </div>
      ) : null}

      <div className="face-passport">
        <Area letter="A" title="Continue My Journey" id="area-a">
          {view.state === 'returning' ? (
            <ul role="list" style={{ display: 'grid', gap: 10 }}>
              {view.summary.continue.map((c) => {
                const w = worldByCode(c.worldCode)!
                return (
                  <li key={c.worldCode} className="face-passport__row">
                    <div style={{ display: 'grid', gap: 2 }}>
                      <strong>{w.name}</strong>
                      <span className="face-meta">
                        {c.lastSeenAt ? `Last visit ${formatDate(c.lastSeenAt)}` : 'Visited'}
                        {c.lastPlaceLabel ? ` · ${c.lastPlaceLabel}` : ''}
                      </span>
                    </div>
                    {c.resumable && c.resumeHref ? (
                      <a className="face-btn face-btn--primary" href={c.resumeHref} rel="noopener">Resume</a>
                    ) : (
                      <span className="face-meta" style={{ maxWidth: 260 }}>
                        {c.notResumableReason === 'NOT_PERMITTED' ? 'Resume is not available for your account.' : `${w.name} is not open to visitors yet, so there is nowhere to resume.`}
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>
          ) : view.state === 'anonymous' ? (
            <>
              <p className="face-body">Sign in to keep your journey across the Living Worlds in one place.</p>
              <div className="face-actions">
                <SignInAction signInHref={signInHref} />
                <Link className="face-btn face-btn--ghost" href={worldView(FLAGSHIP_WORLD).href}>Begin with {worldView(FLAGSHIP_WORLD).name}</Link>
              </div>
            </>
          ) : (
            <>
              <p className="face-body">No journeys yet. When you visit a Living World, it will appear here so you can return.</p>
              <div><Link className="face-btn face-btn--ghost" href={worldView(FLAGSHIP_WORLD).href}>Begin with {worldView(FLAGSHIP_WORLD).name}</Link></div>
            </>
          )}
        </Area>

        <Area letter="B" title="My Places" id="area-b">
          {view.state === 'returning' && view.summary.places.length > 0 ? (
            <ul role="list" style={{ display: 'grid', gap: 10 }}>
              {view.summary.places.map((p, i) => (
                <li key={`${p.worldCode}-${i}`} className="face-passport__row">
                  <span>{p.label}</span>
                  <span className="face-meta">{worldByCode(p.worldCode)!.name}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="face-body">
              {view.state === 'anonymous' ? faceCopy.placesSignedOut : faceCopy.placesNone}
            </p>
          )}
        </Area>

        <Memories />
        <DiscoverNext view={view} />
      </div>

      {view.state === 'returning' || view.state === 'authenticated-empty' ? (
        <aside className="face-panel" aria-labelledby="account-title">
          <h2 id="account-title">Your account</h2>
          <p className="face-body">Your profile, security and privacy settings live in AvatarK Identity.</p>
          <ul role="list" className="face-actions">
            {identityAccountLinks().map((l) => (
              <li key={l.href}><a className="face-link" href={l.href} rel="noopener">{l.label} <IconExternal width={14} height={14} style={{ display: 'inline' }} /></a></li>
            ))}
          </ul>
        </aside>
      ) : null}
    </div>
  )
}
