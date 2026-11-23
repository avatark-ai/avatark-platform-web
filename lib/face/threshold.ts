// AVK-FACE-V2-C02-5: worlds that have a Face threshold page. Owner C02 §7 approves the Living Forest
// cinematic threshold only; other worlds show their World Detail.
import { FLAGSHIP_WORLD } from './content/discovery.ts'
import { worldByCode } from './registry/catalogue.ts'

export const THRESHOLD_WORLD_SLUGS: readonly string[] = Object.freeze([worldByCode(FLAGSHIP_WORLD)!.slug])
