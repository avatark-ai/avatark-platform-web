// AVK-FACE-V2-C03-0 (Track G): the governed Watch listing. Server Component, text only.
// Shows exactly what lib/face/catalog/snapshot.ts reconciled from the certified CinemaK and StreamK exports:
// approved title, Canonical Set label, episode number when the source carries one, and an honest status.
// No artwork, no description, no duration or date, no play button and no link unless a card has an
// AvatarK-allowlisted destination (none does: the allowlists are empty).
import type { WatchCard } from '@/lib/face/catalog/watch'
import { faceCopy } from '@/lib/face/content/faceCopy'

const TONE: Record<WatchCard['status'], string> = { IN_DEVELOPMENT: 'development', NOT_YET_WATCHABLE: 'planned', LISTED: 'preview', WATCHABLE: 'open' }
const anchor = (key: string) => `watch-${key.replace(/[^a-z0-9]+/gi, '-')}`

export function WatchCatalogue({ cards }: { cards: readonly WatchCard[] }) {
  return (
    <section className="face-container" aria-labelledby="watch-list-title" style={{ display: 'grid', gap: 20 }}>
      <div style={{ display: 'grid', gap: 8 }}>
        <h2 id="watch-list-title" className="face-h3">Coming to Watch</h2>
        <p className="face-body">{faceCopy.watchListingIntro}</p>
      </div>
      <ul role="list" className="face-grid face-grid--2">
        {cards.map((c) => (
          <li key={c.key}>
            <article className="face-panel" aria-labelledby={anchor(c.key)}>
              <div><span className={`face-badge face-badge--${TONE[c.status]}`}>{faceCopy.watchStatus[c.status]}</span></div>
              <h3 id={anchor(c.key)} style={{ fontSize: '1.25rem' }}>{c.title}</h3>
              <p className="face-meta">
                {[c.setLabel, c.seriesTitle && c.episode ? `${c.seriesTitle} · Episode ${c.episode}` : null].filter(Boolean).join(' · ')}
              </p>
              {c.destination ? (
                <div><a className="face-btn face-btn--ghost" href={c.destination} rel="noopener">{faceCopy.watchStatus[c.status]}</a></div>
              ) : null}
            </article>
          </li>
        ))}
      </ul>
    </section>
  )
}
