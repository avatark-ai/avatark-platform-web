import type { ReactNode } from 'react'
import { guardConsumerSegment } from '@/lib/release/guards'
import { ConsumerShell } from '@/components/face/shell/ConsumerShell'
import { getShellAccount } from '@/lib/face/identity/server'

// AVK-FACE-V2-C02-4: the Face V2 consumer route group. Fails closed (404) outside the 'consumer-v2'
// release scope, independently of the proxy allowlist (L2).
export default async function ConsumerLayout({ children }: { children: ReactNode }) {
  guardConsumerSegment()
  const account = await getShellAccount()
  return <ConsumerShell account={account}>{children}</ConsumerShell>
}
