import type { WorldStoriesModel } from '@/lib/face/v3/worldStories'

// AVK-FACE-WORLD-STORIES-01 (FS04–FS07): the world detail page's Stories tab. Server component, no client state.
// It renders only the world-scoped model: no catalogue-root link and no fallback (FC-W2). A card shows an
// action only when the model carries an honoured, allowlisted href (never in this build).
export function WorldStoriesPanel({ model }: { model: WorldStoriesModel }) {
  if (model.state === 'empty') {
    return (
      <div className="face-panel face-panel--quiet" data-world-stories={model.world} data-stories-state="empty">
        <h2>{model.heading}</h2>
        <p className="face-body">{model.body}</p>
      </div>
    )
  }
  return (
    <div className="face-panel face-panel--quiet" data-world-stories={model.world} data-stories-state="bound">
      <h2>{model.heading}</h2>
      {model.collectionTitle ? <p className="face-meta">{model.collectionTitle}</p> : null}
      <ul role="list" className="face-v3-story-grid">
        {model.cards.map((c) => (
          <li key={c.id} className="face-v3-story-card" data-narrative={c.id} data-role={c.role}>
            <h3>{c.title}</h3>
            {c.traditions.length > 0 ? <p className="face-meta">{c.traditions.join(' · ')}</p> : null}
            {c.chapters.length > 0 ? (
              <ol className="face-body" data-chapter-set={c.id}>
                {c.chapters.map((ch) => <li key={ch.id}>{ch.title}</li>)}
              </ol>
            ) : null}
            <ul role="list" className="face-v3-story-dimensions">
              {c.dimensions.map((d) => (
                <li key={d.key} data-dimension={d.key} data-value={d.value}>{d.label}</li>
              ))}
            </ul>
            {c.actionHref ? <a className="face-link" href={c.actionHref} rel="noopener">{c.title}</a> : null}
          </li>
        ))}
      </ul>
    </div>
  )
}
