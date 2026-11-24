// AVK-FACE-V2-C02-4: world card. The whole card is one link (no clickable <div>, G05 a11y gap); the
// accessible name is the world name; status is text, not colour alone.
import Link from 'next/link'
import type { WorldView } from '@/lib/face/registry/view'
import { WorldArt } from './WorldArt'

export function AvailabilityBadge({ label, tone }: { label: string; tone: WorldView['availabilityTone'] }) {
  return <span className={`face-badge face-badge--${tone}`}>{label}</span>
}

export function WorldCard({ world, headingLevel = 3, tall = false }: { world: WorldView; headingLevel?: 2 | 3; tall?: boolean }) {
  const H = headingLevel === 2 ? 'h2' : 'h3'
  return (
    <article className="face-card">
      {/* VP01-C: the code is shown once, in the card foot (readable by assistive tech); the art is decorative. */}
      <WorldArt code={world.code} variant={tall ? 'tall' : undefined} showCode={false} />
      <div className="face-card__body">
        <div className="face-card__meta">
          <AvailabilityBadge label={world.availabilityLabel} tone={world.availabilityTone} />
        </div>
        <H className="face-card__title">
          <Link href={world.href} className="face-card__link">
            {world.name}
          </Link>
        </H>
        {world.summary ? <p className="face-body">{world.summary}</p> : null}
        <p className="face-meta">{world.interests.slice(0, 2).map((i) => i.label).join(' · ')}</p>
      </div>
      <div className="face-card__foot">
        <span>{world.code}</span>
        <span aria-hidden="true">{world.launchable ? 'Enter' : 'View world'}</span>
      </div>
    </article>
  )
}
