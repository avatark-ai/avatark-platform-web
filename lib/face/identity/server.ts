// AVK-FACE-V2-C02-6: server-side identity entry points for Face V2 pages and layouts.
// Reads only server env (never the request URL) to select the adapter. In C02 the broker boundary is
// closed and the fixture adapter is off unless the local C02-R review commit enables it.
import { selectIdentityAdapter, shellAccountFor, type IdentityAdapter } from './adapter'
import type { ShellAccount } from './shellAccount'

export function getIdentityAdapter(): IdentityAdapter {
  return selectIdentityAdapter(process.env)
}

export async function getShellAccount(): Promise<ShellAccount> {
  return shellAccountFor(getIdentityAdapter())
}
