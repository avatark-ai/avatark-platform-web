// AVK-FACE-V2-C03-1B (OD-C03-1A-R): pre-build release-target check, run by `pnpm build` before `next build`.
// A 'consumer-v2' build on Vercel must be a Preview build of exactly the Face Preview branch; anything else
// (a Production build, or a merge of the Preview scope commit into another branch) fails here, before any
// output exists. A no-op in every other scope. Prints the decision only, never an environment value.
import { RELEASE_SCOPE } from '../lib/release/scope.ts'
import { consumerBuildRefusal } from '../lib/release/previewServing.ts'

const refusal = consumerBuildRefusal(RELEASE_SCOPE, process.env)
if (refusal) {
  console.error(`AVK-FACE release target: REFUSED (${refusal})`)
  process.exit(1)
}
console.log(`AVK-FACE release target: ok (scope ${RELEASE_SCOPE})`)
