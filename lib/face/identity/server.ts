// AVK-FACE-V2-C02-4: server-side source of the shell account view.
// C02-4 interim: no identity adapter exists yet, so every visitor is anonymous and sign-in is unavailable.
// Replaced in C02-6 by the IdentityAdapter (fixture + disabled broker boundary).
import type { ShellAccount } from './shellAccount'

export async function getShellAccount(): Promise<ShellAccount> {
  return { state: 'anonymous', signInHref: null }
}
