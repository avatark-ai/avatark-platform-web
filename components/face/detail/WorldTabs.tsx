'use client'

// AVK-FACE-V2-C02-4: World Detail contextual tabs (Explore / Places / Stories / My Memories) following the
// WAI-ARIA APG tabs pattern: roving tabindex, ArrowLeft/ArrowRight/Home/End, automatic activation,
// tab <-> tabpanel wired with aria-controls/aria-labelledby. Panel content is server-rendered and passed in.
import { useId, useRef, useState, type ReactNode } from 'react'

export interface TabDef {
  readonly id: string
  readonly label: string
  readonly content: ReactNode
}

export function WorldTabs({ tabs, label }: { tabs: readonly TabDef[]; label: string }) {
  const [selected, setSelected] = useState(0)
  const base = useId()
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  const focusTab = (i: number) => {
    setSelected(i)
    refs.current[i]?.focus()
  }

  const onKeyDown = (e: React.KeyboardEvent, i: number) => {
    const last = tabs.length - 1
    if (e.key === 'ArrowRight') { e.preventDefault(); focusTab(i === last ? 0 : i + 1) }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); focusTab(i === 0 ? last : i - 1) }
    else if (e.key === 'Home') { e.preventDefault(); focusTab(0) }
    else if (e.key === 'End') { e.preventDefault(); focusTab(last) }
  }

  return (
    <div className="face-tabs">
      <div role="tablist" aria-label={label}>
        {tabs.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => { refs.current[i] = el }}
            type="button"
            role="tab"
            id={`${base}-tab-${t.id}`}
            aria-selected={i === selected}
            aria-controls={`${base}-panel-${t.id}`}
            tabIndex={i === selected ? 0 : -1}
            onClick={() => setSelected(i)}
            onKeyDown={(e) => onKeyDown(e, i)}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tabs.map((t, i) => (
        <div
          key={t.id}
          role="tabpanel"
          id={`${base}-panel-${t.id}`}
          aria-labelledby={`${base}-tab-${t.id}`}
          hidden={i !== selected}
          tabIndex={0}
        >
          {t.content}
        </div>
      ))}
    </div>
  )
}
