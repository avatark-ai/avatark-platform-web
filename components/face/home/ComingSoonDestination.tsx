// AVK-FACE-V2-C02-5: shared layout for Watch and Play while no governed content source exists.
// A real destination (heading, purpose, honest empty state, what to do meanwhile), never a redirect to
// WorldK and never an invented catalogue item.
import Link from 'next/link'
import type { ReactNode } from 'react'
import { FEATURED_WORLDS } from '@/lib/face/content/discovery'
import { worldView } from '@/lib/face/registry/view'
import { WorldCard } from '../worlds/WorldCard'

export function ComingSoonDestination({ eyebrow, title, intro, emptyTitle, emptyText, kinds, listing }: {
  eyebrow: string
  title: string
  intro: string
  emptyTitle: string
  emptyText: string
  kinds: readonly { title: string; text: string }[]
  /** C03-0: governed listing (Watch) shown instead of the empty state and the "what you will find" list. */
  listing?: ReactNode
}): ReactNode {
  return (
    <>
      <section className="face-section" style={{ paddingBottom: 32 }}>
        <div className="face-container" style={{ display: 'grid', gap: 16 }}>
          <p className="face-eyebrow">{eyebrow}</p>
          <h1 className="face-h1">{title}</h1>
          <p className="face-lede">{intro}</p>
        </div>
      </section>
      {listing ?? (
      <section className="face-container" aria-labelledby="empty-title" style={{ display: 'grid', gap: 24 }}>
        <div className="face-panel face-panel--quiet" role="status">
          <h2 id="empty-title">{emptyTitle}</h2>
          <p className="face-body">{emptyText}</p>
        </div>
        <div>
          <h2 className="face-h3" style={{ marginBottom: 16 }}>What you will find here</h2>
          <ul role="list" className="face-grid face-grid--3">
            {kinds.map((k) => (
              <li key={k.title}>
                <div className="face-panel">
                  <h3 style={{ fontSize: '1.25rem' }}>{k.title}</h3>
                  <p className="face-body">{k.text}</p>
                  <div><span className="face-badge face-badge--planned">Not available yet</span></div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
      )}
      <section className="face-section" aria-labelledby="meanwhile-title">
        <div className="face-container">
          <div className="face-section__head">
            <div>
              <p className="face-eyebrow">Meanwhile</p>
              <h2 id="meanwhile-title" className="face-h2">Explore the Living Worlds</h2>
            </div>
            <Link className="face-link" href="/worlds">All 15 worlds</Link>
          </div>
          <ul role="list" className="face-grid face-grid--4">
            {FEATURED_WORLDS.map((c) => <li key={c}><WorldCard world={worldView(c)} /></li>)}
          </ul>
        </div>
      </section>
    </>
  )
}
