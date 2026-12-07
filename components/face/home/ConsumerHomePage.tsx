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
import { ECOSYSTEM_COPY, V3_COPY, V3_PATHWAYS, V3_PILLARS, W05_EXPERIENCE_SUBTITLE, WORLD_TAXONOMY, splitHeadline } from '@/lib/face/v3/copy'
import { PATHWAY_HREFS } from '@/lib/face/v3/homeStructure'
import { presentPlacement } from '@/lib/face/v3/clearance'
import { AssetFrame } from '../v3/AssetFrame'
import { placementFor } from '@/lib/face/v3/mediaPlacement'
import { LabelGuide } from '../v3/LabelGuide'
import { worldByCode, worldBySlug } from '@/lib/face/registry/catalogue'
import { worldView } from '@/lib/face/registry/view'
import { FEATURED_WORLDS, FLAGSHIP_WORLD } from '@/lib/face/content/discovery'
import { AVAILABILITY_EXPLANATION } from '@/lib/face/content/faceCopy'
import { aboutNavItems } from '@/lib/face/aboutNav'
import { g05DesignFor } from '@/lib/face/registry/g05Design'
import { THRESHOLD_WORLD_SLUGS } from '@/lib/face/threshold'
import { WorldArt } from '../worlds/WorldArt'
import { AvailabilityBadge, WorldCard } from '../worlds/WorldCard'
import { ThresholdCanvas } from '../threshold/ThresholdCanvas'
import { DestinationCards } from './DestinationCards'

export const consumerHomeMetadata: Metadata = {
  title: V3_COPY['CPY-BRAND-01'],
  description: V3_COPY['CPY-HERO-03'],
}

