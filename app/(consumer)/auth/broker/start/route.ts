import { blockNonConsumerRoute } from '@/lib/release/guards'
import { brokerConfig } from '@/lib/face/identity/broker'
import { handleStart } from '@/lib/face/identity/routes'

// AVK-FACE-V2-C02-6: begin sign-in through the AvatarK Identity broker (relying party). The broker
// boundary is closed in C02: this answers "not connected" and contacts no host.
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const blocked = blockNonConsumerRoute()
  if (blocked) return blocked
  return handleStart(request, brokerConfig())
}
