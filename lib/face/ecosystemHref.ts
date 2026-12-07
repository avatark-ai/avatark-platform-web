// AVK-FACE-V31-OWNER-REVIEW-01 (server-only use; kept out of lib/face/navigation.ts, which client components import).
import { servesFaceConsumer } from '../release/scope.ts'

/**
 * OR03/OR17: one destination per concept. In the consumer scopes every in-product "Ecosystem" link goes to the
 * consumer Ecosystem destination (/platforms); the institutional scope keeps the V1-I target (/ecosystem) so its
 * pages stay byte-identical. The historical /ecosystem URL keeps resolving in every scope.
 */
export function ecosystemHref(): string {
  return servesFaceConsumer() ? '/platforms' : '/ecosystem'
}
