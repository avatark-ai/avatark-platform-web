// AVK-FACE-V2-C02-7: PassportAdapter (C01-F §5).
//   FixturePassportAdapter  -- local fixtures for every C01-F state, flagged `fixture: true` and rendered
//                              with a visible "Sample" label. Selected only with the fixture identity.
//   PlatformPassportAdapter -- the real read would compose the Platform's visitor-projection v1 per bound
//                              world, same-origin and server-side. It is NOT connected in C02: the
//                              endpoint is not on this lineage (DEP-P1) and no cross-world summary endpoint
//                              exists (DEP-P2), so it reports `unavailable` rather than inventing data.
import type { FixturePersona, IdentityAdapter } from '../identity/adapter.ts'
import type { PassportSummaryV0, SummaryResult } from './model.ts'

export interface PassportAdapter {
  readonly kind: 'fixture' | 'platform'
  getSummary(): Promise<SummaryResult>
}

const SAMPLE_GENERATED_AT = '2026-11-23T09:00:00.000Z'

function sample(over: Partial<PassportSummaryV0>): PassportSummaryV0 {
  return {
    contract: 'passport-summary/0',
    generatedAt: SAMPLE_GENERATED_AT,
    fixture: true,
    continue: [],
    places: [],
    memories: { available: false, reason: 'NO_STORE' },
    ...over,
  }
}

/** Fixture summaries. Place labels are deliberately generic: no real or approved place is claimed as visited. */
export const PASSPORT_FIXTURES: Readonly<Record<FixturePersona, SummaryResult | null>> = Object.freeze({
  anonymous: null,
  expired: { kind: 'ok', summary: sample({ continue: [{ worldCode: 'W01', lastSeenAt: '2026-11-19T18:30:00.000Z', lastPlaceLabel: 'Sample place (fixture)', resumeHref: null, resumable: false, notResumableReason: 'WORLD_NOT_OPEN' }] }) },
  'authenticated-empty': { kind: 'ok', summary: sample({}) },
  returning: {
    kind: 'ok',
    summary: sample({
      continue: [{ worldCode: 'W01', lastSeenAt: '2026-11-19T18:30:00.000Z', lastPlaceLabel: 'Sample place (fixture)', resumeHref: null, resumable: false, notResumableReason: 'WORLD_NOT_OPEN' }],
      places: [
        { worldCode: 'W01', label: 'Sample place (fixture)' },
        { worldCode: 'W01', label: 'Second sample place (fixture)' },
      ],
    }),
  },
  'projection-unavailable': { kind: 'unavailable' },
  'not-permitted': { kind: 'not-permitted' },
})

export class FixturePassportAdapter implements PassportAdapter {
  readonly kind = 'fixture' as const
  readonly persona: FixturePersona
  constructor(persona: FixturePersona) {
    this.persona = persona
  }
  async getSummary(): Promise<SummaryResult> {
    return PASSPORT_FIXTURES[this.persona] ?? { kind: 'unavailable' }
  }
}

export class PlatformPassportAdapter implements PassportAdapter {
  readonly kind = 'platform' as const
  async getSummary(): Promise<SummaryResult> {
    return { kind: 'unavailable' }
  }
}

export function selectPassportAdapter(identity: IdentityAdapter): PassportAdapter {
  return identity.kind === 'fixture' && identity.persona ? new FixturePassportAdapter(identity.persona) : new PlatformPassportAdapter()
}
