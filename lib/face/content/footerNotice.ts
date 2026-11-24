// AVK-FACE-V2-C03-1A Track H (PROPOSAL, owner decision OD-C03-1A-H): the consumer footer's release notice.
//
// "Local review build. Not a public release." is untrue on a hosted owner-review Preview. The replacement adds
// no new copy: it is the second sentence of the owner-approved V1 register entry AVK-PROD-GK-01, read by id
// (protected V1-I copy is never restated in Face code). It is accurate locally and on an SSO-protected Preview.
import { PROD_SCOPE_I_COPY } from '../../content/prodScopeICopy.ts'

export const FOOTER_NOTICE_SOURCE = { id: 'AVK-PROD-GK-01', sentence: 2 } as const

export function footerNotice(): string {
  const sentences = PROD_SCOPE_I_COPY[FOOTER_NOTICE_SOURCE.id].match(/[^.]+\./g) ?? []
  const s = sentences[FOOTER_NOTICE_SOURCE.sentence - 1]?.trim()
  if (!s) throw new Error('footerNotice: approved source sentence missing')
  return s
}
