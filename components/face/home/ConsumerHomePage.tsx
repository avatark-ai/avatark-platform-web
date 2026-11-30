// AVK-FACE-V2-C02-5 / AVK-FACE-V3-ENG-01: the consumer homepage (the V3 "Discover" destination), rendered at
// `/` only in the consumer scope (owner OD-04). V3 layout follows the frozen G04/G05 baseline: Living Forest
// flagship hero, the five featured worlds (G05 §1.2 item 5), the Living Symphony lifespan spotlight, the
// four visitor pathways, Water Across Civilizations as a secondary feature, then Watch / Play as contextual
// pathways and My Journey. Copy is verbatim from the G05 register (lib/face/v3/copy.ts); world names and
// status still come only from the WorldK catalogue. Imagery is the existing procedural art, labelled as a
// placeholder (StudioK reports zero assets cleared for consumer delivery).
import type { Metadata } from 'next'
import Link from 'next/link'
import { ConsumerShell } from '../shell/ConsumerShell'
import { getShellAccount } from '@/lib/face/identity/server'
import { UNIFICATION_COPY } from '@/lib/content/unificationCopy'
import { V3_COPY, V3_PATHWAYS, W05_EXPERIENCE_SUBTITLE, splitHeadline } from '@/lib/face/v3/copy'
import { presentAsset, requirementFor } from '@/lib/face/v3/assets'
import { AssetFrame } from '../v3/AssetFrame'
import { LabelGuide } from '../v3/LabelGuide'
import { worldByCode, worldBySlug } from '@/lib/face/registry/catalogue'
import { worldView } from '@/lib/face/registry/view'
import { FEATURED_WORLDS, FLAGSHIP_WORLD } from '@/lib/face/content/discovery'
import { AVAILABILITY_EXPLANATION } from '@/lib/face/content/faceCopy'
import { aboutNavItems } from '@/lib/face/navigation'
import { THRESHOLD_WORLD_SLUGS } from '@/lib/face/threshold'
import { WorldArt } from '../worlds/WorldArt'
import { AvailabilityBadge, WorldCard } from '../worlds/WorldCard'
import { ThresholdCanvas } from '../threshold/ThresholdCanvas'
import { DestinationCards } from './DestinationCards'

export const consumerHomeMetadata: Metadata = {
  title: 'AvatarK — The Architecture of Adaptive Becoming',
  description: 'Explore worlds that remember. Discover the intelligence of nature. Experience the extraordinary possibilities of human becoming.',
}

