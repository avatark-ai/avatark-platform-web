// AVK-FACE-V2-C02-5: the Face V2 consumer homepage (G05 D-2), rendered at `/` only in the consumer-v2
// scope (owner OD-04). Layout follows G05: W01 flagship hero, the featured four (W01 W02 W03 W05), W11
// Living Civilization in extended discovery, then Watch / Play / Discover and My Journey.
// Copy: the hero headline and subline are the owner-approved V1-I AVK-U03-HH-01/02; world text comes only
// from approved ids (OD-05). No Gemini headline, premise or pillar is used.
import type { Metadata } from 'next'
import Link from 'next/link'
import { ConsumerShell } from '../shell/ConsumerShell'
import { getShellAccount } from '@/lib/face/identity/server'
import { UNIFICATION_COPY } from '@/lib/content/unificationCopy'
import { worldByCode } from '@/lib/face/registry/catalogue'
import { worldView } from '@/lib/face/registry/view'
import { FEATURED_WORLDS, FLAGSHIP_WORLD, SPOTLIGHT_WORLD } from '@/lib/face/content/discovery'
import { AVAILABILITY_EXPLANATION } from '@/lib/face/content/faceCopy'
import { aboutNavItems } from '@/lib/face/navigation'
import { THRESHOLD_WORLD_SLUGS } from '@/lib/face/threshold'
import { WorldArt } from '../worlds/WorldArt'
import { AvailabilityBadge, WorldCard } from '../worlds/WorldCard'
import { ThresholdCanvas } from '../threshold/ThresholdCanvas'
import { DestinationCards } from './DestinationCards'

export const consumerHomeMetadata: Metadata = {
  title: 'AvatarK — Living Worlds, stories and your journey',
  description: 'Discover fifteen Living Worlds, see what is being built, and keep your journey in one place.',
}

export async function ConsumerHomePage() {
  const account = await getShellAccount()
  const flagship = worldView(FLAGSHIP_WORLD)
  const flagshipWorld = worldByCode(FLAGSHIP_WORLD)!
  const spotlight = worldView(SPOTLIGHT_WORLD)
  const featured = FEATURED_WORLDS.map(worldView)
  const hasThreshold = THRESHOLD_WORLD_SLUGS.includes(flagshipWorld.slug)

  return (
    <ConsumerShell account={account}>
      <section className="face-hero" aria-labelledby="home-title">
        <ThresholdCanvas className="face-threshold__canvas" />
        <div className="face-hero__scrim" aria-hidden="true" />
        <div className="face-container face-hero__inner">
          <p className="face-eyebrow">{flagship.code} · {flagship.name}</p>
          {/* AVK-U03-HH-01 / HH-02, verbatim from the V1-I register */}
          <h1 id="home-title" className="face-display">{UNIFICATION_COPY['AVK-U03-HH-01']}</h1>
          <p className="face-lede" style={{ color: 'var(--face-ivory)' }}>{UNIFICATION_COPY['AVK-U03-HH-02']}</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
            <AvailabilityBadge label={flagship.availabilityLabel} tone={flagship.availabilityTone} />
            {flagship.summary ? <span className="face-hero__note">{flagship.name}: {flagship.summary}</span> : null}
          </div>
          <div className="face-actions">
            {hasThreshold ? (
              <Link className="face-btn face-btn--primary" href={`/worlds/${flagshipWorld.slug}/threshold`}>
                Step into {flagship.name}
              </Link>
            ) : null}
            <Link className="face-btn face-btn--ghost" href="/worlds">Explore all 15 Living Worlds</Link>
          </div>
        </div>
      </section>

      <section className="face-section" aria-labelledby="featured-title">
        <div className="face-container">
          <div className="face-section__head">
            <div>
              <p className="face-eyebrow">01 · Featured worlds</p>
              <h2 id="featured-title" className="face-h2">Four worlds to begin with</h2>
            </div>
            <Link className="face-link" href="/worlds?tier=featured">See featured worlds</Link>
          </div>
          <ul role="list" className="face-grid face-grid--4">
            {featured.map((w) => <li key={w.code}><WorldCard world={w} tall /></li>)}
          </ul>
        </div>
      </section>

      <section className="face-section" aria-labelledby="spotlight-title" style={{ paddingTop: 0 }}>
        <div className="face-container">
          <p className="face-eyebrow" style={{ marginBottom: 16 }}>02 · Extended discovery</p>
          <div className="face-spotlight">
            <WorldArt code={spotlight.code} />
            <div className="face-spotlight__copy">
              <p className="face-meta">{spotlight.code}</p>
              <h2 id="spotlight-title" className="face-h2">{spotlight.name}</h2>
              <div><AvailabilityBadge label={spotlight.availabilityLabel} tone={spotlight.availabilityTone} /></div>
              <p className="face-body">{AVAILABILITY_EXPLANATION[spotlight.availabilityTone]}</p>
              <ul role="list" className="face-pills" aria-label={`${spotlight.name} interests`}>
                {spotlight.interests.map((i) => (
                  <li key={i.id} className="face-pill"><Link href={`/worlds?interest=${i.id}`}>{i.label}</Link></li>
                ))}
              </ul>
              <div className="face-actions">
                <Link className="face-btn face-btn--ghost" href={spotlight.href}>Explore {spotlight.name}</Link>
                <Link className="face-link" href="/worlds" style={{ alignSelf: 'center' }}>All 15 Living Worlds</Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="face-section" aria-labelledby="destinations-title" style={{ paddingTop: 0 }}>
        <div className="face-container">
          <div className="face-section__head">
            <div>
              <p className="face-eyebrow">03 · Watch, Play & Discover</p>
              <h2 id="destinations-title" className="face-h2">More ways in</h2>
            </div>
          </div>
          <DestinationCards />
        </div>
      </section>

      <section className="face-section" aria-labelledby="journey-title" style={{ paddingTop: 0 }}>
        <div className="face-container"><div className="face-grid face-grid--2">
          <div className="face-panel">
            <p className="face-eyebrow">My Journey</p>
            <h2 id="journey-title">Your journey, in one place</h2>
            <p className="face-body">
              My Journey brings together where you have been and what to explore next across the Living Worlds.
            </p>
            <div><Link className="face-btn face-btn--ghost" href="/my-journey">Open My Journey</Link></div>
          </div>
          <nav className="face-panel" aria-labelledby="about-title">
            <p className="face-eyebrow">About AvatarK</p>
            <h2 id="about-title">{UNIFICATION_COPY['AVK-U03-HH-03']}</h2>
            <ul role="list" style={{ display: 'grid', gap: 6 }}>
              {aboutNavItems().map((i) => (
                <li key={i.href}><Link className="face-link" href={i.href}>{i.label}</Link></li>
              ))}
            </ul>
          </nav>
        </div></div>
      </section>
    </ConsumerShell>
  )
}
