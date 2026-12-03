// AVK-FACE-V3-FINAL-02A H14: SERVER-ONLY loader for the G-BOOK discovery payload (marker AVK-F2A-BOOK-LOADER-SERVER-ONLY).
// Reads one fixed repository path with node:fs and hashes it with node:crypto, so it cannot run in a client bundle;
// lib/face/v3/bookDiscovery.test.ts pins its only importer (the Ideas & Research server page). The payload file does
// not exist in this build, so the result is always `absent` -> the frozen unavailable view.
import { readFileSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { evaluateBookDiscovery, MAX_BOOK_PAYLOAD_BYTES, type BookDiscoveryResult } from './bookDiscovery.ts'

export const BOOK_DISCOVERY_PATH = 'content/face/book-discovery/ro-v1.0.json'
export const BOOK_LOADER_MARKER = 'AVK-F2A-BOOK-LOADER-SERVER-ONLY'

export function loadBookDiscovery(root: string = process.cwd()): BookDiscoveryResult {
  const p = join(root, BOOK_DISCOVERY_PATH)
  let size: number
  try {
    const st = statSync(p)
    if (!st.isFile()) return evaluateBookDiscovery({ bytes: null, size: 0, sha256: null })
    size = st.size
  } catch {
    return evaluateBookDiscovery({ bytes: null, size: 0, sha256: null })
  }
  if (size > MAX_BOOK_PAYLOAD_BYTES) return evaluateBookDiscovery({ bytes: '', size, sha256: '' })
  const buf = readFileSync(p)
  return evaluateBookDiscovery({ bytes: buf.toString('utf8'), size: buf.length, sha256: createHash('sha256').update(buf).digest('hex') })
}