export async function ConsumerHomePage() {
  const account = await getShellAccount()
  const flagship = worldView(FLAGSHIP_WORLD)
  const flagshipWorld = worldByCode(FLAGSHIP_WORLD)!
  // G05: W05 Living Symphony is the "Homepage Lifespan Editorial Spotlight" (resolved by slug: WorldK owns the code).
  const symphonyWorld = worldBySlug('living-symphony')!
  const spotlight = worldView(symphonyWorld.code)
  // ENG-02 (G04 structure): Living Forest leads as the hero flagship, Living Symphony is the large feature, and
  // the remaining featured worlds form the trio. All five G05 featured worlds stay on the page.
  const trio = FEATURED_WORLDS.filter((c) => c !== FLAGSHIP_WORLD && c !== symphonyWorld.code).map(worldView)
  // CPY-HERO-02 verbatim; its second sentence takes the G04 gold italic accent.
  const [heroA, heroB] = splitHeadline(V3_COPY['CPY-HERO-02'])
  const hasThreshold = THRESHOLD_WORLD_SLUGS.includes(flagshipWorld.slug)

  return (
    <ConsumerShell account={account}>
      <section className="face-hero" aria-labelledby="home-title">
        <ThresholdCanvas className="face-threshold__canvas" />
        <div className="face-hero__scrim" aria-hidden="true" />
        <div className="face-container face-hero__inner">
          {/* G05 CPY-HERO-01 / 02 / 03, verbatim */}
          <p className="face-eyebrow">{V3_COPY['CPY-HERO-01']}</p>
          <h1 id="home-title" className="face-display">{heroA}{heroB ? <>{' '}<span className="face-v3-accent">{heroB}</span></> : null}</h1>
          <p className="face-lede" style={{ color: 'var(--face-ivory)' }}>{V3_COPY['CPY-HERO-03']}</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
            <AvailabilityBadge label={flagship.availabilityLabel} tone={flagship.availabilityTone} />
            <span className="face-hero__note">{flagship.name}: {V3_COPY['CPY-W01-01']}</span>
          </div>
          <div className="face-actions">
            {/* CPY-HERO-04 opens the same-origin Living Forest threshold. It does NOT enter WorldK: no public
                WorldK destination is authorised (WORLDK_PUBLIC_DESTINATIONS is empty). */}
            {hasThreshold ? (
              <Link className="face-btn face-btn--primary" href={`/worlds/${flagshipWorld.slug}/threshold`}>
                {V3_COPY['CPY-HERO-04']}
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
              <h2 id="featured-title" className="face-h2">Featured Living Worlds</h2>
            </div>
            <Link className="face-link" href="/worlds?tier=featured">See featured worlds</Link>
          </div>
          <div className="face-spotlight">
            <AssetFrame presentation={presentAsset(requirementFor({ slug: symphonyWorld.slug })!)} fallbackLabel={spotlight.name}>
              <WorldArt code={spotlight.code} />
            </AssetFrame>
            <div className="face-spotlight__copy">
              <p className="face-meta">{spotlight.code}</p>
              <h3 className="face-h2">{spotlight.name}</h3>
              {/* E02-02: "Between Heartbeats" is the approved EXPERIENCE SUBTITLE of Living Symphony, never its name. */}
              <p className="face-v3-subtitle" data-copy="W05-experience-subtitle">{W05_EXPERIENCE_SUBTITLE}</p>
              <div><AvailabilityBadge label={spotlight.availabilityLabel} tone={spotlight.availabilityTone} /></div>
              <p className="face-body" data-copy="G05-frozen">{V3_COPY['CPY-W05-01']}</p>
              <p className="face-body">{AVAILABILITY_EXPLANATION[spotlight.availabilityTone]}</p>
              <ul role="list" className="face-pills" aria-label={`${spotlight.name} interests`}>
                {spotlight.interests.map((i) => (
                  <li key={i.id} className="face-pill"><Link href={`/worlds?interest=${i.id}`}>{i.label}</Link></li>
                ))}
              </ul>
              <div className="face-actions">
                <Link className="face-btn face-btn--ghost" href={spotlight.href}>Explore {spotlight.name}</Link>
              </div>
            </div>
          </div>
          <ul role="list" className="face-v3-trio">
            {trio.map((w) => <li key={w.code}><WorldCard world={w} /></li>)}
          </ul>
          <div style={{ marginTop: 12 }}><LabelGuide /></div>
        </div>
      </section>

      <section className="face-section" aria-labelledby="pathways-title" style={{ paddingTop: 0 }}>
        <div className="face-container" style={{ display: 'grid', gap: 16 }}>
          <p className="face-eyebrow">02 · Ways in</p>
          <h2 id="pathways-title" className="face-h2">Explore · Understand · Create · Participate</h2>
          <ul role="list" className="face-v3-pathways" data-copy="G05-frozen">
            {V3_PATHWAYS.map((p) => (
              <li key={p.label} className="face-v3-pathway"><strong>{p.label}</strong><span className="face-body">{p.description}</span></li>
            ))}
          </ul>
        </div>
      </section>

      <section className="face-section" aria-labelledby="water-home-title" style={{ paddingTop: 0 }}>
        <div className="face-container"><div className="face-panel">
          <p className="face-eyebrow">Ideas &amp; Research</p>
          <h2 id="water-home-title" className="face-h2">{V3_COPY['CPY-WATER-01-TITLE']}</h2>
          <p className="face-lede">{V3_COPY['CPY-WATER-01-TAGLINE']}</p>
          <div><Link className="face-btn face-btn--ghost" href="/ideas">Open Ideas &amp; Research</Link></div>
        </div></div>
      </section>

      <section className="face-section" aria-labelledby="destinations-title" style={{ paddingTop: 0 }}>
        <div className="face-container">
          <div className="face-section__head">
            <div>
              <p className="face-eyebrow">03 · Watch &amp; Play</p>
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
