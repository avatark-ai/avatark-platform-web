// AVK-FACE-V3-ENG-01: "What do these labels mean?" -- the availability explainer dialog.
import { V3_AVAILABILITY_LABELS } from '@/lib/face/v3/copy'
import { LABEL_EXPLANATIONS } from '@/lib/face/v3/labels'
import { DialogTrigger } from './AccessibleDialog'

export function LabelGuide() {
  return (
    <DialogTrigger label="What do these labels mean?" title="Availability labels">
      <dl style={{ display: 'grid', gap: 12, margin: 0 }}>
        {V3_AVAILABILITY_LABELS.map((l) => (
          <div key={l}>
            <dt><span className="face-v3-badge">{l}</span></dt>
            <dd style={{ margin: '6px 0 0' }}>{LABEL_EXPLANATIONS[l]}</dd>
          </div>
        ))}
      </dl>
    </DialogTrigger>
  )
}