export async function ConsumerHomePage() {
  const account = await getShellAccount()
  const flagship = worldView(FLAGSHIP_WORLD)
  const flagshipWorld = worldByCode(FLAGSHIP_WORLD)!
  // G05: W05 Living Symphony is the "Homepage Lifespan Editorial Spotlight" (resolved by slug: WorldK owns the code).
  const symphonyWorld = worldBySlug('living-symphony')!
  const spotlight = worldView(symphonyWorld.code)
  // ENG-02 (G04 structure): Living Forest leads as the hero flagship, Living Symphony is the large feature, and
  // the remaining featured worlds follow (OR09: Living Sea, then Living Stillness).
  const trio = FEATURED_WORLDS.filter((c) => c !== FLAGSHIP_WORLD && c !== symphonyWorld.code).map(worldView)
  // CPY-HERO-02 verbatim; its second sentence takes the G04 gold italic accent.
  const [heroA, heroB] = splitHeadline(V3_COPY['CPY-HERO-02'])
  const hasThreshold = THRESHOLD_WORLD_SLUGS.includes(flagshipWorld.slug)
  const heroPlacement = placementFor('PL-HOME-HERO-W01')!

  return (
    <ConsumerShell account={account}>
      <section className="face-hero" aria-labelledby="home-title">
        {/* FINAL-02A H06: the hero is a governed placement (PL-HOME-HERO-W01). With no verified Face projection it is the
            labelled procedural placeholder; a failed approved image falls back to the same canvas. */}
        <AssetFrame variant="hero" presentation={presentPlacement(heroPlacement.placementId)} fallbackLabel={flagship.name}
          focal={heroPlacement.crops.desktop.focal} sizes="100vw">
          <ThresholdCanvas className="face-threshold__canvas" />
        </AssetFrame>
        <div className="face-hero__scrim" aria-hidden="true" />
        <div className="face-container face-hero__inner">
          {/* CPY-HERO-01 / 02 (G05) and CPY-HERO-03 (FINAL-02A OA-2), verbatim */}
          <p className="face-eyebrow">{V3_COPY['CPY-HERO-01']}</p>
          <h1 id="home-title" className="face-display">{heroA}{heroB ? <>{' '}<span className="face-v3-accent">{heroB}</span></> : null}</h1>
          <p className="face-lede" style={{ color: 'var(--face-ivory)' }}>{V3_COPY['CPY-HERO-03']}</p>
          {/* FINAL-02A H05/H06: the Living Forest flagship is one distinct block (replaces the competing small-print note).
              "Discover Living Forest" opens the same-origin editorial threshold. It never enters WorldK
              (WORLDK_PUBLIC_DESTINATIONS is empty), and the notice says so. */}
          <div className="face-v3-flagship" data-flagship={flagshipWorld.slug}>
            <div className="face-v3-flagship__kicker">
              <span className="face-eyebrow">Flagship world · {flagship.name}</span>
              <AvailabilityBadge label={flagship.availabilityLabel} tone={flagship.availabilityTone} />
            </div>
            <h2 id="flagship-title" className="face-v3-flagship__title">{V3_COPY['CPY-W01-HEADLINE']}</h2>
            <p className="face-body">{V3_COPY['CPY-W01-01']}</p>
            <div className="face-actions">
              {hasThreshold ? (
                <Link className="face-btn face-btn--primary" href={`/worlds/${flagshipWorld.slug}/threshold`}>
                  {V3_COPY['CPY-HERO-04']}
                </Link>
              ) : null}
              <Link className="face-btn face-btn--ghost" href="/worlds">Explore all 15 Living Worlds</Link>
            </div>
            {flagship.launchable ? null : <p className="face-v3-flagship__notice" role="note">{V3_COPY['CPY-W01-THRESHOLD']}</p>}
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
            <AssetFrame presentation={presentPlacement('PL-HOME-SPOTLIGHT-W05')} fallbackLabel={spotlight.name}>
              <WorldArt code={spotlight.code} />
            </AssetFrame>
            <div className="face-spotlight__copy">
              <p className="face-meta">{spotlight.code}</p>
              <h3 className="face-h2">{spotlight.name}</h3>
              {/* E02-02: "Between Heartbeats" is the approved EXPERIENCE SUBTITLE of Living Symphony, never its name. */}
              <p className="face-v3-subtitle" data-copy="W05-experience-subtitle">{W05_EXPERIENCE_SUBTITLE}</p>
              <p className="face-lede" data-copy="FINAL-02A-taxonomy">{WORLD_TAXONOMY[symphonyWorld.slug]}</p>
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
            {trio.map((w) => {
              // OR09: placement ids follow the G05 asset requirement code (Living Stillness = G05 W07, WorldK W04).
              const cardPlacement = `PL-CARD-${g05DesignFor(w.slug)?.g05Code ?? w.code}`
              const frame = placementFor(cardPlacement)
                ? (art: React.ReactNode) => <AssetFrame presentation={presentPlacement(cardPlacement)} fallbackLabel={w.name}>{art}</AssetFrame>
                : undefined
              return <li key={w.code}><WorldCard world={w} frame={frame} /></li>
            })}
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
              <li key={p.label} className="face-v3-pathway">
                <Link className="face-v3-pathway__link" href={PATHWAY_HREFS[p.label]}><strong>{p.label}</strong></Link>
                <span className="face-body">{p.description}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="face-section" aria-labelledby="research-home-title" style={{ paddingTop: 0 }}>
        <div className="face-container"><div className="face-grid face-grid--2">
          <div className="face-panel">
            <p className="face-eyebrow">Ideas &amp; Research</p>
            <h2 id="research-home-title" className="face-h2">{V3_COPY['CPY-WATER-01-TITLE']}</h2>
            <p className="face-lede">{V3_COPY['CPY-WATER-01-TAGLINE']}</p>
            <p className="face-body">Part of the Scientific Atlas in Ideas &amp; Research.</p>
            <div><Link className="face-btn face-btn--ghost" href="/ideas">Open Ideas &amp; Research</Link></div>
          </div>
          <div className="face-panel" aria-labelledby="ecosystem-home-title">
            <p className="face-eyebrow">Ecosystem</p>
            <h2 id="ecosystem-home-title" className="face-h2">{ECOSYSTEM_COPY.headline}</h2>
            <p className="face-body">{ECOSYSTEM_COPY.supporting}</p>
            <ul role="list" className="face-v3-pillar-names">
              {V3_PILLARS.map((p) => <li key={p.code}>{p.name}</li>)}
            </ul>
            <div><Link className="face-btn face-btn--ghost" href="/platforms">Explore the ecosystem</Link></div>
          </div>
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
            <p className="face-eyebrow">My Journey · Living Passport</p>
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
