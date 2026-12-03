// AVK-FACE-V2-C02-5: the cinematic world threshold (G05 D-6) as a real route, not a modal-only state.
// An editorial AvatarK page: it never enters WorldK, never creates an entry record, and offers an Enter
// action only when the availability resolver says the world is launchable (never in C02).
import Link from 'next/link'
import type { CatalogueWorld } from '@/lib/face/registry/catalogue'
import { worldView } from '@/lib/face/registry/view'
import { worldDescription } from '@/lib/face/content/worldCopy'
import { AVAILABILITY_EXPLANATION } from '@/lib/face/content/faceCopy'
import { NO_WORLD_OPEN_ID, approvedCopy } from '@/lib/face/content/worldCopy'
import { AvailabilityBadge } from '../worlds/WorldCard'
import { V3_COPY } from '@/lib/face/v3/copy'
import { FLAGSHIP_WORLD } from '@/lib/face/content/discovery'
import { ThresholdCanvas } from './ThresholdCanvas'

export interface ReferralContext {
  /** Human label of the allowlisted referral source ("a shared clip on TikTok"). */
  readonly sourceLabel: string
}

export function Threshold({ world, referral }: { world: CatalogueWorld; referral?: ReferralContext | null }) {
  const v = worldView(world.code)
  const description = worldDescription(world.code) ?? v.summary
  return (
    <section className="face-threshold" aria-labelledby="threshold-title">
      <ThresholdCanvas className="face-threshold__canvas" />
      <div className="face-threshold__scrim" aria-hidden="true" />
      <div className="face-container face-threshold__inner">
        {referral ? (
          <div className="face-referral" role="note" aria-label="Where you arrived from">
            <p>
              You arrived from {referral.sourceLabel}. This is <strong>{world.name}</strong>.
            </p>
            <Link className="face-link" href="/worlds">Explore all of AvatarK</Link>
          </div>
        ) : null}
        <p className="face-eyebrow">{world.code} · Threshold</p>
        <h1 id="threshold-title" className="face-display">{world.name}</h1>
        <div><AvailabilityBadge label={v.availabilityLabel} tone={v.availabilityTone} /></div>
        {description ? <p className="face-lede" style={{ color: 'var(--face-ivory)' }}>{description}</p> : null}
        {/* VP01-C: static text, so a note rather than a live status region.
            C03-0 (Track H): while the world is not launchable, the notice adds the owner-approved V1-I
            statement AVK-FR-026 ("No Living World is open to visitors yet."), replacing VP01's unapproved
            draft sentence. The threshold is a cinematic AvatarK page, never a live WorldK experience. */}
        <div className="face-notice face-notice--info" role="note">
          {/* FINAL-02A (OA-2): the approved flagship threshold notice leads; AVK-FR-026 stays below it. */}
          {world.code === FLAGSHIP_WORLD && !v.launchable ? <p data-copy="FINAL-02A-threshold">{V3_COPY['CPY-W01-THRESHOLD']}</p> : null}
          <p>
            {AVAILABILITY_EXPLANATION[v.availabilityTone]}{v.launchable ? null : <> {approvedCopy(NO_WORLD_OPEN_ID)}</>}
          </p>
        </div>
        <div className="face-actions">
          {v.launchable && v.enterHref ? (
            <a className="face-btn face-btn--primary" href={v.enterHref} rel="noopener">Enter {world.name}</a>
          ) : null}
          <Link className="face-btn face-btn--primary" href={v.href}>Explore {world.name}</Link>
          <Link className="face-btn face-btn--ghost" href="/worlds">Back to all worlds</Link>
        </div>
      </div>
    </section>
  )
}
