'use client'

// AVK-FACE-V3-ENG-01 (V07/V11/V12): asset approval presentation with image failure + bounded retry.
// Replaces CE03 VerifiedAssetFrame. Corrections vs CE03:
//   * the decision (presentAsset) is the strict gate in lib/face/v3/assets.ts: empty origin allowlist,
//     fixed local prefix, revocation + publication checks;
//   * internal ids (assetVersionId / clearanceReceiptId) are NOT printed in the consumer caption (ENG-FACE-08);
//   * a failed image offers ONE explicit retry (re-mount via key), then stays on the placeholder; CE03 had no retry;
//   * a placeholder is labelled as a placeholder, so no prototype art can be mistaken for a cleared asset.
import { useState } from 'react'
import type { AssetPresentation } from '@/lib/face/v3/assets'
import { canRetryImage, nextImageState, type ImageLoadState } from '@/lib/face/v3/assets'

export function AssetFrame({ presentation, fallbackLabel, children }: { presentation: AssetPresentation; fallbackLabel: string; children?: React.ReactNode }) {
  const [state, setState] = useState<ImageLoadState>({ attempt: 1, status: 'loading' })

  if (presentation.kind === 'placeholder' || state.status === 'failed') {
    return (
      <figure className="face-v3-asset face-v3-asset--placeholder" data-requirement={presentation.requirementId}>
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
    <figure className="face-v3-asset">
      {/* eslint-disable-next-line @next/next/no-img-element -- origin is validated by presentAsset; next/image would add a remote-pattern surface */}
      <img
        key={state.attempt}
        src={presentation.src}
        alt={presentation.alt}
        className="face-v3-asset__img"
        onLoad={() => setState((s) => nextImageState(s, 'load'))}
        onError={() => setState((s) => nextImageState(s, 'error'))}
      />
    </figure>
  )
}
