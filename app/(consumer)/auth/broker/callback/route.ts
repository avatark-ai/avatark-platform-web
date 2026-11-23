import { blockNonConsumerRoute } from '@/lib/release/guards'
import { brokerConfig } from '@/lib/face/identity/broker'
import { handleCallback } from '@/lib/face/identity/routes'

// AVK-FACE-V2-C02-6: the registered broker callback (exact redirect_uri). Validates the sealed transaction,
// iss and state before any network call; clears the transaction cookie on every outcome.
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const blocked = blockNonConsumerRoute()
  if (blocked) return blocked
  return handleCallback(request, brokerConfig())
}
