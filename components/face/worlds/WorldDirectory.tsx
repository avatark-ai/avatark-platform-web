'use client'

// AVK-FACE-V2-C02-4: the 15-world directory (G05 D-3) as a progressively enhanced GET form.
// Without JavaScript the form submits to /worlds?q=&interest=&tier= and the server renders the same
// results (shared pure filter in lib/face/registry/view.ts). With JavaScript, results update as you type,
// the URL is kept in sync (shareable, back-button safe), focus never moves, and the result count is
// announced in a polite live region. User input is only ever rendered as React text (no innerHTML).
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { INTERESTS, type InterestId } from '@/lib/face/content/discovery'
import {
  MAX_QUERY_LENGTH, directoryHref, filterWorlds, resultCountText,
  type DirectoryQuery, type DirectoryTier, type WorldView,
} from '@/lib/face/registry/view'
import { IconSearch } from '../icons'

// Cards are server-rendered and passed in (keyed by world code): this island hydrates only the controls,
// not fifteen card trees (C02-9 performance pass).
export function WorldDirectory({ worlds, initial, cards }: { worlds: readonly WorldView[]; initial: DirectoryQuery; cards: Readonly<Record<string, ReactNode>> }) {
  const [q, setQ] = useState(initial.q)
  const [interest, setInterest] = useState<InterestId | null>(initial.interest)
  const [tier, setTier] = useState<DirectoryTier>(initial.tier)
  const searchRef = useRef<HTMLInputElement>(null)

  const query = { q, interest, tier }
  const results = useMemo(() => filterWorlds(worlds, { q, interest, tier }), [worlds, q, interest, tier])

  const sync = (next: Partial<DirectoryQuery>) => {
    const href = directoryHref({ ...query, ...next })
    window.history.replaceState(window.history.state, '', href)
  }
  const reset = () => {
    setQ('')
    setInterest(null)
    setTier('all')
    window.history.replaceState(window.history.state, '', '/worlds')
    // VP01-C: both Clear filters buttons unmount once the filters are cleared; move focus to the search
    // field instead of letting it fall back to <body>.
    searchRef.current?.focus()
  }

  return (
    <div style={{ display: 'grid', gap: 24 }}>
      <form className="face-filters" method="get" action="/worlds" role="search" aria-label="Search Living Worlds"
        onSubmit={(e) => e.preventDefault()}>
        <div className="face-search">
          <label htmlFor="world-search">Search worlds</label>
          <div style={{ position: 'relative' }}>
            <input
              id="world-search"
              ref={searchRef}
              className="face-input"
              type="search"
              name="q"
              value={q}
              maxLength={MAX_QUERY_LENGTH}
              autoComplete="off"
              placeholder="Name, interest or code (W05)"
              onChange={(e) => {
                setQ(e.target.value)
                sync({ q: e.target.value })
              }}
              style={{ paddingRight: 44 }}
            />
            <IconSearch style={{ position: 'absolute', right: 14, top: 14, color: 'var(--face-stone)' }} />
          </div>
        </div>

        <fieldset>
          <legend>Show</legend>
          <div className="face-pills">
            {([['all', 'All 15 worlds'], ['featured', 'Featured']] as const).map(([value, label]) => (
              <label className="face-pill" key={value}>
                <input type="radio" name="tier" value={value} checked={tier === value}
                  onChange={() => { setTier(value); sync({ tier: value }) }} />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Interests</legend>
          <div className="face-pills">
            <label className="face-pill">
              <input type="radio" name="interest" value="" checked={interest === null}
                onChange={() => { setInterest(null); sync({ interest: null }) }} />
              <span>Any interest</span>
            </label>
            {INTERESTS.map((i) => (
              <label className="face-pill" key={i.id}>
                <input type="radio" name="interest" value={i.id} checked={interest === i.id}
                  onChange={() => { setInterest(i.id); sync({ interest: i.id }) }} />
                <span>{i.label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="face-filters__row">
          <noscript>
            <button type="submit" className="face-btn face-btn--ghost">Apply filters</button>
          </noscript>
          <p className="face-result-count" role="status" aria-live="polite" aria-atomic="true">
            {resultCountText(results.length, worlds.length)}
          </p>
          {(q || interest || tier !== 'all') && (
            <button type="button" className="face-btn face-btn--ghost" onClick={reset}>Clear filters</button>
          )}
        </div>
      </form>

      {results.length > 0 ? (
        <ul role="list" className="face-grid face-grid--3">
          {results.map((w) => (
            <li key={w.code}>{cards[w.code]}</li>
          ))}
        </ul>
      ) : (
        <div className="face-panel face-panel--quiet">
          <h2>No worlds match</h2>
          <p className="face-body">Try another word, or clear the filters to see all fifteen Living Worlds.</p>
          <div><button type="button" className="face-btn face-btn--ghost" onClick={reset}>Clear filters</button></div>
        </div>
      )}
    </div>
  )
}
