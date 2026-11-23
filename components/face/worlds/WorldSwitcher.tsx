'use client'

// AVK-FACE-V2-C02-4: consumer world switcher (G05 D-4) as a WAI-ARIA APG combobox + listbox.
//   Toggle button (aria-expanded/aria-controls) opens the panel and focuses the filter input.
//   ArrowDown/ArrowUp/Home/End move the active option (aria-activedescendant), Enter opens it,
//   Escape closes the panel and returns focus to the toggle. Pointer users click an option; without
//   JavaScript the panel stays closed and the /worlds directory (plain links) is the navigation path. Typed text is rendered only as React text: the G05
//   innerHTML injection (risk X-4) cannot occur.
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { filterWorlds, type WorldView } from '@/lib/face/registry/view'

export function WorldSwitcher({ worlds, currentCode }: { worlds: readonly WorldView[]; currentCode: string | null }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const base = useId()
  const panelId = `${base}-panel`
  const listId = `${base}-list`
  const inputRef = useRef<HTMLInputElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)

  const results = useMemo(() => filterWorlds(worlds, { q, interest: null, tier: 'all' }), [worlds, q])
  const current = worlds.find((w) => w.code === currentCode) ?? null
  const optionId = (code: string) => `${base}-opt-${code}`

  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])

  const close = () => {
    setOpen(false)
    setQ('')
    setActive(0)
    toggleRef.current?.focus()
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const last = results.length - 1
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => (i >= last ? 0 : i + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => (i <= 0 ? last : i - 1)) }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0) }
    else if (e.key === 'End') { e.preventDefault(); setActive(Math.max(0, last)) }
    else if (e.key === 'Enter') {
      e.preventDefault()
      const target = results[active]
      if (target) router.push(target.href)
    } else if (e.key === 'Escape') { e.preventDefault(); close() }
  }

  const activeOption = results[active]

  return (
    <div className="face-switcher">
      <div className="face-switcher__bar">
        <div className="face-switcher__current">
          <span className="face-meta">{current ? 'Current world' : 'Jump to a world'}</span>
          <span style={{ fontWeight: 600 }}>{current ? `${current.code} · ${current.name}` : 'All 15 Living Worlds'}</span>
        </div>
        <button
          ref={toggleRef}
          type="button"
          className="face-btn face-btn--ghost"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => (open ? close() : setOpen(true))}
        >
          {open ? 'Close world list' : 'Change world'}
        </button>
      </div>
      <div id={panelId} className="face-switcher__panel" hidden={!open}>
        <label htmlFor={`${base}-input`} className="face-sr-only">Filter worlds</label>
        <input
          ref={inputRef}
          id={`${base}-input`}
          className="face-input"
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open && activeOption ? optionId(activeOption.code) : undefined}
          placeholder="Filter the 15 worlds"
          autoComplete="off"
          maxLength={64}
          value={q}
          onChange={(e) => { setQ(e.target.value); setActive(0) }}
          onKeyDown={onKeyDown}
        />
        <p className="face-sr-only" role="status" aria-live="polite">
          {results.length === 0 ? 'No worlds match.' : `${results.length} worlds`}
        </p>
        {results.length > 0 ? (
          <ul id={listId} role="listbox" aria-label="Living Worlds" className="face-switcher__list">
            {results.map((w, i) => (
              <li
                key={w.code}
                id={optionId(w.code)}
                role="option"
                aria-selected={i === active}
                className="face-switcher__option"
                aria-current={w.code === currentCode ? 'page' : undefined}
                onMouseEnter={() => setActive(i)}
                onClick={() => { setOpen(false); router.push(w.href) }}
              >
                <span><span className="face-meta">{w.code}</span> {w.name}</span>
                <span className="face-meta">{w.availabilityLabel}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p id={listId} className="face-switcher__empty">
            No world matches “{q}”.
          </p>
        )}
      </div>
    </div>
  )
}
