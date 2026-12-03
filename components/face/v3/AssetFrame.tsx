'use client'

// AVK-FACE-V3-ENG-01 (V07/V11/V12): asset approval presentation with image failure + bounded retry.
// Replaces CE03 VerifiedAssetFrame. Corrections vs CE03:
//   * the decision (presentAsset) is the strict gate in lib/face/v3/assets.ts: empty origin allowlist,
//     fixed local prefix, revocation + publication checks;
//   * internal ids (assetVersionId / clearanceReceiptId) are NOT printed in the consumer caption (ENG-FACE-08);
//   * a failed image offers ONE explicit retry (re-mount via key), then stays on the placeholder; CE03 had no retry;
//   * a placeholder is labelled as a placeholder, so no prototype art can be mistaken for a cleared asset.
import { useEffect, useRef, useState } from 'react'
import type { AssetPresentation } from '@/lib/face/v3/assets'
import { canRetryImage, nextImageState, type ImageLoadState } from '@/lib/face/v3/assets'

// FINAL-02A H06: `variant="hero"` fills its positioned parent (object-fit: cover at the placement's focal point) and keeps
// the procedural children as the fallback; `sizes` applies only when a validated srcSet exists.
export function AssetFrame({ presentation, fallbackLabel, children, variant = 'inline', focal, sizes }: {
  presentation: AssetPresentation; fallbackLabel: string; children?: React.ReactNode; variant?: 'inline' | 'hero'; focal?: string; sizes?: string
}) {
  const v = variant === 'hero' ? ' face-v3-asset--hero' : ''
  const [state, setState] = useState<ImageLoadState>({ attempt: 1, status: 'loading' })
  const imgRef = useRef<HTMLImageElement | null>(null)

  // ENG-02 (found by the asset probe): a server-rendered <img> can fail BEFORE hydration attaches onError, which
  // left a broken image with no fallback or retry. On mount (and on each retry) read the element's real state.
  useEffect(() => {
    const img = imgRef.current
    if (!img || !img.complete) return
    const failed = img.naturalWidth === 0
    // Defer to a microtask so the update is not a synchronous setState inside the effect body.
    queueMicrotask(() => setState((s) => (s.status === 'loading' ? nextImageState(s, failed ? 'error' : 'load') : s)))
  }, [state.attempt])

  if (presentation.kind === 'placeholder' || state.status === 'failed') {
    return (
      <figure className={`face-v3-asset face-v3-asset--placeholder${v}`} data-requirement={presentation.requirementId}>
        {children ?? <div className="face-v3-asset__art" aria-hidden="true" />}
        <figcaption className="face-v3-asset__caption">
          <span>{presentation.kind === 'placeholder' ? presentation.label : `${fallbackLabel}. The image could not be loaded.`}</span>
          {presentation.kind === 'approved' && canRetryImage(state) ? (
            <button type="button" className="face-btn face-btn--ghost face-v3-asset__retry" onClick={() => setState((s) => nextImageState(s, 'retry'))}>
              Try again
            </button>
          ) : null}
        </figcaption>
      </figure>
    )
  }

  return (
    <figure className={`face-v3-asset${v}`} data-requirement={presentation.requirementId}>
      {/* eslint-disable-next-line @next/next/no-img-element -- origin is validated by presentAsset; next/image would add a remote-pattern surface */}
      <img
        key={state.attempt}
        ref={imgRef}
        src={presentation.src}
        srcSet={presentation.srcSet}
        sizes={presentation.srcSet ? sizes : undefined}
        alt={presentation.alt}
        style={focal ? { objectPosition: focal } : undefined}
        decoding="async"
        className="face-v3-asset__img"
        onLoad={() => setState((s) => nextImageState(s, 'load'))}
        onError={() => setState((s) => nextImageState(s, 'error'))}
      />
    </figure>
  )
}
